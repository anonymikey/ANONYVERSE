# Provider integrations

ANONYVERSE keeps provider credentials server-side and routes catalogue requests through the provider router. A provider must return a successful HTTP response and, where documented, a successful application-level envelope before its result is accepted.

## FRAMEX

- Base: `https://framex.wolvarex.com/api`
- Authentication: `X-API-Key` header from the `FRAMEX_API_KEY` environment variable. The key stays on the server.
- Domain binding: FRAMEX keys accept only the registered root domain (`anonymiketech.com` and subdomains). Requests without a matching `Origin` return HTTP 403. The server sends the approved site `Origin` even when the incoming host is a preview or local address.
- Health check: `/healthz` (public).
- Billing: each API request and each issued stream URL costs 1 token (`X-Tokens-Balance` response header).
- Playback contract: titles are identified by a numeric TMDB `id` plus `type` (`movie` or `tv`). `stream` returns a signed `hlsUrl` (master playlist) plus an MP4 `url`, with `expiresAt` and `expiresIn` (600 seconds). ANONYVERSE uses `hlsUrl` because the MP4 relay ignores `Range` requests, while the HLS variant playlists and segments return HTTP 206. The browser refreshes the signed link before expiry.
- Mapped operations (all verified live on 2026-12-20):
  - Catalogue: `trending` → `/v1/movies/trending?page={page}`, `popular-movies` → `/v1/movies/popular?page={page}`, `popular-series` → `/v1/series/popular?page={page}`, `latest-movies` → `/v1/movies/latest?page={page}`, `latest-series` → `/v1/series/latest?page={page}`, `upcoming` → `/v1/movies/upcoming`, `search` → `/v1/search?q={q}&page={page}`. Results carry TMDB `id`, `slug`/`detailPath` (`movie-550`, `tv-1396`) and `type` (`movie` or `series`).
  - Detail: `detail-path` → `/v1/ids/detail-path?id={id}&type={type}`, `detail` → `/v1/movies/{slug}`. Details carry cast with `portrait` images and series `seasons` with `se` and `maxEp`.
  - Playback: `stream` → `/v1/stream-url?id={id}&type={type}&resolution={resolution}&se={se}&ep={ep}&lang={lang}`. Movie and series HLS retested with `<id>+<type>`; 4K/1080 MP4 `url` ignored Range, HLS variant and segment returned 206.
  - Anime: `anime-search` → `/v1/animev2/search?q={q}&limit=30`, `anime-episodes` → `/v1/animev2/episodes?contentId={id}`, `anime-stream` → `/v1/animev2/stream?contentId={id}&episode={ep}&type={audio}`. Streams return `proxyUrl` (HLS master, variant and MPEG-TS segment returned 200/206; segment MIME is `image/jpeg` upstream).
  - Live TV (TVGarden): `tv-ke` → `/v1/channels-v2/channels?country=ke`, `tv-country` → `/v1/channels-v2/channels?country={country}`, `countries` → `/v1/channels-v2/countries`, `tv1-stream` → `/v1/channels-v2/stream?country=ke&channelId={id}`, `tv2-stream` → `/v1/channels-v2/stream?country={country}&channelId={id}`. Channel streams return a FRAMEX relay `proxyUrl` whose playlist and segment return 200/206.
  - Sports: `sports-live` → `/v1/sports/ongoing`, `sports-today` → `/v1/sports/matches`, `sports-replays` → `/v1/sports/replays`. Match list and replays carry `team1`/`team2`, native league names, and `media` offers with FRAMEX `proxyUrl` relay links. Replay MP4 relays return 206 with `Content-Range`. `ongoing` returned no live matches during the test window, so live match playback was not observed.
- Removed after live failure: Citizen `/v1/channels` and `/v1/channels/{id}/stream` returned HTTP 502 (`Citizen Digital upstream returned HTTP 404`) and are not mapped.
- The built-in preset is pinned to the FRAMEX base URL. Stale Redis state cannot rename the host or add operations that are not in the preset.
- Enabled routes are limited to the preset. Operations are checked again after each upstream change; unverified media routes stay out of the preset.
- Sports live and upcoming routing includes XCasper and FRAMEX. FRAMEX live rows that already carry a FRAMEX proxy `media` link are kept; XCasper rows still need a stream lookup.
- Unmapped: `/v1/play-links` returned HTTP 401 `Unauthorized. Please sign in.` with the API key, and `/v1/sports/resources?resourceType=highlight` returned HTTP 400. Neither is mapped.

## XCasper

- Base: `https://movieapi.xspace-tech.eu.cc`
- Authentication: none
- Application envelope: `success: true` is required
- Request compatibility: calls send a browser-compatible User-Agent because requests without one currently receive HTTP 403 from the provider.
- Mapped operations:
  - `trending`: `/api/trending?page={page}&perPage=40`
  - `popular-movies`: `/api/hot`
  - `popular-series`: `/api/trending?page={page}&perPage=40`
  - `search`: `/api/search?keyword={q}&page={page}&perPage=40&subjectType=0`
  - `detail`: `/api/detail?subjectId={id}`
  - `upcoming`: `/api/coming-soon`
  - `music-search`: `/api/music/search?keyword={q}&page={page}&perPage=40&subjectType=6` (successful responses are cached server-side for 60 seconds per query)
- Live verification: search and detail were verified with `Avatar`; the platform router returned XCasper items, including title, year, rating, poster, and cast data.
- Music verification: `/api/music/search` and `/api/music/detail` returned Music metadata and artwork for `Tems`.
- Playback status: **guarded and disabled**. XCasper `/api/play`, `/api/bff/stream`, `/api/play-links`, `/api/stream`, and `/api/captions` currently return HTTP 403 with `Access denied. Automated requests are not allowed.` Movie, sports, and music playback operations are intentionally not mapped, so failed XCasper upstreams cannot add unnecessary playback latency. Re-enable only after the provider returns a playable URL or a verified range-capable stream.
- XCasper `/api/music/play`, `/api/music/stream`, and the supplied `/api/music/download?subjectId=...&subjectType=6` route also returned HTTP 502 for the tested item, so direct Music streaming/download is not mapped.
- Direct XCasper Music search was reliable in a bounded concurrent test but had variable upstream latency; the short server-side cache prevents repeated identical searches from reissuing the slow upstream request.

## Dave Tech Apis

- Base: `https://obitotechapis.devs.surf`
- Authentication: none
- Application envelope: `status: true` is required; HTTP 200 alone is not enough
- Mapped operations:
  - `trailer-search`: `/api/search?q={q}%20trailer&type=video&limit=1`
  - Music discovery: `music-search`, `music-suggestions`, `music-home`, `music-explore`, `music-charts`, `music-new-releases`, `music-moods`, and `music-mood`
  - Music metadata: `music-song`, `music-next`, `music-lyrics`, and `music-lyrics-search`
  - Verified download mapping: `music-download-mp3` → `/downloader/ytmp3?url={url}`. No MP4/audio-converter mapping is active until independently revalidated.
- Live verification:
  - `/ping` returned `status: true`.
  - `/youtube/music/search?q=Tems&type=songs&limit=3` returned song results with YouTube IDs, artists, albums, thumbnails, and durations.
  - `/youtube/music/home`, `/youtube/music/explore`, `/youtube/music/charts`, `/youtube/music/new-releases`, `/youtube/music/moods`, and `/youtube/music/moods/chill` returned populated shelves.
  - `/youtube/music/song/xukbqwRuN5w`, `/youtube/music/next/xukbqwRuN5w`, and `/youtube/music/lyrics/xukbqwRuN5w` returned successful metadata/queue/lyrics payloads.
  - `/api/search?q=Avatar%20trailer&type=video&limit=1` returned the official YouTube video ID `5PSNL1qE6VY`.
- Music cards use the returned YouTube video ID in a verified YouTube embed. The frontend gives Music its own search, My Music library, queue, repeat, autoplay, artist suggestions, and now-playing controls instead of mixing tracks into the movie/show watch list. This avoids presenting an unverified direct audio URL as playable media.
- Music chart and album/playlist shelf items are normalized to official YouTube playlist embeds. Mood and genre link shelves are normalized to usable browse chips instead of being reported as empty.
- The loader discards the retired `movies/trending` MediaFire mapping and the invalid `sports/sports-today` Wikipedia mapping if either remains in older persisted admin state.
- `/downloader/ytmp3` returned `status: true` for a verified YouTube URL, but the actual returned format was `webm`; ANONYVERSE displays the provider-reported format and never renames it to MP3. `/downloader/yta` returned HTTP 404 on the same verification pass and is not mapped. Download URLs remain subject to signed-URL and browser-download validation.
- The app does not convert or rename YouTube embeds into MP3, MP4, M4A, or WEBM files.
- Dave Tech is not a movie or live-sports playback source. Its OpenAPI catalog includes `/stream/video/:id`, `/stream/audio/:id`, `/downloader/ytv`, and related YouTube resolver routes, but the tested video route did not return a verified playback response and the downloader routes return downloads rather than a stable playback contract. These routes are deliberately excluded from `stream`, `sports-stream`, and `sports-live-stream` mappings. A future mapping requires a licensed source plus an end-to-end verified HLS, MP4, or official embeddable response.
- Deliberately excluded: downloader/converter routes, scraped Spotify tokens, NSFW, stalker, proxy, and social-download categories.

## Routing defaults

XCasper is available as a movie catalogue/detail and Music-catalogue fallback. Dave Tech is available for validated trailer and Music discovery, including shelf normalization into the existing audio-card model. Movie/show detail dialogs render a direct HTTPS trailer supplied by XCasper when present; otherwise `/api/trailer` supplies a Dave Tech YouTube embed. The admin panel can inspect provider health, mapped operations, raw responses, and routing order.

Playback URLs are probed server-side with a small range request before they are returned to the browser. HTTP error responses and JSON/HTML error documents are rejected, allowing provider failover instead of showing a misleading browser “source not supported” error. The live-sports row only advertises a match when a configured provider returns a live stream URL; otherwise it falls back to upcoming fixtures. Routing dropdown changes remain local until **Save routing** is pressed; built-in provider safeguards are reapplied on every admin save.
