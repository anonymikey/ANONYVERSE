# ANONYVERSE

Netflix-style streaming front-end (static) + Vercel Functions. API keys stay on the server.

## Environment variables (Vercel > Settings > Environment Variables)
| Name | Purpose |
|---|---|
| `FRAMEX_API_KEY` | FRAMEX key (built-in provider) |
| `ADMIN_TOKEN` | Admin panel login token (use 24+ random characters) |
| `SITE_URL` | Optional. Your canonical site, e.g. `https://anonymiketech.com` |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added automatically when you connect **Upstash Redis** (Vercel > Storage). Needed so admin settings and usage persist |
| any provider key | Each extra provider reads its key from the env var name you give it in the admin panel |

The built-in presets include FRAMEX, XCasper, and Dave Tech Apis. XCasper catalogue requests use a browser-compatible User-Agent because the provider rejects automated requests without one. Dave Tech responses are accepted only when their JSON `status` field is `true`; XCasper responses are accepted only when `success` is `true`. See [`docs/PROVIDERS.md`](docs/PROVIDERS.md) for the mapped operations and live verification notes.

FRAMEX remains the primary playback provider. XCasper movie playback is intentionally not mapped until its `/api/play` and `/api/bff/stream` routes return a verified playable, range-capable stream; this prevents a known upstream 502 from slowing down movie playback.

## Admin panel
Open `/admin`. Providers, routing/failover, live health, endpoints, usage and a tester. Settings are stored in Redis.

## Routes
- `/api/browse`, `/api/detail`, `/api/play`: public, routed through the providers you configure
- `/api/admin`: admin only (signed cookie)

## Development
- `npm test` runs the offline test suite (all provider traffic is mocked).
- `MANUS_PROMPT.md` is the engineering brief and roadmap for AI-assisted development.
- Local dev: `npm i -g vercel`, create `.env.local`, then `vercel dev`.
