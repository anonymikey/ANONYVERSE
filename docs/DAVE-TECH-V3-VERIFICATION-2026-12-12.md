# Dave Tech Apis v3.8 verification

Verified against `https://obitotechapis.devs.surf` on 2026-12-12. Primary sources: [catalog](https://obitotechapis.devs.surf/api-catalog.json), [OpenAPI](https://obitotechapis.devs.surf/openapi.json), and [integration guide](https://obitotechapis.devs.surf/llms.txt).

## Contract

Dave Tech is unauthenticated and CORS-enabled. Successful and failed responses include `status`; HTTP 200 alone is not success. The catalog reports 138 routes across downloader, YouTube, search, AI, information, voice, anime, tools, fun, religion, random, and other categories. Routes call public upstream services and may be rate-limited or intermittently unavailable.

## Relevant probe results

The following routes returned HTTP 200 with `status:true` during the verification pass: `/ping`; `/api/search?q=Avatar%20trailer&type=video&limit=3`; `/api/suggestions?q=Tem`; `/api/video/UHV0ja0vhzU`; `/youtube/music/search?q=Tems&type=songs&limit=3`; `/youtube/music/suggestions?q=Tem`; `/youtube/music/home`; `/youtube/music/explore`; `/youtube/music/charts`; `/youtube/music/new-releases`; `/youtube/music/moods`; `/youtube/music/moods/chill`; `/youtube/music/song/xukbqwRuN5w`; `/youtube/music/next/xukbqwRuN5w`; `/youtube/music/lyrics/xukbqwRuN5w`; `/search/lyrics?q=Tems%20Me%20%26%20U`; `/search/spotify?q=Tems&limit=3&provider=auto`; `/search/gimage?q=Avatar%20movie&limit=3`; `/search/wallpaper?q=nature&page=1&limit=3`; `/search/wikipedia?q=Avatar%20film&lang=en&limit=3`; `/tools/weather?city=Nairobi`; and `/tools/dictionary?word=cinema`.

`/api/video/UHV0ja0vhzU` returned video metadata and a formats list, but its raw playability state was `UNPLAYABLE` with “The page needs to be reloaded”; its captions flag was false. `/api/captions?videoId=UHV0ja0vhzU&lang=en` returned HTTP 404 and is not a verified captions source. `/downloader/ytmp3?url=https://youtu.be/UHV0ja0vhzU` returned `status:true` with `format:webm` and a `download_url`; `/downloader/yta` returned HTTP 404. Existing ANONYVERSE mappings retain only the live-verified ytmp3 template, and must report the provider's actual format rather than claiming conversion.

## Safe expansion candidates

The strongest ANONYVERSE-compatible additions are YouTube Music catalogue shelves and metadata: suggestions, home, explore, charts, new releases, moods, mood detail, song detail, artist, album, playlist, queue, and lyrics. They return catalogue objects or shelves and can be adapted to the existing `audio` normalizer and Music UI without exposing direct media URLs. Search lyrics, Spotify metadata search, image search, wallpapers, Wikipedia, weather, and dictionary also returned successful responses but require separate API routes/UI surfaces and are not silently added to the movie/music router.

Downloader routes for TikTok, Instagram, Facebook, social sites, Spotify, MediaFire, and converter/tool routes remain excluded by product policy and rights/safety review. The API catalog itself labels sensitive categories including NSFW, stalker, proxy, token scraping, and social downloaders; none should be integrated.
