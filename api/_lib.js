// Shared server helpers. Files starting with "_" are not exposed as routes on Vercel.
const BASE = "https://framex.wolvarex.com/api";

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const json = (data, status = 200, cache = "no-store") =>
  Response.json(data, { status, headers: { "Cache-Control": cache } });

export const fail = (e) => json({ error: e instanceof HttpError ? e.message : "Upstream error" }, e.status || 502);

// FRAMEX responses vary by route, so these helpers search defensively.
export function pickList(d, depth = 0) {
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== "object" || depth > 2) return [];
  for (const k of ["results", "items", "subjects", "subjectList", "movie", "movies", "series", "tv", "list", "channels", "matches", "countries", "data", "result"]) {
    const found = pickList(d[k], depth + 1);
    if (found.length) return found;
  }
  return [];
}
export function findKey(o, keys, depth = 0) {
  if (!o || typeof o !== "object" || depth > 5) return undefined;
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  for (const v of Object.values(o)) { const r = findKey(v, keys, depth + 1); if (r !== undefined) return r; }
}
export function findUrl(o, re, depth = 0) {
  if (!o || typeof o !== "object" || depth > 5) return undefined;
  for (const [k, v] of Object.entries(o)) if (typeof v === "string" && /^https?:\/\//.test(v) && re.test(k)) return v;
  for (const v of Object.values(o)) { const r = findUrl(v, re, depth + 1); if (r) return r; }
}
export const img = (v) => (typeof v === "string" ? v : v?.url || v?.src || v?.original || null);
export const nameOf = (v) => (typeof v === "string" ? v : v?.name || v?.title || v?.teamName || "");
export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const typeOfUrl = (u) => (/\.m3u8(\?|#|$)/i.test(u) || /[?&](format|type|fmt)=(m3u8|hls)\b/i.test(u) ? "hls" : "file");

export function normTitle(x, k = "title") {
  const p = x.poster ?? x.cover ?? x.image ?? x.coverUrl ?? x.thumbnail;
  return {
    k, id: String(x.contentId ?? x.subjectId ?? x.id ?? ""), title: x.title ?? x.name ?? "Untitled",
    year: x.year ?? String(x.releaseDate ?? "").slice(0, 4), poster: img(p),
    type: String(x.type ?? x.subjectType ?? ""), slug: x.slug ?? x.detailPath ?? "",
    rating: x.imdbRatingValue ?? x.rating ?? "",
  };
}
export function normAudio(x, provider = "") {
  const id = String(x.video_id ?? x.videoId ?? x.subjectId ?? x.id ?? "");
  const poster = img(x.thumbnail ?? x.cover ?? x.image ?? x.poster);
  const source = x.audioUrl ?? x.streamUrl ?? x.downloadUrl ?? (typeof x.url === "string" && !/youtube\.com|youtu\.be/i.test(x.url) ? x.url : "");
  return {
    k: "audio", id, title: x.title ?? x.name ?? "Untitled track", year: String(x.releaseDate ?? x.year ?? "").slice(0, 4),
    poster, type: "audio", artist: nameOf(x.artist) || String(x.channel ?? ""), source,
    media: x.media || (x.video_id ? `https://www.youtube.com/embed/${encodeURIComponent(x.video_id)}?autoplay=1&rel=0` : ""), p: provider,
  };
}
export function normChannel(x, k, country) {
  return {
    k, id: String(x.channelId ?? x.id ?? x.contentId ?? ""), title: x.name ?? x.title ?? "Channel",
    poster: img(x.logo ?? x.image ?? x.poster ?? x.thumbnail), country: country || "", type: "live",
  };
}
export function normSport(x) {
  const home = nameOf(x.homeTeam ?? x.home ?? x.teamA ?? x.homeSide) || String(findKey(x, ["homeTeamName", "homeName", "teamAName"]) ?? "");
  const away = nameOf(x.awayTeam ?? x.away ?? x.teamB ?? x.awaySide) || String(findKey(x, ["awayTeamName", "awayName", "teamBName"]) ?? "");
  const league = nameOf(x.league ?? x.competition ?? x.tournament) || String(findKey(x, ["leagueName", "competitionName", "tournamentName"]) ?? "");
  const status = String(findKey(x, ["status", "matchStatus", "state", "matchState"]) ?? "");
  const score = x.score ?? x.result ?? {};
  const homeScore = score?.home ?? score?.homeScore ?? x.homeScore ?? x.homeGoals;
  const awayScore = score?.away ?? score?.awayScore ?? x.awayScore ?? x.awayGoals;
  const startTime = findKey(x, ["startTime", "kickoff", "kickOff", "scheduledStart", "date"]) ?? "";
  const endTime = findKey(x, ["endTime", "scheduledEnd"]) ?? "";
  const media = typeof x.media === "string" ? x.media : findUrl(x, /proxy|m3u8|hls|stream|media|play/i) || "";
  const homeArt = x.homeLogo ?? x.homeTeam?.logo ?? x.home?.logo ?? x.teamA?.logo ?? x.homeSide?.logo;
  const awayArt = x.awayLogo ?? x.awayTeam?.logo ?? x.away?.logo ?? x.teamB?.logo ?? x.awaySide?.logo;
  const poster = img(x.poster ?? x.cover ?? x.logo ?? x.leagueLogo ?? x.thumbnail ?? x.image ?? homeArt ?? awayArt) || findUrl(x, /logo|crest|badge|team|image|thumb/i) || "";
  return {
    k: "sport", id: String(x.matchId ?? x.id ?? ""),
    title: home && away ? `${home} vs ${away}` : x.title ?? x.name ?? "Match",
    sub: league, status, startTime: String(startTime || ""), endTime: String(endTime || ""),
    score: homeScore !== undefined || awayScore !== undefined ? { home: homeScore ?? null, away: awayScore ?? null } : null,
    poster,
    media, type: "sport",
  };
}

// Light per-instance rate limit (protects your FRAMEX quota from abuse).
const hits = new Map();
export function limited(request, max = 100) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  const now = Date.now(); let h = hits.get(ip);
  if (!h || now - h.t > 60000) { h = { t: now, n: 0 }; hits.set(ip, h); }
  if (hits.size > 5000) hits.clear();
  return ++h.n > max;
}
