// Curated UK dataset — used when no external search provider (Google Places /
// Anthropic) is configured, and as a fallback if a provider call fails.
// price = £ per person. rating 3.5–5. city "Any" = appears in every city.

const CITIES = ["London", "Manchester", "Birmingham", "Edinburgh", "Glasgow",
  "Bristol", "Leeds", "Liverpool", "Cardiff", "Newcastle"];

const CAT_IDS = ["food", "outdoors", "culture", "nightlife", "active", "chill"];

const DATA = [
  { id: "n1", name: "Pub classic + a pint", city: "Any", cat: "food", price: 9, mins: 90, rating: 4.1, blurb: "Big plate, cheap round. The reliable one." },
  { id: "n2", name: "Independent coffee & cake", city: "Any", cat: "chill", price: 6, mins: 60, rating: 4.4, blurb: "Slow morning, good beans, one big slice." },
  { id: "n3", name: "Off-peak cinema ticket", city: "Any", cat: "culture", price: 8, mins: 150, rating: 4.0, blurb: "Matinee prices, whatever's out." },
  { id: "n4", name: "Bowling — one game", city: "Any", cat: "active", price: 7, mins: 60, rating: 4.2, blurb: "Loser buys the next round." },
  { id: "n5", name: "Escape room", city: "Any", cat: "active", price: 22, mins: 60, rating: 4.7, blurb: "60 minutes, one locked room, questionable teamwork." },
  { id: "n6", name: "Cocktail bar — two rounds", city: "Any", cat: "nightlife", price: 18, mins: 120, rating: 4.3, blurb: "Happy-hour list if you time it right." },
  { id: "n7", name: "Park picnic", city: "Any", cat: "outdoors", price: 4, mins: 120, rating: 4.5, blurb: "Meal-deal haul on a blanket. Weather permitting." },
  { id: "n8", name: "Free museum wander", city: "Any", cat: "culture", price: 0, mins: 90, rating: 4.4, blurb: "Most UK nationals are free. Donate if you can." },
  { id: "n9", name: "Karaoke booth", city: "Any", cat: "nightlife", price: 12, mins: 90, rating: 4.5, blurb: "Private booth, no judgement, all the hits." },
  { id: "n10", name: "Mini golf", city: "Any", cat: "active", price: 10, mins: 60, rating: 4.2, blurb: "Windmills and light rivalry." },
  { id: "n11", name: "Street food market plate", city: "Any", cat: "food", price: 8, mins: 60, rating: 4.6, blurb: "One good plate, split a second." },
  { id: "n12", name: "Board game café", city: "Any", cat: "chill", price: 7, mins: 120, rating: 4.4, blurb: "A few quid to play, plus a drink." },
  { id: "n13", name: "Pizza & pint deal", city: "Any", cat: "food", price: 12, mins: 90, rating: 4.3, blurb: "The classic weeknight combo." },
  { id: "n14", name: "Open mic night", city: "Any", cat: "nightlife", price: 6, mins: 150, rating: 4.1, blurb: "Free entry, buy a drink, discover someone." },
  { id: "n15", name: "Comedy — early show", city: "Any", cat: "culture", price: 14, mins: 120, rating: 4.4, blurb: "Cheaper tickets before the late crowd." },
  { id: "n16", name: "Ramen bowl", city: "Any", cat: "food", price: 13, mins: 60, rating: 4.5, blurb: "One bowl, deeply worth it." },
  { id: "n17", name: "Bubble tea & arcade", city: "Any", cat: "chill", price: 9, mins: 90, rating: 4.2, blurb: "Retro cabinets, sugar, tokens." },
  { id: "n18", name: "Charity-shop crawl + café", city: "Any", cat: "chill", price: 5, mins: 120, rating: 4.0, blurb: "Treasure hunt on a fiver, coffee after." },
  { id: "l1", name: "Sky Garden (book ahead)", city: "London", cat: "outdoors", price: 0, mins: 90, rating: 4.6, blurb: "Free skyline views — reserve a slot online." },
  { id: "l2", name: "Borough Market graze", city: "London", cat: "food", price: 12, mins: 90, rating: 4.7, blurb: "Sample your way round, no sit-down needed." },
  { id: "l3", name: "Tate Modern", city: "London", cat: "culture", price: 0, mins: 120, rating: 4.5, blurb: "Free collection, riverside views up top." },
  { id: "l4", name: "Southbank walk", city: "London", cat: "outdoors", price: 0, mins: 90, rating: 4.4, blurb: "Buskers, book stalls, the whole river." },
  { id: "l5", name: "Brick Lane curry", city: "London", cat: "food", price: 15, mins: 90, rating: 4.3, blurb: "Haggle a little, eat a lot." },
  { id: "m1", name: "Northern Quarter bar hop", city: "Manchester", cat: "nightlife", price: 16, mins: 180, rating: 4.5, blurb: "Indie bars, one drink each, keep moving." },
  { id: "m2", name: "Science & Industry Museum", city: "Manchester", cat: "culture", price: 0, mins: 120, rating: 4.4, blurb: "Free, and genuinely huge." },
  { id: "m3", name: "Curry Mile feast", city: "Manchester", cat: "food", price: 13, mins: 90, rating: 4.4, blurb: "Rusholme legend. Come hungry." },
  { id: "m4", name: "Heaton Park stroll", city: "Manchester", cat: "outdoors", price: 0, mins: 120, rating: 4.3, blurb: "One of Europe's biggest parks, free." },
  { id: "b1", name: "Balti Triangle dinner", city: "Birmingham", cat: "food", price: 14, mins: 90, rating: 4.5, blurb: "The dish was basically invented here." },
  { id: "b2", name: "Cannon Hill Park", city: "Birmingham", cat: "outdoors", price: 0, mins: 120, rating: 4.4, blurb: "Boating lake, wildlife, free entry." },
  { id: "b3", name: "Bullring + indie coffee", city: "Birmingham", cat: "chill", price: 6, mins: 120, rating: 4.0, blurb: "Window-shop, then hide in a café." },
  { id: "e1", name: "Arthur's Seat hike", city: "Edinburgh", cat: "outdoors", price: 0, mins: 120, rating: 4.8, blurb: "Best free view in the city. Bring a coat." },
  { id: "e2", name: "Grassmarket pub", city: "Edinburgh", cat: "food", price: 11, mins: 90, rating: 4.3, blurb: "Old town, castle looming over your pint." },
  { id: "e3", name: "National Museum of Scotland", city: "Edinburgh", cat: "culture", price: 0, mins: 120, rating: 4.7, blurb: "Free, and the rooftop terrace is a secret." },
  { id: "e4", name: "Old town ghost tour", city: "Edinburgh", cat: "culture", price: 15, mins: 75, rating: 4.4, blurb: "Vaults, plague, questionable jokes." },
  { id: "g1", name: "Kelvingrove gallery", city: "Glasgow", cat: "culture", price: 0, mins: 120, rating: 4.6, blurb: "Free, gorgeous, organ recitals at 1pm." },
  { id: "g2", name: "West End brunch", city: "Glasgow", cat: "food", price: 12, mins: 90, rating: 4.4, blurb: "Ashton Lane, leisurely, worth it." },
  { id: "g3", name: "The Barras market", city: "Glasgow", cat: "chill", price: 5, mins: 120, rating: 4.1, blurb: "Weekend market, patter included free." },
  { id: "br1", name: "Harbourside walk", city: "Bristol", cat: "outdoors", price: 0, mins: 90, rating: 4.4, blurb: "Boats, warehouses, ice cream stops." },
  { id: "br2", name: "Street-art self tour", city: "Bristol", cat: "culture", price: 0, mins: 90, rating: 4.5, blurb: "Stokes Croft murals, Banksy hunting." },
  { id: "br3", name: "Stokes Croft vegan café", city: "Bristol", cat: "food", price: 11, mins: 75, rating: 4.3, blurb: "Cheap, hearty, very Bristol." },
  { id: "le1", name: "Kirkstall Abbey", city: "Leeds", cat: "outdoors", price: 0, mins: 90, rating: 4.4, blurb: "Free ruins by the river." },
  { id: "le2", name: "Trinity rooftop bar", city: "Leeds", cat: "nightlife", price: 15, mins: 120, rating: 4.2, blurb: "City views, sunset drink." },
  { id: "li1", name: "Albert Dock + Tate", city: "Liverpool", cat: "culture", price: 0, mins: 150, rating: 4.5, blurb: "Free galleries, waterfront the whole way." },
  { id: "li2", name: "Baltic Market street food", city: "Liverpool", cat: "food", price: 9, mins: 90, rating: 4.5, blurb: "Traders, DJs, cheap eats." },
  { id: "c1", name: "Bute Park walk", city: "Cardiff", cat: "outdoors", price: 0, mins: 90, rating: 4.4, blurb: "Castle grounds to the river, free." },
  { id: "c2", name: "Cardiff Bay + ice cream", city: "Cardiff", cat: "chill", price: 5, mins: 90, rating: 4.2, blurb: "Waterfront amble, one big scoop." },
  { id: "ne1", name: "Quayside & the bridges", city: "Newcastle", cat: "outdoors", price: 0, mins: 90, rating: 4.5, blurb: "Seven bridges, one great walk." },
  { id: "ne2", name: "Ouseburn craft beer", city: "Newcastle", cat: "nightlife", price: 14, mins: 150, rating: 4.4, blurb: "Old industrial valley full of taprooms." },
];

module.exports = { CITIES, CAT_IDS, DATA };
