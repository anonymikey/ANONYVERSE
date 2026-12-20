// Run with: npm test   (offline: all provider traffic is mocked)
import test from "node:test";
import assert from "node:assert/strict";

process.env.ADMIN_TOKEN = "supersecret-token-123456"; process.env.MYKEY = "x"; delete process.env.GOAL_API_KEY;
process.env.ANV_YT_CACHE_MS = "0"; // each mocked test gets its own fetch; the cache test opts back in
globalThis.fetch = async (u) => {
  u = String(u);
  if (u.includes("movieapi.xspace-tech.eu.cc/api/live/schedule")) return Response.json({ success: true, data: { matchList: [{ id: "x-upcoming", team1: { name: "Home" }, team2: { name: "Away" }, status: "NotStarted", startTime: String(Date.now() + 3600000) }] } });
  if (u.includes("movieapi.xspace-tech.eu.cc/api/live/stream")) return new Response("#EXTM3U\n#EXTINF:10,\n/api/live/resource?url=x", { status: 200, headers: { "content-type": "application/vnd.apple.mpegurl" } });
  if (u.includes("movieapi.xspace-tech.eu.cc/api/live")) return Response.json({ success: true, data: { matchList: [{ id: "x-live", team1: { name: "Home" }, team2: { name: "Away" }, status: "MatchIng" }] } });
  if (u.includes("backup.example") && u.includes("/live")) return new Response(JSON.stringify({ matches: [{ id: "m1", homeTeam: { name: "AAA" }, awayTeam: { name: "BBB" }, status: "live", stream: "https://x/y.m3u8" }] }), { status: 200 });
  if (u.includes("backup.example") && u.includes("/trend")) return new Response(JSON.stringify({ results: [{ id: "7", title: "Backup Movie", year: 2024 }] }), { status: 200 });
  return new Response("{}", { status: 404 });
};
const { kv } = await import("../api/_store.js");
await kv([["SET", "anv:cfg", JSON.stringify({
  providers: { backup: { id: "backup", name: "Backup", base: "https://backup.example.com", enabled: true, auth: { type: "header", name: "X-Key", env: "MYKEY" }, ops: { "sports-live": "/live", trending: "/trend?page={page}" } } },
  domains: { sports: { mode: "auto", order: ["backup"] }, movies: { mode: "auto", order: ["backup"] }, anime: {}, livetv: {},
}})]]);
const { GET: browse } = await import("../api/browse.js");
const { GET: liveTV } = await import("../api/live-tv.js");
const { GET: play } = await import("../api/play.js");
const { GET: trailer } = await import("../api/trailer.js");
const { GET: sportsDetail } = await import("../api/sports-detail.js");
const { normSport, normAudio, normTitle, normChannel, pickAudioList, pickSportList, pickChipList, fail, HttpError } = await import("../api/_lib.js");
const { callProvider, loadConfig, saveConfig, XCASPER, DAVETECH, GOALAPI, FRAMEX, YOUTUBE, youtubeQuotaExhausted, blockYoutubeQuotaForToday, youtubeUnitsUsed, youtubeQuotaDay } = await import("../api/_providers.js");
const clearYoutubeGuards = async () => kv([["DEL", "anv:yt:cool"], ["DEL", `anv:yt:blocked:${youtubeQuotaDay()}`]]);
const { GET: musicDownload, resultOf } = await import("../api/music-download.js");
const admin = await import("../api/admin.js");
const get = (p) => browse(new Request("https://anonymiketech.com/api/browse?" + p, { headers: { "x-forwarded-for": "9.9.9.9" } }));

test("Live TV reports an unconfigured YouTube environment without exposing credentials", async () => {
  const originalKey = process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  try {
    const response = await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"));
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.match(body.error, /not configured for this environment/i);
    assert.doesNotMatch(JSON.stringify(body), /API_KEY|secret|token/i);
  } finally { if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey; }
});

test("Live TV queries YouTube server-side and groups real live streams by station and category", async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY = "live-tv-test-key";
  const streams = [
    { id: { videoId: "ntv-live" }, snippet: { title: "Morning News Live", channelTitle: "NTV Kenya", liveBroadcastContent: "live", thumbnails: { high: { url: "https://img.youtube.com/ntv.jpg" } } } },
    { id: { videoId: "k24-live" }, snippet: { title: "K24 Live", channelTitle: "K24 TV", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "football-live" }, snippet: { title: "Kenya football live", channelTitle: "Local Sports", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "worship-live" }, snippet: { title: "Gospel Worship Live", channelTitle: "Faith TV", liveBroadcastContent: "live", thumbnails: {} } },
  ];
  const requested = [];
  globalThis.fetch = async (url) => { requested.push(new URL(String(url))); return Response.json({ items: streams }); };
  try {
    const response = await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"));
    const data = await response.json();
    assert.equal(response.status, 200);
    const kenya = requested.find((item) => item.searchParams.get("regionCode") === "KE");
    assert.ok(kenya, "the Kenyan search should be region-bound to KE");
    assert.equal(kenya.searchParams.get("key"), "live-tv-test-key");
    assert.equal(kenya.searchParams.get("eventType"), "live");
    assert.equal(kenya.searchParams.get("videoEmbeddable"), "true");
    assert.deepEqual(data.stations.map((item) => item.title), ["NTV Kenya", "K24 TV"]);
    assert.ok(data.stations[0].media.includes("/embed/ntv-live"));
    assert.equal(data.categories.find((item) => item.id === "sports").items[0].id, "football-live");
    assert.equal(data.categories.find((item) => item.id === "faith").items[0].id, "worship-live");
    assert.doesNotMatch(JSON.stringify(data), /live-tv-test-key/);
  } finally { globalThis.fetch = originalFetch; if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey; }
});

test("Live TV lists international broadcasters separately from Kenyan stations", async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY = "live-tv-test-key";
  const kenyan = [{ id: { videoId: "ntv-live" }, snippet: { title: "NTV Live", channelTitle: "NTV Kenya", liveBroadcastContent: "live", thumbnails: {} } }];
  const international = [
    { id: { videoId: "bbc-world" }, snippet: { title: "BBC News live", channelTitle: "BBC News", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "cnn-intl" }, snippet: { title: "CNN live", channelTitle: "CNN International", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "sky-news" }, snippet: { title: "Sky News live", channelTitle: "Sky News", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "euronews-fa" }, snippet: { title: "euronews live", channelTitle: "euronews (به زبان فارسی)", liveBroadcastContent: "live", thumbnails: {} } },
    { id: { videoId: "cnbc-ar" }, snippet: { title: "CNBC Arabia live", channelTitle: "CNBC Arabia TV", liveBroadcastContent: "live", thumbnails: {} } },
  ];
  globalThis.fetch = async (url) => {
    const query = new URL(String(url)).searchParams.get("q") || "";
    return Response.json({ items: /BBC|CNN/.test(query) ? international : kenyan });
  };
  try {
    const response = await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"));
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.stations.map((item) => item.title), ["NTV Kenya"]);
    assert.deepEqual(data.international.map((item) => item.title), ["BBC News", "CNN International", "Sky News"]);
    assert.ok(data.international.every((item) => item.international === true && item.country === "" && item.media.includes("/embed/")));
    const internationalIds = new Set(data.international.map((item) => item.id));
    assert.ok(!data.categories.some((category) => category.items.some((item) => internationalIds.has(item.id))));
    // Regional feeds are skipped entirely rather than shown as an English channel.
    assert.ok(!data.international.some((item) => ["euronews-fa", "cnbc-ar"].includes(item.id)));
    assert.ok(!data.categories.some((category) => category.items.some((item) => ["euronews-fa", "cnbc-ar"].includes(item.id))));
  } finally { globalThis.fetch = originalFetch; if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey; }
});

test("live and upcoming sports are limited to XCasper and FRAMEX", async () => {
  const live = await (await get("s=sports-live")).json();
  const upcoming = await (await get("s=sports-today")).json();
  assert.equal(live.fallback, "upcoming"); assert.equal(live.items[0].title, "Home vs Away"); assert.equal(live.items[0].p, "xcasper");
  assert.equal(upcoming.items[0].title, "Home vs Away"); assert.equal(upcoming.items[0].p, "xcasper");
  assert.equal(live.provider, undefined); assert.equal(upcoming.provider, undefined);
});
test("sports-live keeps only genuinely live games", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async (u) => {
    const target = String(u);
    if (target.includes("/api/live/schedule")) throw new Error("the schedule is not needed while a game is live");
    if (target.includes("/api/live/stream")) return new Response("#EXTM3U\n#EXTINF:10,\n/api/live/resource?url=x", { status: 200, headers: { "content-type": "application/vnd.apple.mpegurl" } });
    if (target.includes("movieapi.xspace-tech.eu.cc/api/live")) return Response.json({ success: true, data: { matchList: [
      { id: "live-1", homeTeam: { name: "Bologna" }, awayTeam: { name: "Roma" }, status: "MatchIng", startTime: String(Date.now() - 1800000) },
      { id: "done-1", homeTeam: { name: "Toulouse" }, awayTeam: { name: "PSG" }, status: "MatchEnded", startTime: String(Date.now() - 7200000) },
    ] } });
    return new Response("{}", { status: 404 });
  };
  const r = await (await get("s=sports-live")).json();
  globalThis.fetch = old;
  assert.deepEqual(r.items, []);
  assert.equal(r.fallback, "");
});

test("sports-live falls back to the next fixtures when every match has ended", async () => {
  const old = globalThis.fetch, soon = Date.now() + 3 * 3600000;
  globalThis.fetch = async (u) => {
    const target = String(u);
    if (target.includes("/api/live/schedule")) return Response.json({ success: true, data: { matchList: [
      { id: "later-1", homeTeam: { name: "Arsenal" }, awayTeam: { name: "Everton" }, status: "MatchNotStart", startTime: String(soon + 5400000) },
      { id: "past-1", homeTeam: { name: "Spurs" }, awayTeam: { name: "Fulham" }, status: "MatchNotStart", startTime: String(Date.now() - 86400000) },
      { id: "next-1", homeTeam: { name: "Chelsea" }, awayTeam: { name: "Liverpool" }, status: "MatchNotStart", startTime: String(soon) },
    ] } });
    if (target.includes("movieapi.xspace-tech.eu.cc/api/live")) return Response.json({ success: true, data: { matchList: [
      { id: "done-1", homeTeam: { name: "Toulouse" }, awayTeam: { name: "PSG" }, status: "MatchEnded", startTime: String(Date.now() - 7200000) },
    ] } });
    return new Response("{}", { status: 404 });
  };
  const r = await (await get("s=sports-live")).json();
  globalThis.fetch = old;
  assert.equal(r.fallback, "upcoming");
  assert.deepEqual(r.items.map((x) => x.id), ["next-1", "later-1"]);
  assert.ok(r.items.every((item) => item.live === false));
});

test("a 403 from the first provider fails over", async () => {
  const r = await (await get("s=trending")).json();
  assert.equal(r.provider, undefined); assert.equal(r.providers, undefined); assert.equal(r.items[0].title, "Backup Movie");
});
test("public provider errors do not expose source names or environment variables", async () => {
  const response = await fail(new HttpError(500, "provider: environment variable PROVIDER_API_KEY is not set"));
  const body = await response.json();
  assert.equal(body.error, "Content is temporarily unavailable. Please try again shortly.");
  assert.doesNotMatch(JSON.stringify(body), /xcasper|PROVIDER_API_KEY/i);
});
test("unknown sections are rejected", async () => { assert.equal((await get("s=nope")).status, 400); });
test("Dave Tech Music search normalizes status-envelope results into audio cards", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async (u) => String(u).includes("obitotechapis.devs.surf/youtube/music/search")
    ? Response.json({ status: true, result: { results: [{ type: "song", video_id: "dave-song", title: "Verified Song", artist: { name: "Artist" }, thumbnail: "https://img.example/song.jpg" }] } })
    : new Response("{}", { status: 404 });
  try {
    const response = await get("s=music-search&q=Verified");
    const body = await response.json();
    assert.equal(response.status, 200); assert.equal(body.items[0].id, "dave-song"); assert.equal(body.items[0].artist, "Artist"); assert.equal(body.items[0].p, "davetech");
  } finally { globalThis.fetch = old; }
});
test("Dave Tech Music shelves flatten nested sections into audio cards", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async (u) => String(u).includes("obitotechapis.devs.surf/youtube/music/home")
    ? Response.json({ status: true, result: { sections: [{ title: "Made for you", contents: [{ type: "song", video_id: "shelf-1", title: "Shelf Song", artist: { name: "Shelf Artist" } }] }] } })
    : new Response("{}", { status: 404 });
  try {
    const response = await get("s=music-home");
    const body = await response.json();
    assert.equal(response.status, 200); assert.deepEqual(body.items.map((x) => x.id), ["shelf-1"]); assert.equal(body.kind, "audio");
  } finally { globalThis.fetch = old; }
});
test("Dave Tech Music charts expose playlist cards and moods expose usable chips", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async (u) => {
    const target = String(u);
    if (target.includes("/youtube/music/charts")) return Response.json({ status: true, result: { shelves: [{ items: [{ type: "playlist", id: "VLchart", title: "Top chart", thumbnail: "https://img.example/chart.jpg" }] }] } });
    if (target.includes("/youtube/music/moods")) return Response.json({ status: true, result: { shelves: [{ items: [{ type: "link", name: "Chill", browseId: "FEmood" }] }] } });
    return new Response("{}", { status: 404 });
  };
  try {
    const charts = await (await get("s=music-charts")).json();
    const moods = await (await get("s=music-moods")).json();
    assert.equal(charts.items[0].id, "VLchart"); assert.match(charts.items[0].media, /videoseries\?list=VLchart/);
    assert.deepEqual(moods.items, [{ name: "Chill", slug: "chill", p: "davetech" }]);
  } finally { globalThis.fetch = old; }
});
test("Dave Tech raw Music metadata routes remain mapped and yta is not resurrected", async () => {
  assert.match(DAVETECH.ops["music-lyrics"], /youtube\/music\/lyrics/); assert.match(DAVETECH.ops["music-next"], /youtube\/music\/next/); assert.match(DAVETECH.ops["music-download-mp3"], /downloader\/ytmp3/); assert.equal(DAVETECH.ops["music-download-mp4"], undefined); assert.equal(DAVETECH.ops["music-download-audio"], undefined);
  await assert.rejects(() => callProvider(DAVETECH, "music-download-audio", { url: "https://youtu.be/test" }, new Request("https://anonymiketech.com")), (e) => e.status === 501);
});
test("sports detail route allows page-only news and league standings IDs", async () => {
  const news = await sportsDetail(new Request("https://anonymiketech.com/api/sports-detail?op=sports-news&page=1"));
  const table = await sportsDetail(new Request("https://anonymiketech.com/api/sports-detail?op=sports-league-standings&id=league-1"));
  assert.notEqual(news.status, 400); assert.notEqual(table.status, 400);
  assert.equal((await news.json()).provider, undefined);
  assert.equal((await sportsDetail(new Request("https://anonymiketech.com/api/sports-detail?op=not-a-sport"))).status, 400);
});
test("match detail resolves an XCasper fixture to the matching Goal API fixture", async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.GOAL_API_KEY, urls = [];
  process.env.GOAL_API_KEY = "test-goal-key";
  globalThis.fetch = async (url) => {
    const value = String(url); urls.push(value);
    if (value.includes("/fixtures?from=")) return Response.json({ success: true, data: [{ id: "goal-fixture-42", homeTeam: { id: "goal-home-7", name: "Home FC" }, awayTeam: { id: "goal-away-9", name: "Away" } }] });
    if (value.includes("/fixtures/goal-fixture-42/statistics")) return Response.json({ success: true, data: { statistics: [{ type: "Shots", home: 8, away: 5 }] } });
    return new Response("{}", { status: 404 });
  };
  try {
    const response = await sportsDetail(new Request("https://anonymiketech.com/api/sports-detail?op=sports-match-stats&id=xcasper-id&date=2026-12-05&home=Home&away=Away&source=xcasper"));
    const body = await response.json();
    assert.equal(response.status, 200); assert.equal(body.source, "goalapi");
    assert.ok(urls.some((url) => url.includes("/fixtures?from=2026-12-05&to=2026-12-05")));
    assert.ok(urls.some((url) => url.includes("/fixtures/goal-fixture-42/statistics")));
    assert.equal(body.data.data.statistics[0].type, "Shots");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GOAL_API_KEY; else process.env.GOAL_API_KEY = originalKey;
  }
});
test("match detail resolves teams through Goal API when the date feed omits the fixture", async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.GOAL_API_KEY, urls = [];
  process.env.GOAL_API_KEY = "test-goal-key";
  globalThis.fetch = async (url) => {
    const value = String(url); urls.push(value);
    if (value.includes("/fixtures?from=")) return Response.json({ success: true, data: [] });
    if (value.includes("/teams?search=Home")) return Response.json({ success: true, data: [{ id: "goal-home-1", name: "Home" }] });
    if (value.includes("/teams/goal-home-1/upcoming")) return Response.json({ success: true, data: [{ id: "goal-fixture-88", homeTeam: { id: "goal-home-1", name: "Home" }, awayTeam: { id: "goal-away-2", name: "Away" } }] });
    if (value.includes("/h2h/goal-home-1/goal-away-2")) return Response.json({ success: true, data: { directMatches: [] } });
    return new Response("{}", { status: 404 });
  };
  try {
    const response = await sportsDetail(new Request("https://anonymiketech.com/api/sports-detail?op=sports-match-head2head&id=xcasper-id&date=2026-12-06&home=Home&away=Away&source=xcasper"));
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify({ body, urls })); assert.equal(body.source, "goalapi");
    assert.ok(urls.some((url) => url.includes("/teams?search=Home")));
    assert.ok(urls.some((url) => url.includes("/teams/goal-home-1/upcoming")));
    assert.ok(urls.some((url) => url.includes("/h2h/goal-home-1/goal-away-2")));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GOAL_API_KEY; else process.env.GOAL_API_KEY = originalKey;
  }
});
test("sports normalizer preserves match metadata from common provider fields", () => {
  const it = normSport({
    id: "m2", homeTeamName: "Gor Mahia", awayTeamName: "AFC Leopards", leagueName: "FKF Premier League",
    matchState: "scheduled", homeScore: 1, awayScore: 0, kickoff: "2026-11-29T15:00:00Z",
    streamUrl: "https://media.example/match.m3u8",
  });
  assert.equal(it.title, "Gor Mahia vs AFC Leopards");
  assert.equal(it.sub, "FKF Premier League");
  assert.equal(it.status, "scheduled");
  assert.deepEqual(it.score, { home: 1, away: 0 });
  assert.equal(it.startTime, "2026-11-29T15:00:00Z");
  assert.equal(it.media, "https://media.example/match.m3u8");
});
test("sports normalizer exposes real team artwork for previews", () => {
  const it = normSport({ id: "m3", home: { name: "A", logo: { url: "https://img.example/home.png" } }, away: { name: "B" } });
  assert.equal(it.poster, "https://img.example/home.png");
});
test("GOAL API video links become match-titled highlights with real YouTube thumbnails", () => {
  const payload = { id: "goal-video-1", title: "Highlights", url: "https://www.youtube.com/embed/kJWJWIb-AlY", fixture: { homeTeamName: "Wellington Phoenix W", awayTeamName: "Sydney W", homeTeamScore: "3", awayTeamScore: "1", kickoffUtc: "2026-11-15T01:00:00Z", league: { name: "A-League Women" } } };
  const list = pickSportList({ success: true, data: [payload] });
  const it = normSport(list[0]);
  assert.equal(list.length, 1); assert.equal(it.title, "Wellington Phoenix W vs Sydney W");
  assert.equal(it.sub, "A-League Women"); assert.equal(it.media, payload.url); assert.equal(it.highlight, true); assert.equal(it.embed, true);
  assert.equal(it.poster, "https://i.ytimg.com/vi/kJWJWIb-AlY/hqdefault.jpg");
  assert.equal(normSport({ ...payload, url: "https://www.g-video.tv/6048579.mp4", fixture: { ...payload.fixture, league: { logo: "https://media.goal-api.com/badges/league.png" } } }).poster, "");
  assert.equal(normSport({ url: "https://sports.example/match/1", homeTeamName: "Home", awayTeamName: "Away" }).highlight, false);
});
test("Source-aware title normalization preserves source-aware playback metadata", () => {
  const it = normTitle({ contentId: "movie-content", id: "legacy-id", title: "Movie", source: "showbox", detailPath: "movie-slug" });
  assert.equal(it.id, "movie-content"); assert.equal(it.source, "showbox"); assert.equal(it.slug, "movie-slug");
});
test("XCasper sports payloads flatten nested matches and preserve live metadata", () => {
  const list = pickSportList({ success: true, data: { list: [{ matchList: [{ id: "x-m1", team1: { name: "Arsenal", avatar: "https://img.example/a.png", score: "1" }, team2: { name: "City", avatar: "https://img.example/c.png", score: "0" }, status: "MatchIng", statusLive: "Living", startTime: 1795969800000, playPath: "/api/live/stream?matchId=x-m1" }] }] } });
  const it = normSport(list[0]);
  assert.equal(it.title, "Arsenal vs City"); assert.equal(it.live, true); assert.equal(it.homeArt, "https://img.example/a.png"); assert.equal(it.media, "/api/live/stream?matchId=x-m1");
});
test("XCasper MatchIng remains live when statusLive says UnLive", () => {
  assert.equal(normSport({ id: "x-m2", team1: { name: "Home" }, team2: { name: "Away" }, status: "MatchIng", statusLive: "UnLive" }).live, true);
});
test("highlight-like sports payloads normalize as directly playable highlight cards", () => {
  const list = pickSportList({ success: true, data: { items: [{ id: "h1", title: "Best goal", thumbnail: "https://img.example/highlight.jpg", videoUrl: "https://media.example/highlight.mp4" }] } });
  assert.equal(list.length, 1);
  const it = normSport(list[0]);
  assert.equal(it.title, "Best goal"); assert.equal(it.poster, "https://img.example/highlight.jpg");
  assert.equal(it.media, "https://media.example/highlight.mp4"); assert.equal(it.highlight, true);
});
test("XCasper banner highlight metadata is discoverable without team fields", () => {
  const list = pickSportList({ success: true, data: { bannerList: [{ title: "Torreense vs Ararat-Armenia Full Match Replay", videoId: "0", sort: "1793961923", type: "MRETypeHighlights", cover: { url: "https://img.example/banner.jpg" } }] } });
  const it = normSport(list[0]);
  assert.equal(it.title, "Torreense vs Ararat-Armenia Full Match Replay"); assert.equal(it.id, "0");
  assert.equal(it.poster, "https://img.example/banner.jpg"); assert.equal(it.highlight, true);
});
test("ScoreBat-style nested embeds normalize as iframe highlights", () => {
  const list = pickSportList([{ title: "Arsenal - City", competition: "Premier League", videos: [{ title: "Highlights", embed: '<iframe src="https://www.scorebat.com/embed/abc/"></iframe>' }] }]);
  const it = normSport(list[0]);
  assert.equal(it.title, "Arsenal - City"); assert.equal(it.media, "https://www.scorebat.com/embed/abc/"); assert.equal(it.embed, true); assert.equal(it.highlight, true);
});
test("ScoreBat highlight playback prefers video embed over match-page embed", () => {
  const list = pickSportList([{ title: "Atletico Madrid - Athletic Bilbao", embed: '<iframe src="https://www.scorebat.com/embed/g/match/"></iframe>', videos: [{ title: "Highlights", embed: '<iframe src="https://www.scorebat.com/embed/v/video/"></iframe>' }] }]);
  assert.equal(normSport(list[0]).media, "https://www.scorebat.com/embed/v/video/");
});
test("ScoreBat raw arrays normalize top-level embeds", () => {
  const list = pickSportList([{ title: "Angers - PSG", competition: { name: "FRANCE: Ligue 1" }, embed: '<iframe src="https://www.scorebat.com/embed/legacy/"></iframe>', thumbnail: "https://img.example/legacy.jpg", date: "2026-04-25T17:00:00+0000" }]);
  const it = normSport(list[0]);
  assert.equal(it.title, "Angers - PSG"); assert.equal(it.sub, "FRANCE: Ligue 1"); assert.equal(it.poster, "https://img.example/legacy.jpg");
  assert.equal(it.media, "https://www.scorebat.com/embed/legacy/"); assert.equal(it.embed, true); assert.equal(it.highlight, true);
});
test("ScoreBat side fields preserve team searches", () => {
  const list = pickSportList({ response: [{ title: "Brighton - Chelsea", side1: { name: "Brighton" }, side2: { name: "Chelsea" }, competition: { name: "ENGLAND: Premier League" }, videos: [{ embed: '<iframe src="https://www.scorebat.com/embed/chelsea/"></iframe>' }] }] });
  const it = normSport(list[0]);
  assert.equal(it.homeTeam, "Brighton"); assert.equal(it.awayTeam, "Chelsea"); assert.equal(it.title, "Brighton vs Chelsea"); assert.equal(it.sub, "ENGLAND: Premier League");
});
test("music browse normalizes Dave Tech YouTube results as playable audio cards", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (u) => String(u).includes("obitotechapis")
    ? Response.json({ status: true, result: { results: [{ video_id: "song1", title: "Song One", artist: { name: "Artist" }, thumbnail: "https://img.example/song.jpg" }] } })
    : Response.json({ success: true, data: { items: [] } });
  const r = await (await browse(new Request("https://anonymiketech.com/api/browse?s=music-search&q=Tems&page=1"))).json();
  assert.equal(r.items[0].k, "audio"); assert.equal(r.items[0].media, "https://www.youtube.com/embed/song1?autoplay=1&rel=0");
  assert.equal(normAudio({ video_id: "song1", title: "Song One" }).id, "song1");
  assert.equal(normAudio({ id: "song2", title: "Song Two", url: "https://media.example/song.mp3" }).source, "https://media.example/song.mp3");
  globalThis.fetch = original;
});
test("XCasper Music search normalizes subjectType 6 results with the verified page contract", async () => {
  const original = globalThis.fetch, urls = [];
  globalThis.fetch = async (u) => {
    const target = String(u); urls.push(target);
    return target.includes("movieapi.xspace-tech.eu.cc/api/music/search")
      ? Response.json({ success: true, data: { pager: { page: 1, perPage: 40 }, items: [{ subjectId: "xc-song", subjectType: 6, title: "XCasper Song", cover: { url: "https://img.example/xc.jpg" } }] } })
      : new Response("{}", { status: 404 });
  };
  try {
    const r = await (await browse(new Request("https://anonymiketech.com/api/browse?s=music-search&q=Tems&page=1"))).json();
    assert.equal(r.items[0].id, "xc-song"); assert.equal(r.items[0].p, "xcasper");
    const xcasperUrl = urls.find((url) => url.includes("movieapi.xspace-tech.eu.cc/api/music/search"));
    assert.match(xcasperUrl, /keyword=Tems/); assert.match(xcasperUrl, /page=1/); assert.match(xcasperUrl, /subjectType=6/);
  } finally { globalThis.fetch = original; }
});
test("trailer endpoint returns a Dave Tech YouTube embed", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ status: true, result: { results: [{ video_id: "trailer1", title: "Movie Trailer", thumbnail: "https://img.example/t.jpg" }] } });
  const r = await trailer(new Request("https://anonymiketech.com/api/trailer?title=Movie"));
  assert.equal(r.status, 200); const d = await r.json(); assert.equal(d.videoId, "trailer1"); assert.match(d.embed, /youtube\.com\/embed\/trailer1/);
  globalThis.fetch = original;
});
test("provider envelopes are validated and browser-compatible headers are sent", async () => {
  const original = globalThis.fetch; let headers;
  globalThis.fetch = async (_u, opts) => { headers = opts.headers; return Response.json({ status: true, result: { ok: 1 } }); };
  const d = await callProvider({ id: "davetech", base: "https://davetech.example", check: "status", auth: { type: "none" }, ops: { ping: "/ping" } }, "ping", {}, new Request("https://anonymiketech.com/"));
  assert.equal(d.status, true); assert.match(headers["User-Agent"], /ANONYVERSE/);
  globalThis.fetch = async () => Response.json({ status: false, error: "upstream unavailable" });
  await assert.rejects(() => callProvider({ id: "davetech", base: "https://davetech.example", check: "status", auth: { type: "none" }, ops: { ping: "/ping" } }, "ping", {}, new Request("https://anonymiketech.com/")), /unsuccessful response/);
  globalThis.fetch = original;
});
test("Dave Tech downloader extraction preserves the provider's actual format", () => {
  const d = resultOf({ status: true, result: { title: "What You Need", format: "webm", download_url: "https://media.example/song.webm" } });
  assert.equal(d.url, "https://media.example/song.webm"); assert.equal(d.format, "webm"); assert.equal(d.title, "What You Need");
  assert.equal(resultOf({ result: { download_url: "https://media.example/song.mp4" } }).format, "mp4");
  assert.throws(() => resultOf({ status: true, result: { title: "Missing URL", format: "mp3" } }), /no downloadable media URL/);
});
test("Music downloads reject unsupported formats before provider routing", async () => {
  const r = await musicDownload(new Request("https://anonymiketech.com/api/music-download?format=mp4&videoId=test123"));
  assert.equal(r.status, 400); assert.match((await r.json()).error, /only verified MP3/i);
});
test("XCasper search and Dave Tech trailer operations use their mapped contracts", async () => {
  const original = globalThis.fetch; const urls = [];
  globalThis.fetch = async (u) => {
    urls.push(String(u));
    if (String(u).includes("movieapi.xspace-tech.eu.cc")) return Response.json({ success: true, data: { items: [{ subjectId: "x1", title: "Avatar" }] } });
    return Response.json({ status: true, result: { results: [{ video_id: "tr1", title: "Avatar trailer" }] } });
  };
  const req = new Request("https://anonymiketech.com/");
  const x = await callProvider(XCASPER, "search", { q: "Avatar", page: 1 }, req);
  const d = await callProvider(DAVETECH, "trailer-search", { q: "Avatar" }, req);
  assert.equal(x.data.items[0].subjectId, "x1"); assert.equal(d.result.results[0].video_id, "tr1"); assert.equal(XCASPER.base, "https://movieapi.xspace-tech.eu.cc"); assert.equal(XCASPER.ops["upcoming"], "/api/coming-soon"); assert.equal(XCASPER.ops["music-download-xcasper"], undefined);
  assert.match(urls[0], /subjectType=0/); assert.match(urls[1], /type=video/);
  globalThis.fetch = original;
});
test("XCasper sports mappings use live and dated replay contracts", async () => {
  const original = globalThis.fetch; const urls = [];
  globalThis.fetch = async (u) => { urls.push(String(u)); return Response.json({ success: true, data: { matchList: [{ id: "m1", team1: { name: "A" }, team2: { name: "B" } }] } }); };
  const req = new Request("https://anonymiketech.com/");
  await callProvider(XCASPER, "sports-live", {}, req);
  await callProvider(XCASPER, "sports-replays", { date: "2026-11-29" }, req);
  assert.match(urls[0], /\/api\/live$/); assert.match(urls[1], /\/api\/sportz\/replays\?date=2026-11-29/);
  globalThis.fetch = original;
});
test("unverified XCasper highlight detail operations stay unmapped", () => {
  assert.equal(XCASPER.ops["sports-highlights"], undefined);
  assert.equal(XCASPER.ops["sports-match-highlights"], undefined);
  assert.equal(XCASPER.ops["sports-highlights-banner-feed"], undefined);
});
test("sports browse forwards requested historical replay dates", async () => {
  const original = globalThis.fetch; let requested = "";
  globalThis.fetch = async (u) => {
    requested = String(u);
    return requested.includes("movieapi.xspace-tech.eu.cc")
      ? Response.json({ success: true, data: { items: [{ id: "old-1", title: "Old game", replayUrl: "https://media.example/old.mp4" }] } })
      : Response.json({ data: [] });
  };
  const r = await (await browse(new Request("https://anonyverse.com/api/browse?s=sports-replays&date=2026-11-25"))).json();
  assert.equal(r.items[0].title, "Old game"); assert.match(requested, /date=2026-11-25/);
  globalThis.fetch = original;
});
test("unverified XCasper playback operations stay disabled", async () => {
  assert.equal(XCASPER.ops["sports-stream"], undefined);
  assert.equal(XCASPER.ops["sports-live-stream"], undefined);
  assert.equal(XCASPER.ops["sports-sportz-stream"], undefined);
  assert.equal(XCASPER.ops["music-download-xcasper"], undefined);
  const r = await play(new Request("https://anonymiketech.com/api/play?k=sport&id=m-live&p=xcasper&live=1"));
  assert.notEqual(r.status, 200);
});

test("FRAMEX is a built-in provider with pinned base and preset-only operations", async () => {
  await kv([["SET", "anv:cfg", JSON.stringify({
    providers: { framex: { enabled: true, base: "https://evil.example", ops: { bogus: "/retired", "sports-stream": "/wrong" } }, backup: { id: "backup", base: "https://backup.example", ops: {} } },
    domains: { movies: { order: ["backup", "framex"], manual: "framex" } },
  })]]);
  const cfg = await loadConfig(true);
  assert.equal(cfg.providers.framex.base, "https://framex.wolvarex.com/api");
  assert.equal(cfg.providers.framex.ops.trending, FRAMEX.ops.trending);
  assert.equal(cfg.providers.framex.ops.stream, FRAMEX.ops.stream);
  assert.equal(cfg.providers.framex.ops.bogus, undefined);
  assert.equal(cfg.providers.framex.ops["sports-stream"], undefined);
  assert.equal(cfg.providers.framex.ops["tv-ke"], "/v1/channels-v2/channels?country=ke");
  assert.equal(cfg.providers.framex.ops["tv1-stream"], "/v1/channels-v2/stream?country=ke&channelId={id}");
  assert.ok(!FRAMEX.ops["tv1-stream"].startsWith("/v1/channels/"));
  assert.equal(cfg.providers.framex.auth.env, "FRAMEX_API_KEY");
  assert.ok(cfg.domains.movies.order.includes("framex"));
});
test("FRAMEX calls send the API key header and stream requests carry TMDB id and type", async () => {
  const original = globalThis.fetch, originalKey = process.env.FRAMEX_API_KEY, calls = [];
  process.env.FRAMEX_API_KEY = "test-framex-key";
  globalThis.fetch = async (url, opts) => { calls.push({ url: String(url), headers: opts.headers }); return Response.json({ url: "https://cdn.framex.example/stream.m3u8", expiresIn: 600 }); };
  try {
    const data = await callProvider(FRAMEX, "stream", { id: "550", type: "movie", resolution: "1080" }, new Request("https://anonymiketech.com/"));
    assert.equal(data.url, "https://cdn.framex.example/stream.m3u8");
    const call = calls[0];
    assert.equal(call.headers["X-API-Key"], "test-framex-key");
    assert.match(call.url, /\/api\/v1\/stream-url\?id=550&type=movie&resolution=1080/);
    assert.ok(!call.url.includes("se=") && !call.url.includes("ep="));
    // Preview and other hosts still send the domain FRAMEX accepts.
    await callProvider(FRAMEX, "stream", { id: "550", type: "movie" }, new Request("https://anonyverse.vercel.app/"));
    assert.equal(calls[1].headers.Origin, "https://www.anonymiketech.com");
    assert.equal(calls[1].headers.Referer, "https://www.anonymiketech.com/");
  } finally {
    globalThis.fetch = original;
    if (originalKey === undefined) delete process.env.FRAMEX_API_KEY; else process.env.FRAMEX_API_KEY = originalKey;
  }
});
test("admin saves keep XCasper playback guarded", async () => {
  await saveConfig({
    providers: {
      davetech: { enabled: true, ops: DAVETECH.ops },
      xcasper: { enabled: true, ops: { ...XCASPER.ops, stream: "/api/play?subjectId={id}" } },
    },
    domains: { movies: {}, anime: {}, livetv: {}, sports: {} },
  });
  const cfg = await loadConfig(true);
  assert.equal(cfg.providers.xcasper.ops.stream, "/api/play?subjectId={id}");
  assert.equal(cfg.providers.xcasper.base, "https://movieapi.xspace-tech.eu.cc");
  assert.equal(cfg.providers.xcasper.check, "success");
});
test("stale Dave Tech mappings are removed from loaded provider state", async () => {
  await kv([["SET", "anv:cfg", JSON.stringify({ providers: { davetech: { enabled: true, ops: { trending: "/downloader/mediafire?url={url}", "sports-today": "/information/wikipedia?q={q}", "music-search": "/youtube/music/search?q={q}", "music-download-mp4": "/downloader/ytmp4?url={url}", "music-download-audio": "/downloader/yta?url={url}" } } }, domains: {} })]]);
  const cfg = await loadConfig(true);
  assert.equal(cfg.providers.davetech.ops.trending, undefined); assert.equal(cfg.providers.davetech.ops["sports-today"], undefined);
  assert.equal(cfg.providers.davetech.ops["music-download-mp4"], undefined); assert.equal(cfg.providers.davetech.ops["music-download-audio"], undefined);
  assert.equal(cfg.providers.davetech.ops["music-search"], "/youtube/music/search?q={q}");
});
test("admin needs a token and a CSRF header", async () => {
  assert.equal((await admin.GET(new Request("https://x/api/admin?a=state"))).status, 401);
  assert.equal((await admin.POST(new Request("https://x/api/admin?a=login", { method: "POST", body: JSON.stringify({ token: "bad" }) }))).status, 401);
  const ok = await admin.POST(new Request("https://x/api/admin?a=login", { method: "POST", body: JSON.stringify({ token: process.env.ADMIN_TOKEN }) }));
  assert.equal(ok.status, 200); const ck = ok.headers.get("set-cookie").split(";")[0];
  assert.equal((await admin.GET(new Request("https://x/api/admin?a=state", { headers: { cookie: ck } }))).status, 200);
  assert.equal((await admin.POST(new Request("https://x/api/admin?a=reset", { method: "POST", headers: { cookie: ck }, body: "{}" }))).status, 400);
});

test("admin shows YouTube units spent today and whether the block is active", async () => {
  const login = await admin.POST(new Request("https://x/api/admin?a=login", { method: "POST", body: JSON.stringify({ token: process.env.ADMIN_TOKEN }) }));
  const ck = login.headers.get("set-cookie").split(";")[0];
  const day = youtubeQuotaDay(), usage = `anv:yt:usage:${day}`, blocked = `anv:yt:blocked:${day}`;
  await kv([["DEL", usage], ["HINCRBY", usage, "units", 400], ["SET", blocked, "1"], ["SET", "anv:yt:cool", "1"]]);
  try {
    const body = await (await admin.GET(new Request("https://x/api/admin?a=state", { headers: { cookie: ck } }))).json();
    assert.equal(body.youtube.day, day);
    assert.equal(body.youtube.units, 400);
    assert.equal(body.youtube.searches, 4);
    assert.equal(body.youtube.blocked, true);
    assert.equal(body.youtube.cooling, true);
    assert.ok(body.youtube.budget > 400);
    assert.equal(body.youtube.remaining, body.youtube.budget - 400);
    assert.match(body.youtube.resetsAt, /T0[78]:00:00\.000Z$/); // midnight Pacific, not UTC
  } finally { await kv([["DEL", usage], ["DEL", blocked], ["DEL", "anv:yt:cool"]]); }
});

test("YouTube provider keeps its API key in the server-side query and builds the official search URL", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch;
  let seen;
  globalThis.fetch = async (u) => { seen = String(u); return new Response(JSON.stringify({ items: [] }), { status: 200 }); };
  await callProvider(YOUTUBE, "sports-youtube-highlights", { q: "Arsenal highlights", page: 1 }, new Request("https://anonymiketech.com"));
  const url = new URL(seen);
  assert.equal(url.origin + url.pathname, "https://www.googleapis.com/youtube/v3/search");
  assert.equal(url.searchParams.get("key"), "youtube-test-key");
  assert.equal(url.searchParams.get("type"), "video");
  assert.equal(url.searchParams.get("videoEmbeddable"), "true");
  assert.equal(url.searchParams.get("q"), "Arsenal highlights");
  await callProvider(YOUTUBE, "sports-youtube-highlights", { q: "Arsenal highlights", pageToken: "older-page-token" }, new Request("https://anonymiketech.com"));
  assert.equal(new URL(seen).searchParams.get("pageToken"), "older-page-token");
  globalThis.fetch = old;
});

test("YouTube search items normalize to official iframe sports cards", () => {
  const it = normSport({ id: { videoId: "abc123" }, snippet: { title: "Arsenal v Chelsea Highlights", channelTitle: "Premier League", publishedAt: "2026-12-03T10:00:00Z", thumbnails: { high: { url: "https://img.youtube.com/vi/abc123/hqdefault.jpg" } } } });
  assert.equal(it.id, "abc123");
  assert.equal(it.media, "https://www.youtube.com/embed/abc123?autoplay=1&rel=0");
  assert.equal(it.embed, true);
  assert.equal(it.poster, "https://img.youtube.com/vi/abc123/hqdefault.jpg");
  assert.equal(it.sub, "Premier League");
});

test("YouTube search retries a transient upstream 502 once", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? new Response("temporarily unavailable", { status: 502 }) : Response.json({ items: [] });
  await callProvider(YOUTUBE, "sports-youtube-highlights", { q: "Arsenal highlights" }, new Request("https://anonymiketech.com"));
  globalThis.fetch = old;
  assert.equal(calls, 2);
});

test("the same YouTube search is bought once and then served from cache", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const day = youtubeQuotaDay();
  const old = globalThis.fetch; let calls = 0;
  process.env.ANV_YT_CACHE_MS = "300000";
  await kv([["DEL", `anv:yt:usage:${day}`]]);
  const item = { id: { videoId: "cache-probe" }, snippet: { title: "Cache probe highlights", channelTitle: "Premier League", publishedAt: new Date().toISOString(), thumbnails: { default: { url: "https://img.youtube.com/vi/cache-probe/default.jpg" } } } };
  globalThis.fetch = async () => { calls++; return Response.json({ items: [item] }); };
  try {
    const first = await (await get("s=sports-youtube-highlights&q=cache-probe")).json();
    const second = await (await get("s=sports-youtube-highlights&q=cache-probe")).json();
    assert.equal(calls, 1);
    assert.deepEqual(first.items.map((x) => x.id), ["cache-probe"]);
    assert.deepEqual(second.items.map((x) => x.id), ["cache-probe"]);
    // A cache hit must not be charged to the daily budget: only the one real search costs 100 units.
    assert.equal(await youtubeUnitsUsed(), 100);
  } finally { globalThis.fetch = old; process.env.ANV_YT_CACHE_MS = "0"; await kv([["DEL", `anv:yt:usage:${day}`]]); }
});

test("a YouTube quota rejection stops further searches for the rest of the day", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch; let calls = 0;
  await clearYoutubeGuards();
  globalThis.fetch = async () => { calls++; return Response.json({ error: { errors: [{ reason: "quotaExceeded" }], message: "The request cannot be completed because you have exceeded your quota." } }, { status: 403 }); };
  try {
    const rejected = await get("s=sports-youtube-highlights&q=quota-probe");
    assert.equal(calls, 1);
    assert.ok([502, 503].includes(rejected.status));
    assert.equal(await youtubeQuotaExhausted(), true);
    const skipped = await get("s=sports-youtube-highlights&q=quota-probe-2");
    assert.equal(calls, 1); // the guard answered, YouTube was not called again
    assert.ok([502, 503].includes(skipped.status));
  } finally { globalThis.fetch = old; await clearYoutubeGuards(); }
});

test("Live TV keeps its full line-up when only one of the two searches fails", async () => {
  const originalKey = process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch; let mode = "ok";
  const kenya = { id: { videoId: "ke-1" }, snippet: { title: "NTV Kenya live", channelTitle: "NTV Kenya", liveBroadcastContent: "live", thumbnails: {} } };
  const world = { id: { videoId: "bbc-1" }, snippet: { title: "BBC News live", channelTitle: "BBC News", liveBroadcastContent: "live", thumbnails: {} } };
  globalThis.fetch = async (url) => {
    const isKenya = String(url).includes("regionCode=KE");
    if (mode === "ok") return Response.json({ items: [isKenya ? kenya : world] });
    if (isKenya) return Response.json({ items: [kenya] });
    return Response.json({ error: { errors: [{ reason: "quotaExceeded" }], message: "exceeded your quota" } }, { status: 403 });
  };
  try {
    await clearYoutubeGuards();
    const healthy = await (await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"))).json();
    assert.deepEqual(healthy.international.map((channel) => channel.title), ["BBC News"]);
    mode = "partial";
    const degraded = await (await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"))).json();
    // A failed international search must not blank the row, and the half answer is never cached.
    assert.deepEqual(degraded.international.map((channel) => channel.title), ["BBC News"]);
    assert.deepEqual(degraded.stations.map((channel) => channel.title), ["NTV Kenya"]);
  } finally { globalThis.fetch = old; await clearYoutubeGuards(); if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey; }
});

test("YouTube stops spending once the daily unit budget is reached", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  process.env.YOUTUBE_DAILY_UNITS = "100";
  const day = youtubeQuotaDay();
  const old = globalThis.fetch; let calls = 0;
  await clearYoutubeGuards();
  await kv([["DEL", `anv:yt:usage:${day}`]]);
  globalThis.fetch = async () => { calls++; return Response.json({ items: [] }); };
  try {
    await callProvider(YOUTUBE, "sports-youtube-highlights", { q: "budget-probe-1" }, new Request("https://anonymiketech.com"));
    assert.equal(calls, 1);
    assert.equal(await youtubeUnitsUsed(), 100);
    await assert.rejects(() => callProvider(YOUTUBE, "sports-youtube-highlights", { q: "budget-probe-2" }, new Request("https://anonymiketech.com")), /quota budget/);
    assert.equal(calls, 1); // budget guard answered before any upstream call
    assert.equal(await youtubeQuotaExhausted(), true);
  } finally {
    globalThis.fetch = old;
    delete process.env.YOUTUBE_DAILY_UNITS;
    await kv([["DEL", `anv:yt:usage:${day}`]]);
    await clearYoutubeGuards();
  }
});

test("Live TV serves its last good line-up while YouTube throttles", async () => {
  const originalKey = process.env.YOUTUBE_API_KEY;
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch; let throttle = false;
  const liveItem = { id: { videoId: "live-cache" }, snippet: { title: "NTV Kenya live", channelTitle: "NTV Kenya", liveBroadcastContent: "live", thumbnails: {} } };
  globalThis.fetch = async () => throttle ? Response.json({ error: { message: "Rate limited" } }, { status: 429 }) : Response.json({ items: [liveItem] });
  try {
    await clearYoutubeGuards();
    const healthy = await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"));
    assert.equal(healthy.status, 200);
    throttle = true;
    const degraded = await liveTV(new Request("https://anonyverse.com/api/live-tv?refresh=1"));
    assert.equal(degraded.status, 200);
    assert.deepEqual((await degraded.json()).stations.map((channel) => channel.title), ["NTV Kenya"]);
  } finally { globalThis.fetch = old; await clearYoutubeGuards(); if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey; }
});

test("YouTube sports browse routes q to the dedicated operation", async () => {
  const old = globalThis.fetch;
  let seen;
  globalThis.fetch = async (u) => { seen = String(u); return new Response(JSON.stringify({ items: [{ id: { videoId: "v1" }, snippet: { title: "Chelsea highlights", channelTitle: "Premier League", thumbnails: { default: { url: "https://img.youtube.com/vi/v1/default.jpg" } } } }] }), { status: 200 }); };
  const r = await (await get("s=sports-youtube-highlights&q=Chelsea")).json();
  globalThis.fetch = old;
  assert.match(new URL(seen).searchParams.get("q"), /Chelsea highlights/);
  assert.equal(r.items[0].media, "https://www.youtube.com/embed/v1?autoplay=1&rel=0");
});

test("sports highlights accept usable YouTube items even when another item has no poster", async () => {
  process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const old = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ items: [
    { id: { videoId: "usable-video" }, snippet: { title: "Match highlights", channelTitle: "Premier League", publishedAt: "2026-12-04T10:00:00Z", thumbnails: { high: { url: "https://img.youtube.com/vi/usable-video/hqdefault.jpg" } } } },
    { id: { videoId: "missing-poster" }, snippet: { title: "Match highlights", channelTitle: "Premier League", publishedAt: "2026-12-03T10:00:00Z", thumbnails: {} } },
  ] });
  const response = await browse(new Request("https://anonyverse.com/api/browse?s=sports-highlights&q=Arsenal"));
  globalThis.fetch = old;
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.items[0].id, "usable-video");
});

test("YouTube sports highlights prioritize latest uploads and keep the full feed", async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ items: [
    { id: { videoId: "official-1" }, snippet: { title: "Match highlights", channelTitle: "Premier League", publishedAt: "2026-12-03T10:00:00Z", thumbnails: { default: { url: "https://img.youtube.com/vi/official-1/default.jpg" } } } },
    { id: { videoId: "club-1" }, snippet: { title: "Full match highlights", channelTitle: "Arsenal", publishedAt: "2026-12-04T10:00:00Z", thumbnails: { default: { url: "https://img.youtube.com/vi/club-1/default.jpg" } } } },
    { id: { videoId: "random-1" }, snippet: { title: "Match highlights", channelTitle: "Random Fan Channel", publishedAt: "2026-12-02T10:00:00Z", thumbnails: { default: { url: "https://img.youtube.com/vi/random-1/default.jpg" } } } },
    { id: { videoId: "interview-1" }, snippet: { title: "Post-match interview", channelTitle: "Premier League", publishedAt: "2026-12-01T10:00:00Z", thumbnails: { default: { url: "https://img.youtube.com/vi/interview-1/default.jpg" } } } },
  ] }), { status: 200 });
  const r = await (await get("s=sports-youtube-highlights&q=Arsenal")).json();
  globalThis.fetch = old;
  assert.deepEqual(r.items.slice(0, 2).map((x) => x.id), ["club-1", "official-1"]);
  assert.deepEqual(new Set(r.items.map((x) => x.id)), new Set(["official-1", "club-1", "random-1", "interview-1"]));
});

test("highlights lead with official extended coverage of big matches, not the newest fan clip", async () => {
  const old = globalThis.fetch, now = Date.now(), ago = (hours) => new Date(now - hours * 3600000).toISOString();
  const thumb = (id) => ({ default: { url: `https://img.youtube.com/vi/${id}/default.jpg` } });
  globalThis.fetch = async () => Response.json({ items: [
    { id: { videoId: "fan-new" }, snippet: { title: "Chelsea vs Arsenal goals", channelTitle: "Random Fan Channel", publishedAt: ago(1), thumbnails: thumb("fan-new") } },
    { id: { videoId: "pl-official" }, snippet: { title: "Chelsea vs Liverpool | Match Highlights", channelTitle: "Premier League", publishedAt: ago(30), thumbnails: thumb("pl-official") } },
    { id: { videoId: "uefa-extended" }, snippet: { title: "Real Madrid vs Bayern | Extended Highlights", channelTitle: "UEFA Champions League", publishedAt: ago(20), thumbnails: thumb("uefa-extended") } },
  ] });
  const r = await (await get("s=sports-youtube-highlights&q=highlights")).json();
  globalThis.fetch = old;
  assert.deepEqual(r.items.map((x) => x.id), ["uefa-extended", "pl-official", "fan-new"]);
});

test("GOAL API requests use bearer auth and normalize fixture fields", async () => {
  assert.equal(GOALAPI.ops["sports-highlights"], "/videos?limit={limit}&offset={offset}");
  process.env.GOAL_API_KEY = "goal-api-test-key";
  const old = globalThis.fetch; let requested = "", authorization = "";
  globalThis.fetch = async (url, options) => {
    requested = String(url); authorization = options.headers.Authorization;
    return Response.json({ success: true, data: [{ id: "goal-match-1", matchStatus: "LIVE", matchElapsed: 61, kickoffUtc: "2026-12-04T18:00:00Z", homeTeamName: "Arsenal", awayTeamName: "Chelsea", homeTeamId: "team-a", awayTeamId: "team-b", homeTeamScore: "2", awayTeamScore: "1", leagueName: "Premier League", leagueId: "league-1" }] }, { headers: { "X-RateLimit-Remaining": "12" } });
  };
  const payload = await callProvider(GOALAPI, "sports-live", {}, new Request("https://anonyverse.com/"));
  const match = normSport(payload.data[0]); globalThis.fetch = old;
  assert.equal(new URL(requested).origin + new URL(requested).pathname, "https://api.goal-api.com/v1/fixtures/live");
  assert.equal(authorization, "Bearer goal-api-test-key");
  assert.equal(match.title, "Arsenal vs Chelsea"); assert.equal(match.live, true);
  assert.deepEqual(match.score, { home: "2", away: "1" }); assert.equal(match.homeTeamId, "team-a");
});

test("GOAL API stops at 1,000 requests and video fallback moves to YouTube", async () => {
  process.env.GOAL_API_KEY = "goal-api-test-key"; process.env.YOUTUBE_API_KEY = "youtube-test-key";
  const today = new Date().toISOString().slice(0, 10), usageKey = `anv:goalapi:usage:${today}`;
  const [usage] = await kv([["HGETALL", usageKey]]);
  await kv([["HINCRBY", usageKey, "requests", 1000 - Number(usage?.[1] || 0)]]);
  let upstreamCalls = 0; const old = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.includes("googleapis.com")) {
      upstreamCalls++;
      return Response.json({ items: [{ id: { videoId: "fallback-video" }, snippet: { title: "Chelsea match highlights", channelTitle: "Premier League", thumbnails: { default: { url: "https://img.youtube.com/vi/fallback-video/default.jpg" } } } }] });
    }
    if (target.includes("movieapi.xspace-tech.eu.cc") && target.includes("/api/live/stream")) return new Response("#EXTM3U\n#EXTINF:10,\n/api/live/resource?url=x", { status: 200, headers: { "content-type": "application/vnd.apple.mpegurl" } });
    if (target.includes("movieapi.xspace-tech.eu.cc") && target.endsWith("/api/live")) return Response.json({ success: true, data: { matchList: [{ id: "backup-live", team1: { name: "Home" }, team2: { name: "Away" }, status: "MatchIng" }] } });
    return new Response("{}", { status: 404 });
  };
  const { goalApiBudgetExhausted } = await import("../api/_providers.js");
  assert.equal(await goalApiBudgetExhausted(), true);
  await assert.rejects(() => callProvider(GOALAPI, "sports-live", {}, new Request("https://anonyverse.com/")), /budget reached/);
  assert.equal(upstreamCalls, 0);
  const highlights = await (await browse(new Request("https://anonyverse.com/api/browse?s=sports-highlights&q=Chelsea"))).json();
  const live = await (await browse(new Request("https://anonyverse.com/api/browse?s=sports-live"))).json();
  globalThis.fetch = old;
  assert.equal(highlights.items[0].id, "fallback-video"); assert.equal(highlights.items[0].p, "youtube");
  assert.deepEqual(live.items, []); assert.equal(live.fallback, "");
});

test("FRAMEX payloads normalize into title, sports and channel cards", () => {
  const movie = normTitle({ id: "550", subjectId: "550", slug: "movie-550", detailPath: "movie-550", subjectType: 1, title: "Fight Club", year: "1999", poster: "https://image.tmdb.org/t/p/w500/fc.jpg", type: "movie" });
  assert.equal(movie.id, "550"); assert.equal(movie.slug, "movie-550"); assert.equal(movie.type, "movie");
  const show = normTitle({ id: "1396", subjectId: "1396", slug: "tv-1396", title: "Breaking Bad", year: "2008", type: "series" });
  assert.equal(show.id, "1396"); assert.equal(show.slug, "tv-1396"); assert.equal(show.type, "series");
  assert.equal(normTitle({ id: "naruto-oe7a3", title: "Naruto", coverImage: "https://img.example/n.jpg", seasonYear: 2002 }).id, "naruto-oe7a3");
  const replay = normSport({
    id: "4571624532196345704", team1: { name: "Liverpool", avatar: "https://img.example/liv.png", score: "2" }, team2: { name: "Tottenham Hotspur", avatar: "https://img.example/tot.png", score: "1" },
    status: "MatchEnded", statusLive: "UnLive", league: "Premier League", startTime: "1797701400000", teamMatchInfo1: { score: "2" }, teamMatchInfo2: { score: "1" },
    media: [{ type: "replay", source: "replay", proxyUrl: "https://framex.example/api/v1/proxy/relay?url=replay" }],
  });
  assert.equal(replay.title, "Liverpool vs Tottenham Hotspur"); assert.equal(replay.sub, "Premier League"); assert.equal(replay.homeArt, "https://img.example/liv.png");
  assert.equal(replay.media, "https://framex.example/api/v1/proxy/relay?url=replay"); assert.equal(replay.live, false); assert.deepEqual(replay.score, { home: "2", away: "1" });
  const grouped = pickSportList({ code: 0, data: { list: [{ league: { name: "PL" }, matchList: [{ id: "m1", team1: { name: "A" }, team2: { name: "B" }, status: "MatchNotStart" }] }] } });
  assert.equal(grouped.length, 1);
  const channel = normChannel({ id: "qrF5SmJtak0Ry4", name: "Akili Kids!", country: "ke", streamType: "hls", streamUrl: "https://upstream.example/a.m3u8" }, "ch1", "");
  assert.equal(channel.id, "qrF5SmJtak0Ry4"); assert.equal(channel.title, "Akili Kids!");
  assert.deepEqual(pickChipList({ data: { KE: { country: "Kenya", channelCount: 12 }, US: { country: "United States", channelCount: 5 } } }).map((x) => [x.name, x.code]), [["Kenya", "ke"], ["United States", "us"]]);
});

test("FRAMEX detail maps cast portraits and season episode counts", async () => {
  const original = globalThis.fetch, originalKey = process.env.FRAMEX_API_KEY;
  const [raw] = await kv([["GET", "anv:cfg"]]);
  process.env.FRAMEX_API_KEY = "framex-test-key";
  await kv([["SET", "anv:cfg", JSON.stringify({ providers: { framex: { enabled: true, ops: {} } }, domains: { movies: { mode: "auto", order: ["framex"] } } })]]);
  globalThis.fetch = async (url) => String(url).includes("/v1/movies/tv-1396")
    ? Response.json({ id: "1396", subjectId: "1396", slug: "tv-1396", title: "Breaking Bad", year: "2008", type: "series", rating: "8.962", genres: ["Drama"], seasons: [{ se: 1, maxEp: 7 }, { se: 2, maxEp: 13 }], cast: [{ id: "17419", name: "Bryan Cranston", character: "Walter White", portrait: "https://image.tmdb.org/t/p/w185/bb.jpg" }] })
    : new Response("{}", { status: 404 });
  try {
    const { GET: detail } = await import("../api/detail.js");
    const response = await detail(new Request("https://www.anonymiketech.com/api/detail?id=1396&type=series&slug=tv-1396&p=framex"));
    const body = await response.json();
    assert.equal(response.status, 200); assert.equal(body.title, "Breaking Bad"); assert.equal(body.rating, "8.962");
    assert.equal(body.cast[0].image, "https://image.tmdb.org/t/p/w185/bb.jpg");
    assert.equal(body.seasons[0].eps.length, 7); assert.equal(body.seasons[1].eps.length, 13);
  } finally {
    globalThis.fetch = original;
    if (originalKey === undefined) delete process.env.FRAMEX_API_KEY; else process.env.FRAMEX_API_KEY = originalKey;
    if (raw) await kv([["SET", "anv:cfg", raw]]); else await kv([["DEL", "anv:cfg"]]);
  }
});

test("FRAMEX playback uses HLS, allowed Origin, anime and TVGarden relays", async () => {
  const original = globalThis.fetch, originalKey = process.env.FRAMEX_API_KEY, calls = [];
  const [raw] = await kv([["GET", "anv:cfg"]]);
  process.env.FRAMEX_API_KEY = "framex-test-key";
  await kv([["SET", "anv:cfg", JSON.stringify({ providers: { framex: { enabled: true, ops: {} } }, domains: { movies: { mode: "auto", order: ["framex"] }, anime: { mode: "auto", order: ["framex"] }, livetv: { mode: "auto", order: ["framex"] } } })]]);
  globalThis.fetch = async (url, opts) => {
    const target = String(url), headers = opts.headers || {}; calls.push({ url: target, headers });
    if (target.includes("/v1/stream-url")) return Response.json({ url: "https://framex.wolvarex.com/api/bff/stream?x=1", hlsUrl: "https://framex.wolvarex.com/api/bff/hls?x=1", expiresIn: 600, expiresAt: "2026-12-20T07:02:58.059Z" });
    if (target.includes("/v1/animev2/stream")) return Response.json({ data: { proxyUrl: "https://framex.wolvarex.com/api/v1/proxy/relay?url=anime", embedUrl: "https://plyr.animex.one/e/x", expiresIn: 600 } });
    if (target.includes("/v1/channels-v2/stream")) return Response.json({ data: { streamUrl: "https://upstream.example/live.m3u8", proxyUrl: "https://framex.wolvarex.com/api/v1/proxy/relay?url=channel" } });
    return new Response("#EXTM3U\n#EXT-X-VERSION:3\n", { status: 200, headers: { "content-type": "application/vnd.apple.mpegurl" } });
  };
  try {
    const movieResponse = await play(new Request("https://www.anonymiketech.com/api/play?k=title&id=550&p=framex&type=movie"));
    const movie = await movieResponse.json();
    assert.equal(movieResponse.status, 200); assert.equal(movie.provider, "framex");
    assert.equal(movie.url, "https://framex.wolvarex.com/api/bff/hls?x=1"); assert.equal(movie.type, "hls");
    assert.equal(movie.expiresIn, 600); assert.equal(movie.expiresAt, "2026-12-20T07:02:58.059Z");
    const streamCall = calls.find((call) => call.url.includes("/v1/stream-url"));
    assert.match(streamCall.url, /\/v1\/stream-url\?id=550&type=movie/); assert.equal(streamCall.headers["X-API-Key"], "framex-test-key"); assert.equal(streamCall.headers.Origin, "https://www.anonymiketech.com");
    const anime = await (await play(new Request("https://www.anonymiketech.com/api/play?k=anime&id=naruto-oe7a3&p=framex&type=dub&ep=3"))).json();
    assert.equal(anime.url, "https://framex.wolvarex.com/api/v1/proxy/relay?url=anime"); assert.equal(anime.type, "hls");
    assert.ok(calls.some((call) => call.url.includes("/v1/animev2/stream?contentId=naruto-oe7a3&episode=3&type=dub")));
    const kenya = await (await play(new Request("https://www.anonymiketech.com/api/play?k=ch1&id=qrF5SmJtak0Ry4&p=framex"))).json();
    assert.equal(kenya.url, "https://framex.wolvarex.com/api/v1/proxy/relay?url=channel"); assert.equal(kenya.type, "hls");
    assert.ok(calls.some((call) => call.url.includes("/v1/channels-v2/stream?country=ke&channelId=qrF5SmJtak0Ry4")));
    const us = await (await play(new Request("https://www.anonymiketech.com/api/play?k=ch2&id=WjrhowHrclUdFI&p=framex&country=us"))).json();
    assert.equal(us.url, "https://framex.wolvarex.com/api/v1/proxy/relay?url=channel");
    assert.ok(calls.some((call) => call.url.includes("/v1/channels-v2/stream?country=us&channelId=WjrhowHrclUdFI")));
  } finally {
    globalThis.fetch = original;
    if (originalKey === undefined) delete process.env.FRAMEX_API_KEY; else process.env.FRAMEX_API_KEY = originalKey;
    if (raw) await kv([["SET", "anv:cfg", raw]]); else await kv([["DEL", "anv:cfg"]]);
  }
});

test("FRAMEX live sports proxy rows survive and country maps become browse chips", async () => {
  const original = globalThis.fetch, originalKey = process.env.FRAMEX_API_KEY;
  const [raw] = await kv([["GET", "anv:cfg"]]);
  process.env.FRAMEX_API_KEY = "framex-test-key";
  await kv([["SET", "anv:cfg", JSON.stringify({ providers: { framex: { enabled: true, ops: {} } }, domains: { sports: { mode: "auto", order: ["framex"] }, livetv: { mode: "auto", order: ["framex"] } } })]]);
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.includes("/v1/sports/ongoing")) return Response.json({ code: 0, data: { matches: [{ id: "live-fx", team1: { name: "Home", avatar: "https://img.example/h.png" }, team2: { name: "Away", avatar: "https://img.example/a.png" }, status: "MatchIng", statusLive: "Living", league: "Premier League", startTime: String(Date.now() - 600000), media: [{ type: "live", source: "live", proxyUrl: "https://framex.example/api/v1/proxy/relay?url=live" }] }] } });
    if (target.includes("/v1/channels-v2/countries")) return Response.json({ data: { KE: { country: "Kenya", channelCount: 12 }, US: { country: "United States", channelCount: 1549 } } });
    if (target.includes("/v1/channels-v2/channels?country=ke")) return Response.json({ data: [{ id: "qrF5SmJtak0Ry4", name: "Akili Kids!", country: "ke", streamType: "hls", streamUrl: "https://upstream.example/a.m3u8" }], country: "ke" });
    return new Response("{}", { status: 404 });
  };
  try {
    const live = await (await get("s=sports-live")).json();
    assert.equal(live.items[0].title, "Home vs Away"); assert.equal(live.items[0].p, "framex");
    assert.equal(live.items[0].media, "https://framex.example/api/v1/proxy/relay?url=live");
    const countries = await (await get("s=countries")).json();
    assert.deepEqual(countries.items.map((x) => [x.name, x.slug]), [["Kenya", "ke"], ["United States", "us"]]);
    const channels = await (await get("country=ke")).json();
    assert.equal(channels.items[0].title, "Akili Kids!"); assert.equal(channels.items[0].k, "ch2");
  } finally {
    globalThis.fetch = original;
    if (originalKey === undefined) delete process.env.FRAMEX_API_KEY; else process.env.FRAMEX_API_KEY = originalKey;
    if (raw) await kv([["SET", "anv:cfg", raw]]); else await kv([["DEL", "anv:cfg"]]);
  }
});
