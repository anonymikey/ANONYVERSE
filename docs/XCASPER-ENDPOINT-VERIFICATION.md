# XCasper endpoint verification

Validated 2026-11-29 with `User-Agent: Mozilla/5.0 (compatible; ANONYVERSE/1.0)`.

## Working catalogue and metadata routes

- `https://movieapi.xcasper.space/api/search?keyword=Avatar&page=1&perPage=3&subjectType=0` returned HTTP 200 with `success: true` and movie items.
- `https://movieapi.xcasper.space/api/detail?subjectId=8906247916759695608` returned HTTP 200 with rich Avatar metadata, cast, and a trailer object containing a direct MP4 URL.
- `https://movieapi.xcasper.space/api/rich-detail?subjectId=8906247916759695608` returned HTTP 200.
- `https://movieapi.xcasper.space/api/homepage` returned HTTP 200, although its current home lists were mostly empty.

## Working Music discovery

- `https://movieapi.xcasper.space/api/music/search?keyword=Tems&page=1&perPage=3&subjectType=6` returned HTTP 200 with Music-only items such as `Tems - Me & U (Official Video)` and cover artwork.
- `https://movieapi.xcasper.space/api/music/detail?subjectId=4407842909526050176&subjectType=6` returned HTTP 200 with Music metadata.
- XCasper `/api/music/play` and `/api/music/stream` returned HTTP 502 for the tested subject, so direct XCasper Music streaming is not mapped.
- XCasper `/api/music/download?subjectId=4407842909526050176&subjectType=6` also returned HTTP 502 (`fetch failed`). Requests using `id` or `musicId` were rejected because the route requires `subjectId`.
- Dave Tech Music search returned YouTube video IDs and thumbnails: `https://obitotechapis.devs.surf/youtube/music/search?q=Tems&type=songs&limit=3`. These results can be presented through YouTube embeds rather than pretending they are direct MP3 streams.

## Working trailer discovery

- `https://obitotechapis.devs.surf/api/search?q=Avatar%20trailer&type=video&limit=3` returned HTTP 200 with official YouTube video IDs, titles, and thumbnails.
- XCasper movie detail metadata also includes direct trailer MP4 information for Avatar. ANONYVERSE now prefers this metadata and falls back to a Dave Tech YouTube embed when detail metadata has no trailer.

## Playback limitations

- `https://movieapi.xcasper.space/api/play?subjectId=1050173597374890184&resolution=720` returned HTTP 502 (`fetch failed`) for the tested title.
- `https://movieapi.xcasper.space/api/bff/stream?subjectId=1050173597374890184&resolution=720` returned HTTP 502 (`fetch failed`).
- `https://movieapi.xcasper.space/api/stream?id=3737&type=movie` returned HTTP 502 (`fetch failed`).
- FRAMEX can return HTTP 200 signed playback URLs that then return an HTTP 404 JSON error document (`No video resource is available for this title`). ANONYVERSE now probes returned URLs with a short Range request and rejects non-media responses before the browser receives them.

## Live sports

- `https://movieapi.xcasper.space/api/live` and `/api/live/schedule` returned HTTP 200 with `success: true` and real team avatar URLs. The existing sports normalizer now recognizes nested team artwork fields.
