# Provider integrations

ANONYVERSE keeps provider credentials server-side and routes catalogue requests through the provider router. A provider must return a successful HTTP response and, where documented, a successful application-level envelope before its result is accepted.

## FRAMEX

- Base: `https://framex.wolvarex.com/api`
- Authentication: `X-API-Key` from `FRAMEX_API_KEY`
- Role: primary movies, shows, anime, live TV, sports, and playback provider
- Playback: enabled through the existing signed URL flow. Signed URLs are not cached and are refreshed by the client before expiry.

## XCasper

- Base: `https://movieapi.xcasper.space`
- Authentication: none
- Application envelope: `success: true` is required
- Request compatibility: calls send a browser-compatible User-Agent because requests without one currently receive HTTP 403 from the provider.
- Mapped operations:
  - `trending`: `/api/trending?page={page}&perPage=40`
  - `popular-movies`: `/api/hot`
  - `popular-series`: `/api/trending?page={page}&perPage=40`
  - `search`: `/api/search?keyword={q}&page={page}&perPage=40&subjectType=0`
  - `detail`: `/api/detail?subjectId={id}`
  - `music-search`: `/api/music/search?keyword={q}&page={page}&perPage=40&subjectType=6`
- Live verification: search and detail were verified with `Avatar`; the platform router returned XCasper items, including title, year, rating, poster, and cast data.
- Music verification: `/api/music/search` and `/api/music/detail` returned Music metadata and artwork for `Tems`.
- Playback status: **guarded and disabled**. XCasper `/api/play` and `/api/bff/stream` currently return HTTP 502 with `fetch failed` for the tested movie. The stream operation is intentionally not mapped, so a failed XCasper upstream cannot add latency to FRAMEX playback failover. Re-enable only after the provider returns a playable URL or a verified range-capable stream.
- XCasper `/api/music/play`, `/api/music/stream`, and the supplied `/api/music/download?subjectId=...&subjectType=6` route also returned HTTP 502 for the tested item, so direct Music streaming/download is not mapped.

## Dave Tech Apis

- Base: `https://obitotechapis.devs.surf`
- Authentication: none
- Application envelope: `status: true` is required; HTTP 200 alone is not enough
- Mapped operation:
  - `trailer-search`: `/api/search?q={q}%20trailer&type=video&limit=1`
  - `music-search`: `/youtube/music/search?q={q}&type=songs&limit=20`
- Live verification:
  - `/ping` returned `status: true`.
  - `/youtube/music/search?q=Tems&type=songs&limit=1` returned a song result.
  - `/api/search?q=Avatar%20trailer&type=video&limit=1` returned the official YouTube video ID `5PSNL1qE6VY`.
- Music cards use the returned YouTube video ID in a verified YouTube embed. The frontend gives Music its own search, My Music library, queue, repeat, autoplay, artist suggestions, and now-playing controls instead of mixing tracks into the movie/show watch list. This avoids presenting an unverified direct audio URL as playable media.
- Format choices are shown for future provider support, but downloads are only enabled for a verified direct original media URL. The app does not convert or rename YouTube embeds into MP3, MP4, M4A, or WEBM files.
- Deliberately excluded: downloader/converter routes, scraped Spotify tokens, NSFW, stalker, proxy, and social-download categories.

## Routing defaults

FRAMEX remains the first provider for existing movie and playback operations. XCasper is available as a movie catalogue/detail and Music-catalogue fallback. Dave Tech is available for validated trailer and Music discovery. Movie/show detail dialogs render a direct HTTPS trailer supplied by XCasper when present; otherwise `/api/trailer` supplies a Dave Tech YouTube embed. The admin panel can inspect provider health, mapped operations, raw responses, and routing order.

Playback URLs are probed server-side with a small range request before they are returned to the browser. HTTP error responses and JSON/HTML error documents are rejected, allowing provider failover instead of showing a misleading browser “source not supported” error. Routing dropdown changes remain local until **Save routing** is pressed; built-in provider safeguards are reapplied on every admin save.
