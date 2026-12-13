# Playback backend options for licensed ANONYVERSE content

ANONYVERSE should use a licensed video platform as the playback origin for movies and owned live events. Mux, Cloudflare Stream, Bunny Stream, and AWS MediaConvert/MediaPackage can deliver HLS, but none supplies legal movie files from a catalogue ID. Dave Tech remains suitable for verified trailer search, YouTube metadata, Music metadata, and the existing download flow; it is not a verified movie or live-sports playback source.

## Current production state

The production Admin state was inspected without changing configuration. Dave Tech is enabled at `https://obitotechapis.devs.surf` and maps only `trailer-search`, Music discovery and metadata operations, and `music-download-mp3`. It has no `stream`, `sports-stream`, or `sports-live-stream` mapping.

XCasper is enabled at `https://movieapi.xspace-tech.eu.cc`. Its production mappings cover catalogue, detail, latest rows, Music search, and sports metadata. It has no movie or sports playback mapping. Movie routing is automatic with XCasper first. Sports routing is automatic with GOAL API first, followed by XCasper and YouTube. Music routing is automatic with Dave Tech first and XCasper second.

The public movie playback probe still returned HTTP 503 during this audit. This confirms that the current outage remains an upstream-source problem. No provider mapping was added to turn that error into a false success.

The live-match path has the same source-side limitation. Production returned a live Lazio–AS Roma card from XCasper with no `media` URL. The corresponding `/api/play` request returned HTTP 503, while the direct XCasper stream route returned HTTP 403 with an automated-request denial. Live metadata is therefore working, but live video delivery is not configured or verified. ANONYVERSE now hides live cards unless a configured provider returns a stream URL successfully, then falls back to upcoming fixtures. This prevents a dead live card from being presented as playable; it does not create a broadcast source.

## Service comparison

| Service | VOD HLS | Live HLS | What it provides | Signed or protected playback | Fit for ANONYVERSE |
|---|---|---|---|---|---|
| Mux | Yes. Mux exposes an HLS manifest at `https://stream.mux.com/{PLAYBACK_ID}.m3u8`. [1] | Yes, through Mux live streams and playback IDs. [1] | Ingest, encoding, storage, playback, and delivery in one video platform. | Signed playback tokens are supported for protected assets. [1] | Strongest simple option when ANONYVERSE uploads licensed movie files or owns live inputs. |
| Cloudflare Stream | Yes. The official manifest pattern is `https://customer-<CODE>.cloudflarestream.com/<UID>/manifest/video.m3u8`. [2] | Yes. The same manifest model applies to live inputs, with an optional low-latency HLS mode. [2] | Upload and live ingest, encoding, storage, delivery, and player compatibility. | Signed URLs/tokens are supported for access-controlled video. [2] | Strong option for licensed VOD and live events, especially where web, iOS, and Android players should share one manifest contract. |
| Bunny Stream | Yes. Bunny documents `https://{pull_zone}.b-cdn.net/{video_id}/playlist.m3u8`. [3] | Live delivery is not the main capability documented by the reviewed Stream storage contract. A separate live design must be confirmed before selecting it for live games. | Video storage, transcoding, CDN delivery, embeds, HLS, thumbnails, captions, and MP4 fallbacks. [3] | Token-authenticated CDN delivery is available through Bunny's security features, but the exact signing design must be configured and tested for the deployed player. | Good lower-complexity VOD candidate for licensed movie files. Do not select it as the live-sports answer without a separate live-ingest and HLS verification. |
| AWS MediaConvert + MediaPackage | Yes. MediaConvert creates adaptive-bitrate streaming outputs, and MediaPackage provides Apple HLS endpoints. [4] [5] | Yes, with a live ingest and channel or origin design in MediaPackage. [5] | MediaConvert handles file-based transcoding. MediaPackage handles packaging and origin delivery. Storage, ingest, CDN, authorization, and orchestration are separate AWS components. [4] [5] | Encryption, access control, and CloudFront or application-level authorization can be assembled into the architecture. [5] | Best for a larger catalog or broadcast workflow where ANONYVERSE needs control over encoding, packaging, DRM, and operations. It has the highest implementation cost. |

## Recommended architecture

For a first licensed-content deployment, Cloudflare Stream or Mux is the shortest path from an owned video file to a verified HLS manifest. The application would store a provider asset ID with each title, request a short-lived signed playback token from a server-side endpoint, and return the manifest URL only after the asset is authorized for that viewer.

The existing `/api/play` broker already rejects HTML, JSON, and failed media probes. A licensed HLS integration should add a provider adapter that returns a manifest URL from a trusted asset record, then let the same broker verify the response. The adapter should not derive a playback URL from a third-party catalogue ID alone.

For live sports that ANONYVERSE owns or is licensed to carry, Cloudflare Stream Live, Mux Live, or an AWS MediaPackage channel can provide the ingest-to-HLS path. The frontend and mobile client can use HLS-compatible players. The backend still needs to manage authorization, event metadata, token expiry, and stream health.

## Dave Tech decision

Dave Tech is retained only for verified trailers, YouTube metadata, Music discovery and metadata, and the already-tested download mapping. Its catalog contains YouTube-related stream and downloader routes, but the tested `/stream/video/:id` route did not produce a verified playback result. The `/downloader/ytv` route returned a download URL rather than a stable playback manifest, and `/downloader/ytplay` returned an audio download response.

The provider definition therefore does not map Dave Tech to `stream`, `sports-stream`, or `sports-live-stream`. The documentation now records this exclusion. Adding one of those mappings would require a licensed content source and a successful end-to-end probe that confirms HLS, range-capable MP4, or an official embeddable player response.

## References

[1]: https://www.mux.com/docs/api-reference/stream/streaming/get-hls-manifest "Mux Get HLS manifest"
[2]: https://developers.cloudflare.com/stream/viewing-videos/using-own-player/ "Cloudflare Stream use your own player"
[3]: https://bunny.net/docs/stream/storage-structure "Bunny Stream storage structure"
[4]: https://docs.aws.amazon.com/mediaconvert/latest/ug/choosing-a-streaming-output-groups.html "AWS Elemental MediaConvert streaming output groups"
[5]: https://docs.aws.amazon.com/mediapackage/latest/ug/endpoints-hls.html "AWS Elemental MediaPackage HLS endpoints"
