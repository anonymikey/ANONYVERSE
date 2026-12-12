# ANONYVERSE production audit — 12 December 2026

Production URL: `https://www.anonymiketech.com/`

The catalogue and discovery paths are partly healthy, but movie playback and live-sports playback remain unavailable in production. XCasper is the strongest verified movie catalogue provider. Dave Tech is the strongest verified Music provider. GOAL API is the strongest sports catalogue provider by current routing and health results. No provider returned a verified playable movie or sports stream during this audit.

## Scope and method

I tested the public site from the homepage through Movies, Shows, Anime, Live TV, Live Sports, Music, and My List. I also tested public browse and search APIs, movie detail, movie playback, live-sports playback, native XCasper endpoints, native Dave Tech endpoints, and the signed-in Admin Overview, Providers, Routing, Health, Endpoints, and Tester tabs.

The production admin token was used only in the live browser session. It is not included in this report or any repository file.

## Public site results

| Area | Result | Evidence |
| --- | --- | --- |
| Homepage | Loads | Navigation and primary sections rendered. |
| Movies | Loads | Current movie cards rendered. |
| Shows | Loads with no cards during the test | The page rendered, but its result set was empty. |
| Anime | Fails to load content | The UI displayed “Couldn’t load (Content is temporarily unavailable...)”. |
| Live TV | Loads | Three stations rendered, with 44 visible card/button elements. |
| Live Sports | Loads | 52 visible card/button elements rendered. |
| Music | Loads | Tems search returned 20 cards. |
| My List | Loads | Empty-state view rendered. |

## Public API results

| Endpoint or operation | HTTP result | Result |
| --- | --- | --- |
| `trending` | 200 | 40 items |
| `popular-movies` | 200 | 7 items |
| `popular-series` | 200 | 40 items |
| `latest-movies` | 503 | Unavailable |
| `latest-series` | 503 | Unavailable |
| `upcoming` | 200 | 20 items |
| Movie search `Avatar` | 200 | 12 items |
| Anime search `Naruto` | 503 | Unavailable |
| `sports-live` | 200 | 4 items |
| `sports-today` | 200 | 4 items |
| `sports-replays` | 200 | 24 items |
| `sports-highlights` | 200 | 24 items |
| `live-tv` | 200 | Three stations plus international and category data |
| `music-search` | 200 | 20 items |
| `music-home` | 200 | 25 items |
| `music-explore` | 200 | 43 items |
| `music-new-releases` | 200 | 23 items |
| `music-charts` | 200 | Empty normalized result |
| `music-moods` | 200 | Empty normalized result |

The empty Music charts and moods results indicate a normalizer or response-shape mismatch even though Dave Tech returned successful catalogue responses during the provider verification pass.

## Playback results

### Movies

`Jagun Jagun 2 (War of Warriors)` loaded with metadata, overview, cast, and trailer. Clicking Play opened the player, but playback failed with the frontend message “Couldn’t start playback (Content is temporarily unavailable...)”. Direct production `/api/play` probes for five current movie titles all returned HTTP 503.

XCasper playback candidates were also tested directly:

- `/api/play`: HTTP 502, upstream fetch failed.

- `/api/bff/stream`: HTTP 502, upstream fetch failed.

- `/api/play-links`: HTTP 502 wrapping upstream HTTP 403.

- `/api/stream`: HTTP 400 when required parameters were omitted.

- `/api/captions`: HTTP 400 when `subjectId` and `streamId` were omitted.

No playable movie URL was returned. XCasper movie playback mappings remain disabled, which is the correct behavior until the upstream returns a verified playable source.

### Live sports

All four current live matches returned HTTP 503 from production `/api/play`. Direct XCasper probes returned HTTP 403 for both `/api/live/stream?matchId=...` and `/api/live/resource?...`.

The live catalogue includes matches whose `playPath` is empty or whose upstream resource endpoint rejects automated requests. The current evidence does not support enabling XCasper sports playback.

## Native provider verification

### XCasper

The following endpoints returned HTTP 200 with `success: true` during the audit:

- `/api/trending?page=0&perPage=1`

- `/api/hot`

- `/api/coming-soon`

- `/api/live`

- `/api/live/schedule`

- `/api/live/leagues`

- `/api/sportz/homepage`

- Music search with `page=1`

- Movie search with `page=1`

- Movie detail for a fresh `Avatar` search result

XCasper requires `page=1` for the tested search routes. Requests using `page=0` returned HTTP 400. The admin Tester returned HTTP 200 and `success: true` for `sports-live`; its normalizer reported zero items even though the raw payload contained `data.matchList`, so that Tester count is a normalization issue rather than proof that the endpoint is empty.

XCasper is suitable for movie and show catalogue/detail metadata and as a sports catalogue source. Its playback endpoints are not suitable for production routing at present.

### Dave Tech

The following native routes returned HTTP 200 with `status: true`:

- `/api/suggestions?q=Tem`

- `/search/lyrics?q=Tems Me & U`

- `/tools/weather?city=Nairobi`

- `/search/wikipedia?q=Avatar&lang=en&limit=1`

- `/search/gimage?q=Avatar&limit=1`

- `/tools/dictionary?word=cinema`

The admin Tester independently confirmed Dave Tech `music-search` for `Tems`: HTTP 200, 650 ms, and 20 items. The response included title, artist, album, thumbnail, duration, and YouTube video ID.

The Dave Tech Music catalogue and metadata routes previously verified in the repository documentation remain the safest additions: suggestions, home, explore, charts, new releases, moods, mood detail, song detail, queue, lyrics, and lyrics search. These routes return catalogue data and do not expose an unverified direct playback URL.

Two active Dave Tech admin mappings are unhealthy:

- `movies / trending` points to `/downloader/mediafire?url={url}&download={download}` and returned HTTP 400 because the required MediaFire URL is absent.

- `sports / sports-today` points to `/information/wikipedia?q={q}` and returned HTTP 404 because the route is not present at the provider.

These mappings should be removed or replaced. XCasper already provides a verified sports schedule route, so Dave Tech should not be used as a sports schedule fallback.

## Admin health and performance

A fresh Health-tab run completed at 18:58:37 UTC on 12 December 2026. The fresh result contained no FrameX rows, confirming that FrameX is not in the active provider registry. An earlier cached health view contained stale FrameX rows, but the fresh run replaced them.

| Provider | Section | Status | Latency | Items | Finding |
| --- | --- | --- | --- | --- | --- |
| Dave Tech | Movies | Down 400 | 135 ms | — | Incorrect MediaFire downloader mapping used as movie trending. |
| Dave Tech | Sports | Down 404 | 155 ms | — | Incorrect Wikipedia mapping used as sports-today. |
| Dave Tech | Music | Up | 733 ms | 20 | Working Music search. |
| Dave Tech | Health | Up | 159 ms | — | `/ping` healthy. |
| XCasper | Movies | Up | 983 ms | 40 | Working movie catalogue probe. |
| XCasper | Sports | Up | 756 ms | 16 | Working sports catalogue probe. |
| XCasper | Music | Up, empty normalized result | 1074 ms | 0 | Raw route succeeds, normalizer does not extract the tested shape. |
| XCasper | Health | Up | 980 ms | — | Trending health probe succeeds. |
| GOAL API | Sports | Up | 587 ms | 42 | Strongest current sports catalogue probe. |

The Providers tab showed five active providers: Dave Tech, XCasper, GOAL API, YouTube Data API, and rapidapi. FrameX was absent. The admin panel showed Dave Tech as partial, XCasper as operational, GOAL API as operational, YouTube as unknown, and rapidapi as unknown.

Historical usage showed the following totals:

- GOAL API: 341 requests, 6 errors, 445 ms average.

- RapidAPI: 31 requests, 24 errors, 66 ms average.

- Dave Tech: 241 requests, 9 errors, 591 ms average.

- XCasper: 3,951 requests, 127 errors, 695 ms average.

- YouTube: 485 requests, 142 errors, 333 ms average.

- FrameX historical records: 2,342 requests, 854 errors, 916 ms average.

FrameX appears only in historical usage after the fresh check. It is not an active provider or routing entry.

## Routing assessment

The current routing shown in Admin is:

| Section | Mode | Current order |
| --- | --- | --- |
| Movies and shows | Auto failover | XCasper, Dave Tech |
| Anime | Auto failover | No provider |
| Live TV | Auto failover | No provider |
| Live sports | Auto failover | GOAL API, rapidapi, XCasper, Dave Tech, YouTube |
| Music | Auto failover | Dave Tech, XCasper |

The movie and Music orders are supported by the verified results. Anime has no configured provider, which matches the production 503. Live TV uses its separate YouTube integration even though the generic provider routing panel lists no provider for Live TV.

For sports catalogue requests, GOAL API should remain first. XCasper has a successful sports catalogue and health probe and should be evaluated ahead of rapidapi. RapidAPI has a high historical error ratio and an unknown current health state. Dave Tech should not remain a sports schedule fallback while its mapped route returns 404. YouTube should remain a lower-priority support or highlights fallback until its error rate is reduced.

No routing changes were saved during this audit.

## Safe endpoint additions

The following successful Dave Tech operations are suitable candidates for explicit ANONYVERSE surfaces or metadata utilities:

- Suggestions.

- Lyrics search.

- Wikipedia search.

- Image search.

- Weather.

- Dictionary.

- Music shelves and Music metadata already documented in the repository.

The following XCasper operations are already suitable for catalogue integration or can support additional catalogue coverage:

- Trending.

- Hot/popular titles.

- Coming soon.

- Search with `page=1`.

- Detail.

- Live catalogue.

- Live schedule.

- Live leagues.

- Sportz homepage.

- Sports replays, fixtures, and news where the response normalizer is confirmed.

None of these endpoint additions fixes playback. Playback requires a provider that returns a valid media URL or a verified official embed.

## Required next changes

1. Remove the Dave Tech `movies/trending` MediaFire mapping.

1. Remove or replace the Dave Tech `sports/sports-today` Wikipedia mapping.

1. Move XCasper ahead of rapidapi for sports catalogue failover, or remove rapidapi if it is no longer needed.

1. Add or enable an anime provider before presenting Anime as a working section.

1. Fix the XCasper sports normalizer so `data.matchList` is counted and displayed consistently in admin and public responses.

1. Fix the Dave Tech Music charts and moods normalizers so successful shelves are not reported as empty.

1. Keep XCasper movie and sports playback mappings disabled until a real playable URL passes range and browser playback checks.

1. Investigate an official embed or a separate verified playback provider for movies and live sports. Do not claim playback support based on catalogue success alone.

## Final status

   ANONYVERSE has working discovery for Movies, Live TV, Live Sports, and Music, with XCasper and Dave Tech providing the strongest verified catalogue and Music coverage. Shows rendered without cards, Anime is unavailable, and two browse categories returned 503. Movie and live-sports playback are blocked by upstream 403/502 responses and production `/api/play` 503 responses. The active provider registry no longer contains FrameX, and the current movie and Music routing order is appropriate. Sports routing should be adjusted after the failed rapidapi history and Dave Tech sports mapping are cleaned up.

