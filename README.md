# ANONYVERSE

Netflix-style streaming front-end (static) + Vercel Functions. API keys stay on the server.

## Environment variables (Vercel > Settings > Environment Variables)
| Name | Purpose |
|---|---|
| `ADMIN_TOKEN` | Admin panel login token (use 24+ random characters) |
| `FRAMEX_API_KEY` | FRAMEX API key (`X-API-Key` header). Get it from the FRAMEX dashboard |
| `SITE_URL` | Optional. Your canonical site, e.g. `https://anonymiketech.com` |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added automatically when you connect **Upstash Redis** (Vercel > Storage). Needed so admin settings and usage persist |
| any provider key | Each extra provider reads its key from the env var name you give it in the admin panel |

The built-in presets include FRAMEX, XCasper, Dave Tech Apis, GOAL API, and YouTube (where their required credentials are configured). XCasper catalogue requests use a browser-compatible User-Agent because the provider rejects automated requests without one. Dave Tech responses are accepted only when their JSON `status` field is `true`; XCasper responses are accepted only when `success` is `true`. See [`docs/PROVIDERS.md`](docs/PROVIDERS.md) for mapped operations and live verification notes. XCasper catalogue support is active, but its movie/TV playback, captions, sports streams, and direct Music playback/download routes remain disabled until they pass verification.

## Admin panel
Open `/admin`. Providers, routing/failover, live health, endpoints, usage and a tester. Settings are stored in Redis.

## Routes
- `/api/browse`, `/api/detail`, `/api/play`: public, routed through the providers you configure
- `/api/admin`: admin only (signed cookie)

## Development
- `npm test` runs the offline test suite (all provider traffic is mocked).
- `MANUS_PROMPT.md` is the engineering brief and roadmap for AI-assisted development.
- Local dev: `npm i -g vercel`, create `.env.local`, then `vercel dev`.
