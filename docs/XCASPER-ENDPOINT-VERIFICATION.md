# XCasper v2 endpoint verification

Validated against `https://movieapi.xspace-tech.eu.cc` on 2026-12-12 with the ANONYVERSE browser-compatible User-Agent.

## Enabled catalogue and metadata routes

The new host returned HTTP 200 and `success: true` envelopes for movie/TV search (`/api/search`), trending (`/api/trending`), popular movie and TV lists (`/api/hot`), upcoming titles (`/api/coming-soon`), and movie/TV detail (`/api/detail`). Live sports (`/api/live`, `/api/live/schedule`, `/api/live/leagues`) and Sportz catalogue routes (homepage, fixtures, replays, news) also returned useful successful data. Music search (`/api/music/search`) returned populated Music items and artwork. ANONYVERSE maps only the routes represented by the current API domains and normalizers.

## Additional discovery

The host also exposes rich detail, homepage sections, ShortTV, NunoDrama provider discovery, Music homepage/categories/detail, NovelHub, NewToxic, Chinese dramas, education, and other catalogues. These are not silently presented as working ANONYVERSE features: they need dedicated adapters, request-variable handling, and UI/API domains. Novel routes also require an `opConfId` or JWT on several calls. ShortTV signed media URLs were not probed.

## Playback and downloads

Movie/TV playback probes to `/api/play`, `/api/bff/stream`, `/api/play-links`, and `/api/stream`, plus captions, returned HTTP 403 with `Access denied. Automated requests are not allowed.` Live sports stream routes were not verified with a valid match and are disabled in the XCasper preset. Music `/api/music/play`, `/api/music/stream`, and `/api/music/download` returned HTTP 502 for the tested item. No XCasper playback, captions, or direct music download operation is active. ANONYVERSE only returns provider media after the existing server-side Range/content-type probe succeeds.
