# Vivora API

Backend for **Vivora** — *Live more. Spend less.* Budget UK activity finder with
invite-only social plans. This is step (1) of taking the app to the stores: it
moves the social feed and search off the Claude-only `window.storage` layer onto
a real, deployable server with a database.

## What it does
- **Identity (auth-lite):** a user picks a name and gets a token. This is a
  placeholder for real sign-in, which comes in a later step.
- **Invite-only plans:** create a plan, get a 4-letter code, share it. Friends
  join with the code. Users only see plans they host or joined.
- **Search:** budget-ranked UK results. Uses **Google Places** or **Anthropic
  web search** if a key is set, otherwise a built-in curated dataset.
- **UGC safeguards:** input validation, a basic block-list, and a report route
  that auto-hides a plan after N reports — the start of what the App Store and
  Play require for user-generated content.

## Run locally
```bash
npm install
cp .env.example .env      # optional; safe defaults work as-is
npm start                 # → Vivora API listening on :8787
npm test                  # runs the end-to-end smoke test (server must be running)
```
No API keys needed to run — search falls back to the curated dataset.

## Endpoints
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET  | `/api/health` | – | liveness |
| GET  | `/api/meta` | – | cities + categories |
| POST | `/api/users` | – | create identity → `{id,name,token}` |
| GET  | `/api/me` | ✓ | current user |
| GET  | `/api/me/plans` | ✓ | plans you host or joined |
| POST | `/api/plans` | ✓ | create a plan (returns invite code) |
| GET  | `/api/plans/:code` | – | preview a plan by code |
| POST | `/api/plans/:code/join` | ✓ | join by code |
| POST | `/api/plans/:id/leave` | ✓ | drop out (host → pulls plan) |
| DELETE | `/api/plans/:id` | ✓ | host pulls plan |
| POST | `/api/plans/:id/report` | – | report a plan |
| GET  | `/api/search` | – | `?city=&budget=&people=&cats=food,culture` |

Auth is a Bearer token: `Authorization: Bearer <token>` from `/api/users`.

## Turning on live results
Set **one** key in `.env` (kept server-side, never shipped to the client):
- `GOOGLE_PLACES_API_KEY` — real venues via Places Text Search (recommended).
- `ANTHROPIC_API_KEY` — live web search via Claude.

Price for Google results is approximated from Google's price-level buckets, since
Places doesn't return an exact per-person figure.

## Deploy
Any Node host works (Render, Railway, Fly.io, a VPS). Two rules:
1. Give it a **persistent disk** for `vivora.db` (or migrate to Postgres — the
   `src/db.js` query layer is small and easy to port).
2. Set `CORS_ORIGIN` to your web app's domain (not `*`).

Then point the frontend at it via `VITE_API_BASE` (see `vivora-api.js`).

## Next steps
- (2) Ship the frontend as an installable PWA pointing at this API.
- (3) Wrap with Capacitor/Expo for the App Store / Play, and swap auth-lite for
  real accounts with in-app deletion (a store requirement).

## Notes / not-yet-production
- Auth-lite tokens are not a substitute for real authentication.
- The block-list is intentionally minimal; add a proper moderation service.
- Add HTTPS (via your host), request logging, and backups before real traffic.
