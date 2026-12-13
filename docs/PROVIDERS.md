# Provider integrations

ANONYVERSE keeps provider credentials server-side and routes catalogue requests through the provider router. A provider must return a successful HTTP response and, where documented, a successful application-level envelope before its result is accepted.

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
