import dns from "node:dns/promises";
import net from "node:net";
import { HttpError } from "./_lib.js";
import { kv } from "./_store.js";

export const DOMAINS = ["movies", "anime", "livetv", "sports", "music"];
const O = (d, k, v = "") => ({ d, k, v }); // d: section, k: result kind, v: variables a template may use
export const OPS = {
  trending: O("movies", "title", "page"), "popular-movies": O("movies", "title", "page"), "popular-series": O("movies", "title", "page"),
  "latest-movies": O("movies", "title", "page"), "latest-series": O("movies", "title", "page"), upcoming: O("movies", "title", "page"),
  search: O("movies", "title", "q, page"), genre: O("movies", "title", "genre, page"), category: O("movies", "title", "category, page"),
  genres: O("movies", "chips"), categories: O("movies", "chips"),
  "detail-path": O("movies", "raw", "id"), detail: O("movies", "raw", "slug, id"), stream: O("movies", "raw", "id, resolution, se, ep, download, lang"), "stream-showbox": O("movies", "raw", "id, type, se, ep"),
  "anime-search": O("anime", "anime", "q"), "anime-episodes": O("anime", "raw", "id"), "anime-stream": O("anime", "raw", "id, ep, audio"),
  "tv-ke": O("livetv", "ch1"), "tv-country": O("livetv", "ch2", "country"), countries: O("livetv", "chips"),
  "tv1-stream": O("livetv", "raw", "id"), "tv2-stream": O("livetv", "raw", "id, country"),
  "sports-live": O("sports", "sport"), "sports-today": O("sports", "sport"), "sports-replays": O("sports", "sport", "page, date"), "sports-highlights": O("sports", "sport", "page"), "sports-home": O("sports", "sport"),
  "sports-leagues": O("sports", "chips"), "sports-match-detail": O("sports", "raw", "id"), "sports-match-stats": O("sports", "raw", "id"),
  "sports-match-events": O("sports", "raw", "id"), "sports-match-lineup": O("sports", "raw", "id"), "sports-match-head2head": O("sports", "raw", "id"),
  "sports-match-flow": O("sports", "raw", "id"), "sports-standings": O("sports", "raw", "id"), "sports-match-highlights": O("sports", "raw", "id"),
  "sports-news": O("sports", "raw", "page"), "sports-stream": O("sports", "raw", "id, sportType, date"), "sports-live-stream": O("sports", "raw", "id"),
  "sports-live-schedule": O("sports", "raw", "date"), "sports-live-leagues": O("sports", "chips"), "sports-live-resource": O("sports", "raw", "url"),
  "sports-mobile-leagues": O("sports", "chips"), "sports-mobile-matches": O("sports", "sport", "date"), "sports-mobile-sub-list": O("sports", "raw", "id"),
  "sports-mobile-range": O("sports", "sport", "date"), "sports-mobile-standings": O("sports", "raw", "id"), "sports-mobile-match-detail": O("sports", "raw", "id"),
  "sports-mobile-match-resources": O("sports", "raw", "id"), "sports-mobile-match-events": O("sports", "raw", "id"), "sports-mobile-match-flow": O("sports", "raw", "id"),
  "sports-mobile-has-new": O("sports", "raw", "id"), "sports-mobile-news": O("sports", "raw", "page"),
  "sports-fixtures": O("sports", "sport", "date"), "sports-league-matches": O("sports", "sport", "id"), "sports-sportz-detail": O("sports", "raw", "id"),
  "sports-sportz-stats": O("sports", "raw", "id"), "sports-sportz-events": O("sports", "raw", "id"), "sports-sportz-lineup": O("sports", "raw", "id"),
  "sports-sportz-head2head": O("sports", "raw", "id"), "sports-sportz-flow": O("sports", "raw", "id"), "sports-league-standings": O("sports", "raw", "id"),
  "sports-highlights-banner": O("sports", "raw", "page"), "sports-highlights-banner-feed": O("sports", "sport", "page"), "sports-youtube-highlights": O("sports", "sport", "q, pageToken"), "sports-youtube-replays": O("sports", "sport", "q, pageToken"), "sports-youtube-support": O("sports", "sport", "q, pageToken"), "sports-recommendations": O("sports", "sport"), "sports-sportz-news": O("sports", "raw", "page"),
  "sports-replay": O("sports", "raw", "id"), "sports-sportz-stream": O("sports", "raw", "id"), "sports-sportz-resource": O("sports", "raw", "url"),
  "sports-results-today": O("sports", "sport"), "sports-results-yesterday": O("sports", "sport"),
  "goal-countries": O("sports", "raw", "page"), "goal-country-detail": O("sports", "raw", "id"), "goal-country-leagues": O("sports", "raw", "id"), "goal-leagues": O("sports", "raw", "q, countryId, season, limit, offset"), "goal-league-detail": O("sports", "raw", "id"), "goal-league-teams": O("sports", "raw", "id"), "goal-league-fixtures": O("sports", "raw", "id, from, to, limit, offset"), "goal-league-scorers": O("sports", "raw", "id"),
  "goal-teams": O("sports", "raw", "q, leagueId, country, limit, offset"), "goal-team-detail": O("sports", "raw", "id"), "goal-team-players": O("sports", "raw", "id"), "goal-team-fixtures": O("sports", "raw", "id, limit, offset"), "goal-team-results": O("sports", "raw", "id, limit, offset"), "goal-team-stats": O("sports", "raw", "id"), "goal-team-upcoming": O("sports", "raw", "id"),
  "goal-fixtures": O("sports", "raw", "from, to, leagueId, teamId, status, limit, offset"), "goal-fixtures-date": O("sports", "raw", "date"), "goal-fixture-cards": O("sports", "raw", "id"), "goal-fixture-subs": O("sports", "raw", "id"), "goal-fixture-commentary": O("sports", "raw", "id"),
  "goal-standings": O("sports", "raw", "id"), "goal-standings-team": O("sports", "raw", "id, teamId"), "goal-standings-home": O("sports", "raw", "id"), "goal-standings-away": O("sports", "raw", "id"), "goal-standings-form": O("sports", "raw", "id"), "goal-standings-zones": O("sports", "raw", "id"),
  "goal-players": O("sports", "raw", "q, teamId, type, limit, offset"), "goal-player-search": O("sports", "raw", "q"), "goal-player-compare": O("sports", "raw", "ids"), "goal-player-top": O("sports", "raw", "stat"), "goal-player-detail": O("sports", "raw", "id"), "goal-player-stats": O("sports", "raw", "id"),
  "goal-coaches": O("sports", "raw", "q, country, limit, offset"), "goal-coach-search": O("sports", "raw", "q"), "goal-coach-country": O("sports", "raw", "country"), "goal-coach-team": O("sports", "raw", "id"), "goal-coach-detail": O("sports", "raw", "id"),
  "goal-h2h-direct": O("sports", "raw", "team1Id, team2Id"), "goal-h2h-stats": O("sports", "raw", "team1Id, team2Id"),
  "goal-results": O("sports", "raw", "limit, offset"), "goal-results-stats": O("sports", "raw"), "goal-results-high-scoring": O("sports", "raw", "limit, offset"), "goal-results-date": O("sports", "raw", "date"), "goal-results-league": O("sports", "raw", "id, limit, offset"), "goal-results-team": O("sports", "raw", "id, limit, offset"),
  "goal-videos": O("sports", "raw", "limit, offset"), "goal-videos-match": O("sports", "raw", "id"), "goal-videos-league": O("sports", "raw", "id, limit, offset"), "goal-videos-date": O("sports", "raw", "date"), "goal-news": O("sports", "raw", "limit, offset"), "goal-news-team": O("sports", "raw", "id, limit, offset"), "goal-news-league": O("sports", "raw", "id, limit, offset"), "goal-news-match": O("sports", "raw", "id, limit, offset"),
  "trailer-search": O("movies", "raw", "q"),
  "music-search": O("music", "audio", "q, page"), "music-suggestions": O("music", "audio", "q"),
  "music-home": O("music", "audio"), "music-explore": O("music", "audio"), "music-charts": O("music", "audio"), "music-new-releases": O("music", "audio"),
  "music-moods": O("music", "chips"), "music-mood": O("music", "audio", "mood"),
  "music-song": O("music", "raw", "id"), "music-next": O("music", "raw", "id"), "music-lyrics": O("music", "raw", "id"), "music-lyrics-search": O("music", "raw", "q"),
  "music-stream": O("music", "raw", "id"),
  "music-download-mp3": O("music", "raw", "url"), "music-download-mp4": O("music", "raw", "url"), "music-download-audio": O("music", "raw", "url"),
};

export const FRAMEX = {
  id: "framex", name: "FRAMEX", builtin: true, enabled: true, base: "https://framex.wolvarex.com/api", origin: true, health: "/healthz",
  auth: { type: "header", name: "X-API-Key", env: "FRAMEX_API_KEY" },
  ops: {
    trending: "/v1/movies/trending?page={page}", "popular-movies": "/v1/movies/popular?page={page}", "popular-series": "/v1/series/popular?page={page}",
    "latest-movies": "/v1/movies/latest?page={page}", "latest-series": "/v1/series/latest?page={page}", upcoming: "/v1/movies/upcoming",
    search: "/v1/search?q={q}&page={page}", "detail-path": "/v1/ids/detail-path?id={id}&type={type}", detail: "/v1/movies/{slug}",
    stream: "/v1/stream-url?id={id}&type={type}&resolution={resolution}&se={se}&ep={ep}&lang={lang}",
    "anime-search": "/v1/animev2/search?q={q}&limit=30", "anime-episodes": "/v1/animev2/episodes?contentId={id}", "anime-stream": "/v1/animev2/stream?contentId={id}&episode={ep}&type={audio}",
    "tv-ke": "/v1/channels-v2/channels?country=ke", "tv-country": "/v1/channels-v2/channels?country={country}", countries: "/v1/channels-v2/countries",
    "tv1-stream": "/v1/channels-v2/stream?country=ke&channelId={id}", "tv2-stream": "/v1/channels-v2/stream?country={country}&channelId={id}",
    "sports-live": "/v1/sports/ongoing", "sports-today": "/v1/sports/matches", "sports-replays": "/v1/sports/replays", "sports-replay": "/v1/sports/replay?id={id}",
  },
};

export const DAVETECH = {
  id: "davetech", name: "Dave Tech Apis", builtin: true, enabled: true, base: "https://obitotechapis.devs.surf", check: "status", health: "/ping",
  auth: { type: "none" },
  ops: {
    "trailer-search": "/api/search?q={q}%20trailer&type=video&limit=1",
    "music-search": "/youtube/music/search?q={q}&type=songs&limit=20",
    "music-suggestions": "/youtube/music/suggestions?q={q}",
    "music-home": "/youtube/music/home", "music-explore": "/youtube/music/explore", "music-charts": "/youtube/music/charts", "music-new-releases": "/youtube/music/new-releases",
    "music-moods": "/youtube/music/moods", "music-mood": "/youtube/music/moods/{mood}",
    "music-song": "/youtube/music/song/{id}", "music-next": "/youtube/music/next/{id}", "music-lyrics": "/youtube/music/lyrics/{id}", "music-lyrics-search": "/search/lyrics?q={q}",
    "music-download-mp3": "/downloader/ytmp3?url={url}",
  },
};

export const XCASPER = {
  id: "xcasper", name: "XCasper", builtin: true, enabled: true, base: "https://movieapi.xspace-tech.eu.cc", check: "success", health: "/api/trending?page=0&perPage=1",
  auth: { type: "none" },
  ops: {
    trending: "/api/trending?page={page}&perPage=40", "popular-movies": "/api/hot",
    "popular-series": "/api/trending?page={page}&perPage=40", "latest-movies": "/api/trending?page={page}&perPage=40", "latest-series": "/api/trending?page={page}&perPage=40", search: "/api/search?keyword={q}&page={page}&perPage=40&subjectType=0",
    detail: "/api/detail?subjectId={id}", upcoming: "/api/coming-soon",
    stream: "/api/play?subjectId={id}&se={se}&ep={ep}",
    "sports-live": "/api/live", "sports-today": "/api/live/schedule", "sports-replays": "/api/sportz/replays?date={date}",
    "sports-home": "/api/sportz/homepage", "sports-leagues": "/api/live/leagues",
    "sports-news": "/api/sportz/news?page={page}", "sports-fixtures": "/api/sportz/fixtures?date={date}",
    "sports-sportz-news": "/api/sportz/news?page={page}",
    "music-search": "/api/music/search?keyword={q}&page={page}&perPage=40&subjectType=6",
  },
};

export const GOALAPI = {
  id: "goalapi", name: "GOAL API", builtin: true, enabled: true, base: "https://api.goal-api.com/v1", check: "success",
  auth: { type: "bearer", env: "GOAL_API_KEY" },
  ops: {
    "sports-live": "/fixtures/live", "sports-today": "/fixtures?from={date}&to={date}&limit=100&offset=0", "sports-fixtures": "/fixtures/date/{date}", "sports-live-schedule": "/fixtures/date/{date}",
    "sports-highlights": "/videos?limit={limit}&offset={offset}", "sports-highlights-banner-feed": "/videos?limit={limit}&offset={offset}", "sports-leagues": "/leagues?limit={limit}&offset={offset}", "sports-results-today": "/results/today", "sports-results-yesterday": "/results/yesterday",
    "sports-match-detail": "/fixtures/{id}", "sports-match-stats": "/fixtures/{id}/statistics", "sports-match-events": "/fixtures/{id}/events", "sports-match-lineup": "/fixtures/{id}/lineups", "sports-match-head2head": "/h2h/{team1Id}/{team2Id}", "sports-match-flow": "/fixtures/{id}/events", "sports-match-highlights": "/videos/match/{id}", "sports-league-standings": "/leagues/{id}/standings", "sports-standings": "/standings/{id}",
    "goal-countries": "/countries", "goal-country-detail": "/countries/{id}", "goal-country-leagues": "/countries/{id}/leagues", "goal-leagues": "/leagues?search={q}&countryId={countryId}&season={season}&limit={limit}&offset={offset}",  "goal-league-detail": "/leagues/{id}", "goal-league-teams": "/leagues/{id}/teams", "goal-league-fixtures": "/leagues/{id}/fixtures?from={from}&to={to}&limit={limit}&offset={offset}", "goal-league-scorers": "/leagues/{id}/top-scorers",
    "goal-teams": "/teams?search={q}&leagueId={leagueId}&country={country}&limit={limit}&offset={offset}", "goal-team-detail": "/teams/{id}", "goal-team-players": "/teams/{id}/players", "goal-team-fixtures": "/teams/{id}/fixtures?limit={limit}&offset={offset}", "goal-team-results": "/teams/{id}/results?limit={limit}&offset={offset}", "goal-team-stats": "/teams/{id}/statistics", "goal-team-upcoming": "/teams/{id}/upcoming",
    "goal-fixtures": "/fixtures?from={from}&to={to}&leagueId={leagueId}&teamId={teamId}&status={status}&limit={limit}&offset={offset}", "goal-fixtures-date": "/fixtures/date/{date}", "goal-fixture-cards": "/fixtures/{id}/cards", "goal-fixture-subs": "/fixtures/{id}/substitutions", "goal-fixture-commentary": "/fixtures/{id}/commentary",
    "goal-standings": "/standings/{id}", "goal-standings-team": "/standings/{id}/team/{teamId}", "goal-standings-home": "/standings/{id}/home", "goal-standings-away": "/standings/{id}/away", "goal-standings-form": "/standings/{id}/form", "goal-standings-zones": "/standings/{id}/zones",
    "goal-players": "/players?search={q}&teamId={teamId}&type={type}&limit={limit}&offset={offset}", "goal-player-search": "/players/search?q={q}", "goal-player-compare": "/players/compare?ids={ids}", "goal-player-top": "/players/top/{stat}", "goal-player-detail": "/players/{id}", "goal-player-stats": "/players/{id}/statistics",
    "goal-coaches": "/coaches?search={q}&country={country}&limit={limit}&offset={offset}", "goal-coach-search": "/coaches/search?q={q}", "goal-coach-country": "/coaches/country/{country}", "goal-coach-team": "/coaches/team/{id}", "goal-coach-detail": "/coaches/{id}",
    "goal-h2h-direct": "/h2h/{team1Id}/{team2Id}/direct", "goal-h2h-stats": "/h2h/{team1Id}/{team2Id}/stats",
    "goal-results": "/results?limit={limit}&offset={offset}", "goal-results-stats": "/results/stats", "goal-results-high-scoring": "/results/high-scoring?limit={limit}&offset={offset}", "goal-results-date": "/results/date/{date}", "goal-results-league": "/results/league/{id}?limit={limit}&offset={offset}", "goal-results-team": "/results/team/{id}?limit={limit}&offset={offset}",
    "goal-videos": "/videos?limit={limit}&offset={offset}", "goal-videos-match": "/videos/match/{id}", "goal-videos-league": "/videos/league/{id}?limit={limit}&offset={offset}", "goal-videos-date": "/videos/date/{date}",
  },
};

export const YOUTUBE = {
  id: "youtube", name: "YouTube Data API", builtin: true, enabled: true, base: "https://www.googleapis.com/youtube/v3",
  auth: { type: "query", name: "key", env: "YOUTUBE_API_KEY" },
  ops: {
    "sports-youtube-highlights": "/search?part=snippet&type=video&order=date&maxResults=24&videoEmbeddable=true&q={q}&pageToken={pageToken}",
    "sports-youtube-replays": "/search?part=snippet&type=video&order=date&maxResults=24&videoEmbeddable=true&q={q}&pageToken={pageToken}",
    "sports-youtube-support": "/search?part=snippet&type=video&order=date&maxResults=18&videoEmbeddable=true&q={q}&pageToken={pageToken}",
    "sports-highlights": "/search?part=snippet&type=video&order=date&maxResults=24&videoEmbeddable=true&q={q}&pageToken={pageToken}",
    "sports-replays": "/search?part=snippet&type=video&order=date&maxResults=24&videoEmbeddable=true&q={q}&pageToken={pageToken}",
    "sports-match-highlights": "/search?part=snippet&type=video&order=date&maxResults=12&videoEmbeddable=true&q={q}&pageToken={pageToken}",
  },
};

const BUILTINS = { framex: FRAMEX, davetech: DAVETECH, xcasper: XCASPER, goalapi: GOALAPI, youtube: YOUTUBE };
const validCustomBase = (base) => { try { const u = new URL(String(base || "")); return u.protocol === "https:" && !!u.hostname; } catch { return false; } };

/* ---- URL templates: {var} placeholders; a query pair is dropped when its variable is empty ---- */
export function fill(tpl, vars) {
  const [path, qs = ""] = tpl.split("?");
  const miss = (s) => [...s.matchAll(/\{(\w+)\}/g)].some((m) => vars[m[1]] === undefined || vars[m[1]] === null || vars[m[1]] === "");
  if (miss(path)) return null;
  const sub = (s) => s.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(vars[k]));
  const q = qs.split("&").filter(Boolean).filter((p) => !miss(p)).map(sub).join("&");
  return sub(path) + (q ? "?" + q : "");
}

const GOAL_API_DAILY_LIMIT = 1000;
const goalDay = () => new Date().toISOString().slice(0, 10);
const goalUsageKey = () => `anv:goalapi:usage:${goalDay()}`;
const goalBlockedKey = () => `anv:goalapi:blocked:${goalDay()}`;

export async function goalApiBudgetExhausted() {
  const [blocked, usage] = await kv([["GET", goalBlockedKey()], ["HGETALL", goalUsageKey()]]);
  return blocked === "1" || Number(usage?.[1] || 0) >= GOAL_API_DAILY_LIMIT;
}

async function reserveGoalApiRequest() {
  const [used] = await kv([["HINCRBY", goalUsageKey(), "requests", 1], ["EXPIRE", goalUsageKey(), 172800]]);
  if (Number(used) > GOAL_API_DAILY_LIMIT) {
    await kv([["HINCRBY", goalUsageKey(), "requests", -1]]);
    throw new HttpError(429, "GOAL API daily request budget reached; using the configured sports fallback.");
  }
}

async function blockGoalApiForToday() {
  await kv([["SET", goalBlockedKey(), "1"], ["EXPIRE", goalBlockedKey(), 172800]]);
}

/* ---- YouTube Data API ----
   A search costs 100 quota units, Google answers with 429/5xx when it is under pressure, and the
   daily quota is 10,000. So: identical lookups are cached in Redis, a short cooldown absorbs bursts,
   an explicit quota rejection stops calls for the rest of the UTC day, and a stale result is always
   preferred to a failed request. */
const YT_STALE_MS = 60 * 60 * 1000;
const ytFreshMs = () => {
  const configured = Number(process.env.ANV_YT_CACHE_MS);
  return Number.isFinite(configured) && process.env.ANV_YT_CACHE_MS !== undefined && process.env.ANV_YT_CACHE_MS !== "" ? Math.max(0, configured) : 5 * 60 * 1000;
};
// Google resets the YouTube quota at midnight Pacific, so the budget day follows Pacific time too.
const PT_ZONE = "America/Los_Angeles";
const ptParts = (date) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: PT_ZONE, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date).map(({ type, value }) => [type, value]));
const ytDay = () => { const p = ptParts(new Date()); return `${p.year}-${p.month}-${p.day}`; };
export const youtubeQuotaDay = ytDay;
// When the quota comes back: the next midnight in Pacific time, as an ISO instant.
export const youtubeQuotaResetAt = () => {
  const now = new Date(), p = ptParts(now);
  const ptWallClock = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  const offset = ptWallClock - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day + 1) - offset).toISOString();
};
const ytBlockedKey = () => `anv:yt:blocked:${ytDay()}`;
const YT_COOL_KEY = "anv:yt:cool";
const hashKey = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export const youtubeCacheKey = (url, op = "") => {
  const u = new URL(url);
  u.searchParams.delete("key");
  const query = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("&");
  return `anv:yt:c:${hashKey(`${op}|${u.pathname}?${query}`)}`;
};
export async function youtubeQuotaExhausted() {
  const [blocked] = await kv([["GET", ytBlockedKey()]]);
  return blocked === "1";
}
export async function blockYoutubeQuotaForToday() {
  await kv([["SET", ytBlockedKey(), "1"], ["EXPIRE", ytBlockedKey(), 172800]]);
}
export async function youtubeCooling(seconds) {
  if (seconds) { await kv([["SET", YT_COOL_KEY, "1"], ["EXPIRE", YT_COOL_KEY, seconds]]); return true; }
  const [value] = await kv([["GET", YT_COOL_KEY]]);
  return value === "1";
}
export async function cachedYoutubeLookup(key) {
  const [raw] = await kv([["GET", key]]);
  if (!raw) return null;
  try { const entry = JSON.parse(raw); return entry?.data && Date.now() - Number(entry.at || 0) < YT_STALE_MS ? entry : null; } catch { return null; }
}
export async function storeYoutubeLookup(key, data) {
  await kv([["SET", key, JSON.stringify({ at: Date.now(), data }), "EX", Math.round(YT_STALE_MS / 1000)]]);
}

const xcasperMusicCacheKey = (url) => `anv:xcasper:music:${hashKey(url)}`;
const xcasperMusicCacheMs = 60 * 1000;
async function cachedXcasperMusic(url) {
  if (process.env.NODE_ENV !== "production") return null;
  try {
    const [raw] = await kv([["GET", xcasperMusicCacheKey(url)]]);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    return entry?.data && Date.now() - Number(entry.at || 0) < xcasperMusicCacheMs ? entry.data : null;
  } catch { return null; }
}
async function storeXcasperMusic(url, data) {
  if (process.env.NODE_ENV !== "production") return;
  try { await kv([["SET", xcasperMusicCacheKey(url), JSON.stringify({ at: Date.now(), data }), "EX", Math.ceil(xcasperMusicCacheMs / 1000)]]); } catch {}
}

/* ---- Live sports playlists
   Resolving a live match costs a provider call and a manifest probe, which is most of the delay before
   a game starts. The playlist URL is stable for the whole broadcast, so keep it briefly: a replay (stall
   recovery, another viewer) starts instantly, and the short window still lets a new broadcast be picked up. */
const liveCacheMs = () => {
  const configured = Number(process.env.ANV_LIVE_CACHE_MS);
  return Number.isFinite(configured) && process.env.ANV_LIVE_CACHE_MS !== undefined && process.env.ANV_LIVE_CACHE_MS !== "" ? Math.max(0, configured) : 45 * 1000;
};
const liveKey = (key) => `anv:live:${key}`;
export async function cachedLiveStream(key) {
  if (liveCacheMs() <= 0) return null;
  try {
    const [raw] = await kv([["GET", liveKey(key)]]);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry?.url || Date.now() - Number(entry.at || 0) >= liveCacheMs()) return null;
    return { url: entry.url, type: entry.type || "hls", provider: entry.provider || "" };
  } catch { return null; }
}
export async function storeLiveStream(key, stream) {
  if (liveCacheMs() <= 0 || !stream?.url) return;
  try { await kv([["SET", liveKey(key), JSON.stringify({ ...stream, at: Date.now() }), "EX", Math.max(60, Math.ceil(liveCacheMs() / 1000) + 30)]]); } catch {}
}
const youtubeQuotaError = (detail) => /quota|dailyLimit|rateLimit|limit exceeded/i.test(detail || "");
// One search costs 100 units and the default daily quota is 10,000, so spend against a budget we can see.
const ytUsageKey = () => `anv:yt:usage:${ytDay()}`;
const ytBudget = () => {
  const configured = Number(process.env.YOUTUBE_DAILY_UNITS);
  return Number.isFinite(configured) && configured > 0 ? configured : 9000;
};
export async function reserveYoutubeUnits(units = 100) {
  const [used] = await kv([["HINCRBY", ytUsageKey(), "units", units], ["EXPIRE", ytUsageKey(), 172800]]);
  if (Number(used) > ytBudget()) {
    await blockYoutubeQuotaForToday();
    throw new HttpError(503, "youtube: daily quota budget reached");
  }
}
export async function youtubeUnitsUsed() {
  const [flat] = await kv([["HGETALL", ytUsageKey()]]);
  return Number(flat?.[1] || 0);
}
// Read-only snapshot for the admin panel: spending, budget and both guards.
export async function youtubeQuotaStatus() {
  const result = await kv([["HGETALL", ytUsageKey()], ["GET", ytBlockedKey()], ["GET", YT_COOL_KEY]]);
  const usage = result?.[0] || [], blocked = result?.[1], cooling = result?.[2];
  const units = Number(usage[1] || 0), budget = ytBudget();
  return {
    day: ytDay(), units, budget, searches: Math.round(units / 100), remaining: Math.max(0, budget - units),
    percent: budget ? Math.min(100, Math.round((units / budget) * 100)) : 0,
    blocked: blocked === "1", cooling: cooling === "1", resetsAt: youtubeQuotaResetAt(),
  };
}

// FRAMEX keys are bound to anonymiketech.com and its subdomains; use that domain even on preview or local hosts.
export function framexOrigin(request) {
  const allowed = (value) => /^https:\/\/([a-z0-9-]+\.)*anonymiketech\.com$/i.test(value || "");
  const requestOrigin = request ? new URL(request.url).origin : "", configured = (process.env.SITE_URL || "").replace(/\/$/, "");
  return allowed(requestOrigin) ? requestOrigin : allowed(configured) ? configured : "https://www.anonymiketech.com";
}

export async function callProvider(p, op, vars, request, timeout = 9000, raw = false) {
  const tpl = raw ? op : p.ops?.[op];
  if (!tpl) throw new HttpError(501, `${p.id}: "${op}" is not mapped`);
  const rel = fill(tpl, vars || {});
  if (!rel) throw new HttpError(400, `${p.id}: missing a parameter for ${op}`);
  const url = new URL(p.base.replace(/\/$/, "") + (rel.startsWith("/") ? "" : "/") + rel);
  const headers = { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; ANONYVERSE/1.0)" }, a = p.auth || {};
  const key = (process.env[a.env] || "").trim().replace(/^["']|["']$/g, "");
  if (a.type && a.type !== "none" && a.env) {
    if (!key) throw new HttpError(500, `${p.id}: environment variable ${a.env} is not set`);
    if (a.type === "query") url.searchParams.set(a.name || "key", key); else if (a.type === "bearer") headers.Authorization = "Bearer " + key; else headers[a.name || "X-API-Key"] = key;
  }
  if (p.origin) {
    const site = p.id === "framex" ? framexOrigin(request) : (process.env.SITE_URL || (request ? new URL(request.url).origin : "")).replace(/\/$/, "");
    if (site) { headers.Origin = site; headers.Referer = site + "/"; }
  }
  if (p.id === "goalapi") await reserveGoalApiRequest();
  if (p.id === "xcasper" && op === "music-search") {
    const cached = await cachedXcasperMusic(url.toString());
    if (cached) return cached;
  }
  let ytKey = "", ytCached = null;
  if (p.id === "youtube") {
    if (await youtubeQuotaExhausted()) throw new HttpError(503, "youtube: daily quota is exhausted");
    ytKey = youtubeCacheKey(url, op);
    ytCached = await cachedYoutubeLookup(ytKey);
    if (ytCached && Date.now() - Number(ytCached.at) < ytFreshMs()) return ytCached.data;
    if (await youtubeCooling()) { if (ytCached) return ytCached.data; throw new HttpError(503, "youtube: cooling down after rate limiting"); }
  }
  const transient = (st) => st === 429 || (st >= 500 && st <= 504);
  let res;
  for (let attempt = 0; attempt < (p.id === "youtube" ? 2 : 1); attempt++) {
    try {
      if (p.id === "youtube") await reserveYoutubeUnits(100); // only a real network call spends quota
      res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout), cache: "no-store", redirect: "follow" });
      if (!(p.id === "youtube" && attempt === 0 && transient(res.status))) break;
      if (p.id === "youtube") await new Promise((resolve) => setTimeout(resolve, 250));
    } catch (error) {
      if (p.id !== "youtube" || attempt > 0) throw error;
    }
  }
  if (p.id === "goalapi" && res.headers.get("x-ratelimit-remaining") === "0") await blockGoalApiForToday();
  if (!res.ok) {
    const d = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
    if (p.id === "goalapi" && res.status === 429 && /quota|allowance|limit exceeded/i.test(d)) await blockGoalApiForToday();
    if (p.id === "youtube") {
      if (res.status === 403 && youtubeQuotaError(d)) await blockYoutubeQuotaForToday();
      else if (res.status === 429) await youtubeCooling(60);
      if (ytCached) return ytCached.data; // a slightly old result beats a broken tab
    }
    throw new HttpError(res.status, `${p.id} ${res.status}${d ? ": " + d : ""}`);
  }
  if (raw) return { status: res.status };
  const body = await res.text();
  if (["sports-stream", "sports-live-stream"].includes(op) && /^\s*#EXTM3U/i.test(body)) return { url: url.toString(), type: "hls" };
  let data; try { data = JSON.parse(body); } catch { throw new HttpError(502, `${p.id}: response was not JSON`); }
  if (p.check && data?.[p.check] !== true) throw new HttpError(502, "The upstream returned an unsuccessful response");
  if (ytKey) await storeYoutubeLookup(ytKey, data);
  if (p.id === "xcasper" && op === "music-search") await storeXcasperMusic(url.toString(), data);
  return data;
}
export const safeUrl = (p, op, vars) => { const rel = fill(p.ops?.[op] || "", vars || {}); return rel ? p.base.replace(/\/$/, "") + rel : ""; };

/* ---- SSRF protection for admin-supplied URLs ---- */
const priv4 = (ip) => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);
export async function assertPublicUrl(u) {
  let url; try { url = new URL(u); } catch { throw new HttpError(400, "Invalid URL"); }
  if (url.protocol !== "https:") throw new HttpError(400, "Only https:// URLs are allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => { throw new HttpError(400, "Host not found"); });
  for (const { address: a } of addrs) if (priv4(a) || /^(::1?$|f[cd]|fe80|::ffff:(10|127|192\.168|172\.(1[6-9]|2\d|3[01])|169\.254))/i.test(a)) throw new HttpError(400, "Private or local addresses are not allowed");
  return url;
}

/* ---- Config (stored in Redis, merged with built-in provider presets) ---- */
let cache = null;
export async function loadConfig(force) {
  if (!force && cache && Date.now() - cache.t < 15000) return cache.v;
  let st = {}; try { const [raw] = await kv([["GET", "anv:cfg"]]); if (raw) st = JSON.parse(raw); } catch {}
  const invalidCustom = Object.entries(st.providers || {}).some(([id, p]) => !BUILTINS[id] && !validCustomBase(p?.base));
  if (invalidCustom) {
    const providers = Object.fromEntries(Object.entries(st.providers || {}).filter(([id, p]) => BUILTINS[id] || validCustomBase(p?.base)));
    st = { ...st, providers };
    try { await kv([["SET", "anv:cfg", JSON.stringify(st)]]); } catch {}
  }
  const providers = {};
  for (const [id, preset] of Object.entries(BUILTINS)) {
    const saved = st.providers?.[id] || {};
    const persistedOps = ["framex", "xcasper", "davetech", "goalapi"].includes(id)
      ? Object.fromEntries(Object.entries(saved.ops || {}).filter(([op]) => Object.prototype.hasOwnProperty.call(preset.ops, op)))
      : (saved.ops || {});
    // FRAMEX and XCasper are pinned to verified hosts; stale Redis state must not
    // silently bring back an old hostname or unverified playback templates.
    providers[id] = {
      ...preset, ...saved, id,
      base: ["framex", "xcasper"].includes(id) ? preset.base : (saved.base || preset.base),
      ...(id === "framex" ? { auth: preset.auth, origin: true } : {}),
      ops: { ...preset.ops, ...persistedOps },
      enabled: saved.enabled !== false,
    };
  }
  for (const [id, p] of Object.entries(st.providers || {})) if (!BUILTINS[id] && validCustomBase(p?.base)) providers[id] = { ...p, id };
  const domains = {};
  for (const d of DOMAINS) {
    const s = st.domains?.[d] || {};
    const ids = Object.values(providers).filter((p) => Object.entries(OPS).some(([op, m]) => m.d === d && p.ops?.[op])).map((p) => p.id);
    const configuredOrder = (s.order || []).filter((i) => ids.includes(i));
    const order = [...(d === "sports" && ids.includes("goalapi") ? ["goalapi"] : []), ...configuredOrder.filter((i) => i !== "goalapi"), ...ids.filter((i) => !configuredOrder.includes(i) && i !== "goalapi")];
    domains[d] = { mode: ["auto", "manual", "merge"].includes(s.mode) ? s.mode : "auto", order, manual: ids.includes(s.manual) ? s.manual : order[0] };
  }
  const v = { providers, domains }; cache = { t: Date.now(), v }; return v;
}
async function cleanProvider(id, r) {
  if (!/^[a-z0-9-]{2,24}$/.test(id)) throw new HttpError(400, "Provider id: 2-24 characters, a-z 0-9 and dashes");
  if (BUILTINS[id]) {
    const preset = BUILTINS[id], ops = {};
    for (const [op, t] of Object.entries(r.ops || {})) {
      const s = String(t || "").trim();
      if (!s || !OPS[op] || !/^\/[^\s]{0,299}$/.test(s)) continue;
      // Built-in providers are locked to preset operations; never resurrect a retired mapping from Redis.
      if (["framex", "xcasper", "davetech", "goalapi"].includes(id) && !preset.ops[op]) continue;
      ops[op] = s;
    }
    return { enabled: r.enabled !== false, ops };
  }
  const base = String(r.base || "").trim().replace(/\/$/, ""); await assertPublicUrl(base);
  const a = r.auth || {}, type = ["none", "header", "bearer", "query"].includes(a.type) ? a.type : "none";
  if (type !== "none" && !/^[A-Z][A-Z0-9_]{1,59}$/.test(a.env || "")) throw new HttpError(400, "Authentication needs an environment variable name such as MY_API_KEY");
  const ops = {};
  for (const [op, t] of Object.entries(r.ops || {})) { const s = String(t || "").trim(); if (!s || !OPS[op]) continue; if (!/^\/[^\s]{0,299}$/.test(s)) throw new HttpError(400, `Template for "${op}" must start with / and contain no spaces`); ops[op] = s; }
  return { id, name: String(r.name || id).slice(0, 40), base, enabled: r.enabled !== false, origin: !!r.origin, health: /^\/\S{0,119}$/.test(r.health || "") ? r.health : "", auth: { type, name: String(a.name || "").slice(0, 40), env: a.env || "" }, ops };
}
export async function saveConfig(input) {
  const ids = Object.keys(input.providers || {}); if (ids.length > 12) throw new HttpError(400, "Up to 12 providers");
  const providers = {}; for (const id of ids) providers[id] = await cleanProvider(id, input.providers[id]);
  providers.framex ||= { enabled: true, ops: {} };
  const domains = {}; for (const d of DOMAINS) { const s = input.domains?.[d] || {}; domains[d] = { mode: ["auto", "manual", "merge"].includes(s.mode) ? s.mode : "auto", order: (s.order || []).filter((i) => providers[i]).slice(0, 12), manual: s.manual && providers[s.manual] ? s.manual : "" }; }
  await kv([["SET", "anv:cfg", JSON.stringify({ providers, domains })]]); cache = null; return loadConfig(true);
}
