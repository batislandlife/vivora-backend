const { DATA, CAT_IDS } = require("./data");

/* ---------- ranking (shared by every provider) ---------- */
function scoreSort(items, perHead) {
  return items
    .filter((d) => d.price <= perHead)
    .map((d) => {
      const util = perHead > 0 ? d.price / perHead : 0;
      return { ...d, score: d.rating * 20 + (d.price === 0 ? 8 : util * 12) };
    })
    .sort((a, b) => b.score - a.score);
}

function normalizeCat(c) {
  const s = String(c || "").toLowerCase();
  if (CAT_IDS.includes(s)) return s;
  if (/food|drink|rest|eat|dinner|cafe|café|bakery|meal/.test(s)) return "food";
  if (/out|park|walk|hike|garden|nature|beach|trail/.test(s)) return "outdoors";
  if (/night|bar|club|pub/.test(s)) return "nightlife";
  if (/cult|muse|art|theat|galler|histor|cinema|library/.test(s)) return "culture";
  if (/act|sport|bowl|climb|skate|golf|gym|park_amusement/.test(s)) return "active";
  return "chill";
}

/* ---------- provider: curated dataset ---------- */
function curated({ city, cats, perHead }) {
  const pool = DATA
    .filter((d) => d.city === "Any" || d.city === city)
    .filter((d) => (cats.length ? cats.includes(d.cat) : true));
  return scoreSort(pool, perHead).map((d) => ({ ...d, source: "curated" }));
}

/* ---------- provider: Google Places (New) Text Search ---------- */
// Requires GOOGLE_PLACES_API_KEY. Price is approximated from Google's price
// level buckets, since Places does not expose an exact per-person figure.
const PRICE_FROM_LEVEL = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 8,
  PRICE_LEVEL_MODERATE: 18,
  PRICE_LEVEL_EXPENSIVE: 40,
  PRICE_LEVEL_VERY_EXPENSIVE: 70,
};
const CAT_QUERY = {
  food: "cheap restaurants and street food",
  outdoors: "parks and outdoor things to do",
  culture: "museums galleries and culture",
  nightlife: "bars and nightlife",
  active: "activities bowling mini golf climbing",
  chill: "cafes and relaxed things to do",
};

async function googlePlaces({ city, cats, perHead, apiKey }) {
  const queries = (cats.length ? cats : ["chill", "food", "culture", "outdoors"])
    .map((c) => `${CAT_QUERY[c] || "things to do"} in ${city}, UK`);

  const seen = new Set();
  const out = [];
  for (const textQuery of queries) {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "places.displayName,places.rating,places.priceLevel,places.types,places.editorialSummary",
      },
      body: JSON.stringify({ textQuery, regionCode: "GB", maxResultCount: 6 }),
    });
    if (!res.ok) throw new Error("places " + res.status);
    const data = await res.json();
    for (const p of data.places || []) {
      const name = p.displayName?.text;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push({
        id: "gp_" + seen.size,
        name,
        city,
        cat: normalizeCat((p.types || [])[0]),
        price: PRICE_FROM_LEVEL[p.priceLevel] ?? 12,
        rating: Math.max(3.5, Math.min(5, p.rating || 4.2)),
        mins: 90,
        blurb: (p.editorialSummary?.text || "").slice(0, 90) || "Popular local spot.",
        source: "google",
      });
    }
  }
  return scoreSort(out, perHead);
}

/* ---------- provider: Anthropic web search ---------- */
async function anthropicSearch({ city, cats, perHead, apiKey }) {
  const catText = cats.length ? cats.join(", ") : "a mix";
  const prompt =
    `Search the web for real, currently-open places and activities in ${city}, UK for a night or day out. ` +
    `Category focus: ${catText}. Budget about £${Math.floor(perHead)} per person or less; include some free options. ` +
    `Return ONLY a JSON array of 7 objects, no prose: {"name","cat" (food|outdoors|culture|nightlife|active|chill),` +
    `"price" (GBP per person number, 0 if free),"rating" (3.5-5),"mins" (number),"blurb" (max 12 words)}.`;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });
  if (!res.ok) throw new Error("anthropic " + res.status);
  const data = await res.json();
  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const a = text.indexOf("["), b = text.lastIndexOf("]");
  const arr = JSON.parse(text.slice(a, b + 1));
  const items = arr.filter((d) => d && d.name).map((d, i) => ({
    id: "ai_" + i, name: String(d.name).slice(0, 80), city,
    cat: normalizeCat(d.cat), price: Math.max(0, Math.round(Number(d.price) || 0)),
    rating: Math.max(3.5, Math.min(5, Number(d.rating) || 4.2)),
    mins: Math.max(20, Math.round(Number(d.mins) || 90)),
    blurb: String(d.blurb || "").slice(0, 90), source: "anthropic",
  }));
  return scoreSort(items, perHead);
}

/* ---------- orchestrator ---------- */
// Picks a live provider when a key is present, and always falls back to the
// curated set so /api/search never fails.
async function search({ city, cats, budget, people }) {
  const per = people > 0 ? budget / people : budget;
  const perHead = Number.isFinite(per) ? per : budget;
  const ctx = { city, cats, perHead };

  const gKey = process.env.GOOGLE_PLACES_API_KEY;
  const aKey = process.env.ANTHROPIC_API_KEY;
  const forced = (process.env.SEARCH_PROVIDER || "").toLowerCase();

  try {
    if (forced === "google" || (!forced && gKey)) {
      if (!gKey) throw new Error("no google key");
      const r = await googlePlaces({ ...ctx, apiKey: gKey });
      if (r.length) return { mode: "google", perHead, results: r };
    }
    if (forced === "anthropic" || (!forced && aKey)) {
      if (!aKey) throw new Error("no anthropic key");
      const r = await anthropicSearch({ ...ctx, apiKey: aKey });
      if (r.length) return { mode: "anthropic", perHead, results: r };
    }
  } catch (e) {
    // fall through to curated
    return { mode: "curated", perHead, results: curated(ctx), fallback: String(e.message || e) };
  }
  return { mode: "curated", perHead, results: curated(ctx) };
}

module.exports = { search, scoreSort, curated };
