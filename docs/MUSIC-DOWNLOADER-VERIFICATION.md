# Music downloader verification

Validated against the Dave Tech API documentation and live routes on 2026-12-12.

Dave Tech publishes its machine-readable catalog at `https://obitotechapis.devs.surf/api-catalog.json`, OpenAPI at `https://obitotechapis.devs.surf/openapi.json`, and usage guidance at `https://obitotechapis.devs.surf/llms.txt`. The API is unauthenticated and returns JSON with a `status` field; a successful HTTP status alone is not sufficient.

Relevant documented routes are:

- `/downloader/ytmp3?url=...`: attempts MP3 conversion and may return a direct audio stream in another actual format such as WebM.
- `/downloader/ytmp4?url=...`: YouTube video download as MP4.
- `/downloader/yta?url=...`: documented by the catalog, but returned HTTP 404 in the 2026-12-12 live check and is not mapped by ANONYVERSE.
- `/downloader/ytastream?url=...`: direct YouTube audio stream with actual format.
- `/downloader/ytplay?q=...` and `/downloader/ytplayv2?q=...`: resolve audio by title or URL and return direct audio metadata.
- `/downloader/ytv?url=...&quality=360`: YouTube video download with quality selection.
- `/downloader/video?q=...` or `?url=...`: MP4 by title or YouTube URL.
- `/spotify/play?q=...` or `?url=...`: playback metadata and a playback URL.
- `/spotify/download?q=...` or `?url=...`: download status, not a guaranteed file conversion.
- `/downloader/spotifyv2?q=...`: Spotify search resolver.
- `/downloader/soundcloud?q=...`: search or resolve a SoundCloud track with direct stream fields.

The catalog explicitly says YouTube MP3 may return a different actual format and that Spotify download status does not guarantee a full-track file. ANONYVERSE must therefore display the provider's returned format, validate the returned media URL server-side, and report conversion/provider failure rather than assigning a misleading extension.

For background playback, ANONYVERSE can keep a compact in-page player alive while the SPA route changes. Device-level playback above other apps is controlled by browser and operating-system permissions. The Web Media Session API can expose play, pause, next, previous, seek, and artwork metadata to supported browser notification/lock-screen controls, but a webpage cannot grant itself permission to play over other apps. The product should request no unnecessary permission and show the browser/OS media controls when supported.

## References

[1]: https://obitotechapis.devs.surf/api-catalog.json "Dave Tech machine-readable endpoint catalog"
[2]: https://obitotechapis.devs.surf/openapi.json "Dave Tech OpenAPI specification"
[3]: https://obitotechapis.devs.surf/llms.txt "Dave Tech API usage guide"

## Live smoke result

On 2026-12-12, `/downloader/ytmp3?url=https://youtu.be/UHV0ja0vhzU` returned HTTP 200 with `status: true`, title `What You Need`, `format: webm`, and a `download_url` whose media MIME is `audio/webm`. The corresponding `/downloader/yta` call returned HTTP 404, so it is not an active ANONYVERSE mapping. The current verification does not claim unprobed downloader routes as working.

The returned Googlevideo URLs can be signed to Dave Tech's egress IP. A probe from ANONYVERSE may consequently receive HTTP 403 even when the provider response is structurally valid. The resolver accepts this specific signed-provider case after validating HTTPS and the Googlevideo hostname, reports `validation: signed-provider-url`, and rejects other failed probes or error documents. Native audio playback falls back to the YouTube embed when the browser cannot play the signed direct URL. The frontend no longer opens these signed URLs in a blank tab: it reports that the provider URL is not browser-downloadable and leaves playback available in Video mode. This avoids claiming a conversion or download that did not occur.

ANONYVERSE shows staged progress—resolving, validating, and starting the browser download. Because the final file is an upstream signed URL and is not streamed through an ANONYVERSE byte-counting proxy, the UI does not fabricate byte-level percentage progress.

XCasper Music search is available for catalogue discovery on the v2 host, but `/api/music/download?subjectId=4407842909526050176&subjectType=6` returned HTTP 502. ANONYVERSE does not call that unverified route. Direct Music downloads currently use only the validated Dave Tech YouTube path when a verified YouTube URL is supplied. The current smoke result for Dave Tech remains `format: webm`, `validation: signed-provider-url`, and `downloadable: false`, so the frontend does not open a broken browser tab.
