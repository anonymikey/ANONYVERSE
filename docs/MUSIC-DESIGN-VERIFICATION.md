# Music interface verification

ANONYVERSE's Music workspace follows the interaction patterns documented by the official Spotify and YouTube Music help pages: a dedicated library, saved tracks, a play queue, queue ordering/removal, repeat, autoplay/discovery, and a persistent now-playing experience. Spotify documents adding tracks to a queue, reordering them, removing them, and clearing the queue [1]. Spotify also documents saving songs and albums to a library and following artists separately [2]. YouTube Music documents on-demand playback, queuing, repeat, unlimited skipping, Music Tuner, artist discovery, background play, and downloads as product features whose availability varies by membership and region [3].

The implementation therefore gives Music its own search page, My Music collection, queue, repeat-off/repeat-one/repeat-queue choices, autoplay preference, artist-based related suggestions, and Music-specific player controls. Tracks do not use the movie/show watch list.

The current Dave Tech Music integration returns YouTube video IDs rather than verified MP3 or MP4 files. ANONYVERSE uses those IDs in YouTube embeds and does not convert or download YouTube media. YouTube's official offline guidance describes downloads through supported YouTube experiences, including Premium and regional availability, rather than a general MP3/MP4 conversion API [4]. ANONYVERSE exposes format choices for the future, but only enables an original-file download when a provider supplies a verified direct media URL. It does not rename one format as another or claim unsupported conversion works.

## References

[1]: https://support.spotify.com/us/article/play-queue/ "Spotify Play Queue"
[2]: https://support.spotify.com/us/article/your-library/ "Spotify Your Library"
[3]: https://support.google.com/youtubemusic/answer/6313529?hl=en "YouTube Music features"
[4]: https://support.google.com/youtube/answer/7381437?hl=en "YouTube videos offline FAQs"
