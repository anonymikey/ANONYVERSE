# ANONYVERSE: Manus AI brief

Paste the "PROMPT" section below into Manus after connecting the GitHub repo `anonymikey/ANONYVERSE`.
The rest of this file is reference material Manus should read from the repo.

---

## PROMPT (copy from here)

You are the lead engineer for **ANONYVERSE**, a Netflix-style entertainment platform owned by ANONYMIKEY (Kenya). Repo: `https://github.com/anonymikey/ANONYVERSE`. Production: `https://anonymiketech.com` on Vercel. Read `MANUS_PROMPT.md`, `README.md`, `api/_providers.js`, `api/_router.js`, `app.js` and `admin.html` first, then work through the roadmap in `MANUS_PROMPT.md` in priority order.

**Goal:** turn ANONYVERSE into a fully packed entertainment platform: movies, shows, anime, live TV, live sports, **music**, trailers, subtitles, wrestling and novels. Every section must have automatic failover between data providers, and the owner must be able to control everything from the `/admin` panel.

**How to work**
1. Create one branch per feature (`feat/music`, `fix/sports-shapes`, ...). Open a pull request into `main` for each. Never push straight to `main`.
2. The FRAMEX key is bound to the root domain `anonymiketech.com`. Vercel preview URLs (`*.vercel.app`) get HTTP 403 from FRAMEX. Ask the owner to assign the branch domain `staging.anonymiketech.com` to a `staging` branch (subdomains are allowed automatically), merge feature branches into `staging`, test there, then promote to `main`.
3. Run `npm test` and `node --check` on every changed `.js` file before each commit. Add tests with mocked `fetch` for every new provider operation (see `tests/router.test.mjs`).
4. Use Conventional Commits. After each milestone, report: what changed, how you verified it, what is still unverified, and any owner action needed.
5. Do not add a framework or build step without asking. The project is static HTML/CSS/vanilla JS plus Vercel Functions on purpose.
6. Never commit secrets. Keys live only in Vercel environment variables. Never expose a provider key or raw upstream URL that contains a key to the browser.
7. If something cannot be verified from your sandbox (the FRAMEX key is domain-bound and your IP is not allowed), say so plainly. Do not claim it works. Use the admin Tester and Probe, or ask the owner for a screenshot or the raw JSON.

**Start with P0 in the roadmap. Do not start P1 until P0 is verified or explicitly blocked.**

---

## 1. Current architecture (already built)

- **Front-end:** `index.html`, `app.js` (hash routing), `styles.css`, `docs.html` (user documentation at `/docs`), `admin.html` (admin panel at `/admin`), `sw.js` (network-first service worker, never caches `/api` or `/admin`), `manifest.webmanifest`. CSS has a global `[hidden]{display:none!important}` rule: keep it (author CSS had been overriding the `hidden` attribute and breaking the player layout).
- **API (Vercel Functions, Node 20+, ES modules, web-standard handlers):** `api/browse.js`, `api/detail.js`, `api/play.js`, `api/admin.js`. Files starting with `_` are helpers, not routes. Hobby plan: 12 functions max and about 10 s per request, so keep upstream timeouts at or below 9 s and prefer adding operations over adding functions.
- **Provider framework:** a provider is data: `{id, name, base, auth:{type: header|bearer|query|none, name, env}, origin, health, ops:{op: "/path?x={var}"}}`. `api/_providers.js` holds the `OPS` table (operation to section, result kind, variables) and the built-in FRAMEX preset. `fill()` drops any query pair whose variable is empty. `api/_router.js` provides `session()` (admin routing mode `auto | manual | merge` per section, item's own provider preferred, `skip` list, circuit breaker: 3 hard failures pauses a provider for 60 s) and `findMatch()` (cross-provider lookup by exact title). Usage and logs go to Upstash Redis through `api/_store.js` (falls back to memory with a warning).
- **Items carry `p` (provider id).** The client sends `p`, `title`, `year` to `/api/detail` and `/api/play` so the server can fail over to another provider by exact title match.
- **Sections (domains):** `movies`, `anime`, `livetv`, `sports`. Admin saves config in Redis key `anv:cfg`.
- **Admin:** token login (`ADMIN_TOKEN`, signed HttpOnly cookie, CSRF header, rate limited, SSRF-guarded URLs). Tabs: Overview, Providers, Routing, Health, Endpoints (OpenAPI/catalog discovery), Tester (raw response plus **Probe stream**).
- **Client behaviour to preserve:** hero carousel of latest releases, auto-scrolling Latest rows, My List (`anv:wl`), Continue watching (`anv:cw`), recently viewed (`anv:rv`), search history and suggestions (`anv:s`), resume positions (`anv:p:*`), signed-URL refresh 90 s before expiry, stall detection (lower quality, then next provider), hls.js for `.m3u8`, phone Back button closes dialogs, offline toast, PWA.
- **Env vars:** `FRAMEX_API_KEY`, `ADMIN_TOKEN`, optional `SITE_URL`, Upstash (`KV_REST_API_URL`, `KV_REST_API_TOKEN`), plus one env var per extra provider key.

## 2. Providers

### 2a. FRAMEX (`https://framex.wolvarex.com/api`, key in `X-API-Key`, domain-bound)
Already mapped: movies and series lists, search, genres, categories, detail, stream-url, anime (AnimeX), Kenyan channels, TVGarden channels, sports ongoing, matches and replays.
**Not used yet (build these):**
- Music: `/v1/music/search`, `/v1/music/detail`, `/v1/music/play-links`
- Subtitles: `/api/captions`, `/api/subtitles` (query `subjectId`, optional `streamId`, `resolution`, `se`, `ep`)
- Sports depth: `/v1/sports/detail`, `rankings`, `h2h`, `stats`, `events`, `lineups`, `match-flow`, `match-flow/has-new`, `aggregate`, `recommendations`, `resources`, `replay`
- TV guide: `/v1/channels/:channelId/schedule`
- Wrestling: `/v1/wrestling/events`, `event`, `stream`
- Novels: `/v1/novels/*` (search, home, detail, chapters, chapter, genres, rank-groups) and `/v1/novelstore/groups`
- Anime (Gotaku): `/v1/anime/search`, `detail`, `episodes`, `episode`, `stream`; AnimeX `providers`, `servers`, `embed`
- Showbox v2 routes (`/v2/*`) as a backup catalogue
FRAMEX rules from its docs: browser plays the short-lived signed URL directly (about 10 min), refresh about 90 s before expiry, never cache signed URLs, preserve Range requests (healthy probe returns 206).

### 2b. Dave Tech Apis (`https://obitotechapis.devs.surf`, no key, CORS on)
Catalog: `/api-catalog.json`, spec: `/openapi.json`, agent guide: `/llms.txt`. Responses use `{status:true, result:...}`: **check the `status` field, HTTP 200 alone is not success.** Many routes wrap public scrapers, so expect intermittent failures and rely on failover. Add it as provider id `davetech`, auth `none`.
Use these for the new **music** domain and for trailers:
- YouTube Music: `/youtube/music/search?q&type=songs|artists|albums|playlists|videos&limit`, `/suggestions?q`, `/home`, `/explore`, `/charts`, `/new-releases`, `/moods`, `/moods/:id`, `/song/:id`, `/artist/:id`, `/album/:id`, `/playlist/:id`, `/next/:id`, `/lyrics/:id`, `/player?videoId` (returns player status plus official YouTube embed/watch fallbacks).
- Music metadata: `/search/spotify?q&provider=auto|deezer`, `/search/spotifyartist`, `/search/spotifyalbum/:id`, `/search/spotifyartistinfo/:id`, `/search/spotifyartisttracks/:id`, `/search/spotifyartistalbums/:id`, `/search/spotifyplaylist/:id`, `/spotify/home`, `/search/lyrics?q`, `/search/shazam?q` (text search only).
- Secondary source: `/downloader/soundcloud?q` (returns `stream_url`, artwork, duration). Verify rights before enabling.
- Trailers and video: `/api/search?q=<title> trailer&type=video&limit=1`, `/api/video/:id`, `/api/captions`, `/api/transcript`. Play through the **official YouTube IFrame embed**.
- Optional extras: `/search/wikipedia` and `/search/wikipediadetail` (cast bios), `/tools/weather` (home widget), `/random/quote`, `/search/wallpaper`.
- Optional AI: `/ai/chat` and friends are free scrapers. For a production "Ask ANONYVERSE" recommender, use an LLM key kept server side instead.
**Do NOT integrate:** the `nsfw` category, the `stalker` category (privacy-invasive profile lookups), `/tools/proxies`, `/search/spotiftoken` and `/search/spotifypublictoken` (scraped web-player tokens), social downloaders (TikTok, Instagram, Facebook, Twitter/X, Pinterest, MediaFire, Google Drive, GitHub), and every YouTube/Spotify/audio/video **download or converter** route (`ytmp3`, `ytmp4`, `ytv`, `yta`, `download/*`, `/spotify/download`, `loaderaudio`, `loadervideo`). Stream through official embeds or licensed provider URLs instead.

### 2c. XCasper (`https://movieapi.xcasper.space`, by CASPER TECH KENYA)
Advertises movies, TV, music, metadata, proxied playback, downloads and live sports. Its site is JavaScript-rendered, so endpoints must be discovered:
1. In `/admin` (Endpoints tab) run **Discover** on `https://movieapi.xcasper.space` (it tries `/openapi.json`, `/api-catalog.json`, `/swagger.json`). If none exist, open the site's "Endpoints" and "Playground" pages in a browser and read the routes.
2. Ask the owner whether XCasper needs a key. If so, store it in an env var and name that variable in the provider's auth settings.
3. Add provider `xcasper`, map operations (sports first, then search, trending, detail, stream), run **Health** and **Probe stream**, then place it second in Routing for movies and sports.
4. Document every mapped route and any response-shape differences in `docs/PROVIDERS.md`, and extend the normalizers in `api/_lib.js` if its field names differ.

## 3. Roadmap

### P0: make the existing features work (verify with the owner's production site)
1. **Movie and show playback.** Use Admin > Tester > "Fill an id" > "Probe stream" on real titles. The probe must report 206 or a valid HLS playlist. Fix anything else (wrong URL field, HLS detection, expired links, Referer, quality choices). Confirm seeking, resume, quality switch and next-episode all work on desktop and phone.
2. **Sports.** Use Tester on `sports-live`, `sports-today`, `sports-replays` for FRAMEX. Align `normSport()` in `api/_lib.js` with the real response (teams, league, status, start time, score, media URL). Today's matches may need `startTime` and `endTime` parameters: find the right format and add them to the operation template. Empty results must trigger failover to the next provider.
3. **Detail pages.** Verify cast images and characters, genres, runtime, rating, seasons and episode lists against real responses and fix `shape()` in `api/detail.js`. Series type detection (`isSeriesT` in `app.js`) must be correct.
4. **XCasper and Dave Tech providers** added and health-checked through the admin panel (section 2b and 2c). Commit the working operation maps as defaults in `_providers.js` (presets), not only in Redis.
5. Add `docs/PROVIDERS.md` listing every provider, operation, template, response-shape note and known quirk.

### P1: new sections
6. **Music** (new domain `music`): search with suggestions, charts, new releases, moods and genres, artist, album and playlist pages, queue, lyrics, favourites and playlists (localStorage), persistent mini-player that keeps playing while browsing, Media Session API controls. Sources: FRAMEX music routes first, Dave Tech YouTube Music and Spotify metadata second, playback via provider stream URLs or the official YouTube embed. Add ops to `OPS`, `music` to `DOMAINS`, a probe op in `admin.js`, a `normTrack()` normalizer, a client view, and an audio player. On phones the bottom bar has 7 items already: move My List, Docs and secondary links into a "More" sheet.
7. **Subtitles and captions** in the movie player (FRAMEX captions as WebVTT `<track>`, language menu, size and colour options).
8. **Trailers** on detail pages (official YouTube embed) and a "Trailers" row on Home.
9. **Sports depth:** match page with live score, events timeline, lineups, stats, head-to-head, league standings, and a "has new events" poller. A "Live now" strip on Home.
10. **Live TV:** channel search, favourites, country picker, programme schedule per channel, "now playing" badge.
11. **Wrestling** and **Novels** sections (reader with font size, theme and chapter progress saved locally).
12. **Anime depth:** Gotaku and AnimeX provider switch, sub/dub, server selection when one fails.

### P2: growth and quality
13. **Global trending searches and popularity** in Redis (anonymous counters, no personal data) with "Trending on ANONYVERSE" rows and search suggestions.
14. **Smarter recommendations:** genre- and cast-based "More like this" using detail data.
15. **Admin upgrades:** Telegram alerts when a provider goes down or recovers (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`), an external-cron endpoint `GET /api/admin?a=cron` secured by `CRON_SECRET` (for cron-job.org every 5 minutes, since Vercel Hobby cron is daily), audit log of admin changes, per-section "maintenance" banner, content hide-list (block specific ids or titles), usage by section and by day.
16. **Player extras:** playback speed, skip 10 s, keyboard shortcuts, theatre mode, Chromecast or AirPlay (Remote Playback API), skip-intro if the provider supplies markers, picture-in-picture for audio mini-player.
17. **Swahili and English UI** (simple i18n dictionary), data-saver mode (lower default quality, no auto-scrolling, smaller images), Lighthouse 90+ on mobile, per-route titles and Open Graph tags, `sitemap.xml`, `robots.txt` (block `/admin` and `/api`).
18. **Cloud sync (optional):** let users restore My List and history on another device with a recovery code stored in Redis. No emails or passwords unless the owner asks.

### P3: trust and legal
19. Pages: **Terms**, **Privacy** (explain localStorage use and any Redis counters), **DMCA / takedown** with the owner's Telegram contact, "Report a problem" flow wired to Telegram, content disclaimer that ANONYVERSE does not host media and relies on third-party providers.
20. Footer links and a storage notice. Provider attribution where a provider requires it.

## 4. Guardrails

- No adult content and no people-lookup ("stalker") tools. Keep NSFW providers and categories out of every section, search and the admin presets.
- No downloading or format-converting copyrighted video or music. Prefer official embeds. Do not scrape tokens from other services.
- ANONYVERSE does not host media. Check each provider's terms and only ship sources the owner has the right to stream. Flag anything doubtful in the PR instead of enabling it silently.
- Keep keys server-side, keep SSRF checks on every admin-supplied URL, keep admin auth, CSRF header and rate limits as they are unless the owner approves a change.
- Do not log personal data. Search history, My List and progress stay on the user's device unless the owner approves sync.
- Accessibility: focus states, labels, 44 px touch targets, reduced-motion support (already present: keep it).

## 5. Definition of done (every PR)

- `npm test` passes and new operations have mocked tests.
- `node --check` passes for every changed `.js` file, and the inline script in `admin.html` still parses.
- Tested at 360 px phone width, tablet and desktop, in portrait and landscape.
- Admin panel shows the new provider or operation (Providers, Routing, Health, Tester).
- `docs.html` (user docs), `README.md` (env vars) and `docs/PROVIDERS.md` updated.
- PR description lists: what changed, how it was verified, what could not be verified and why, and owner actions needed.

## 6. Owner actions Manus cannot do (list them in the PR when needed)

- Set or change Vercel environment variables and redeploy.
- Assign the `staging.anonymiketech.com` branch domain in Vercel.
- Provide or confirm any provider API key, and the Telegram bot token and chat id.
- Confirm provider terms and content-rights decisions.
