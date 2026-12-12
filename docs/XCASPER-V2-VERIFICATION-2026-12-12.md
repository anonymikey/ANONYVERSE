# XCASPER v2.0 verification

Verified against `https://movieapi.xspace-tech.eu.cc` on 2026-12-12.

## Safe mappings

- Movie/TV search: `/api/search?keyword={q}&page={page}&perPage=40&subjectType=0` — HTTP 200, `success: true`, populated `data.items`.
- Trending: `/api/trending?page={page}&perPage=40` — HTTP 200, `success: true`, populated `data.subjectList`.
- Popular movies/TV: `/api/hot` — HTTP 200, `success: true`, populated `data.movie` and `data.tv`.
- Upcoming: `/api/coming-soon` — HTTP 200, `success: true`, populated `data.subjects`.
- Movie/TV detail: `/api/detail?subjectId={id}` — HTTP 200, `success: true`, populated `data.subject`, `stars`, `resource`, and trailer metadata.
- Live sports: `/api/live`, `/api/live/schedule`, `/api/live/leagues` — HTTP 200, `success: true`, populated match, schedule, and league data.
- Sportz home, fixtures, replays, and news — HTTP 200, `success: true`; fixtures are nested in `data.list`/`data.fixtures.list`.
- Music search: `/api/music/search?keyword={q}&page={page}&perPage=40&subjectType=6` — HTTP 200, `success: true`, populated `data.items`.

## Not enabled as verified playback

- `/api/play`, `/api/bff/stream`, `/api/play-links`, `/api/stream`, and `/api/captions` returned HTTP 403 with `Access denied. Automated requests are not allowed.` No media URL was available to probe.
- `/api/music/play`, `/api/music/stream`, and `/api/music/download` returned HTTP 502 for the tested track. They remain outside active XCasper routing.
- ShortTV returned useful catalog data, but its signed media URLs were not probed and are not treated as verified playback.
- Anime homepage returned an empty successful envelope; anime detail returned an unsuccessful envelope.
- DramaBox returned an unsuccessful envelope. NovelHub homepage worked, but several other routes required `opConfId` or a JWT.

## Implementation rule

ANONYVERSE uses `success: true` as the upstream envelope check. A JSON URL is never considered playable until the media URL passes the server-side Range/content-type probe in `api/play.js`.
