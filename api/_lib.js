// Shared server helpers. Files starting with "_" are not exposed as routes on Vercel.
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const json = (data, status = 200, cache = "no-store") =>
  Response.json(data, { status, headers: { "Cache-Control": cache } });

export const fail = (e) => {
  const status = e.status || 502;
  const message = e instanceof HttpError ? e.message : "Upstream error";
  const sensitive = /framex|xcasper|goalapi|davetech|youtube|environment variable|api.?key|authorization|bearer|source(s)? failed/i.test(message);
  return json({ error: sensitive || status >= 500 || [401, 403, 429].includes(status) ? "Content is temporarily unavailable. Please try again shortly." : message }, status);
};

// Provider responses vary by route, so these helpers search defensively.
export function pickList(d, depth = 0) {
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== "object" || depth > 2) return [];
  for (const k of ["results", "items", "subjects", "subjectList", "movie", "movies", "series", "tv", "list", "channels", "matches", "countries", "data", "result"]) {
    const found = pickList(d[k], depth + 1);
    if (found.length) return found;
  }
  return [];
}
export function pickChipList(d, out = [], depth = 0) {
  if (d == null || depth > 7) return out;
  if (Array.isArray(d)) { for (const x of d) pickChipList(x, out, depth + 1); return out; }
  if (typeof d !== "object") return out;
  if ((d.name || d.title) && (d.slug || d.id || d.code || d.browseId || d.params || d.path)) out.push(d);
  // Country maps such as { "US": { country: "United States", ... } } become usable country chips.
  if (out.length === 0) for (const [k, v] of Object.entries(d)) if (/^[A-Z]{2}$/.test(k) && v && typeof v === "object" && typeof v.country === "string") out.push({ name: v.country, code: k.toLowerCase() });
  for (const [k, v] of Object.entries(d)) if (["shelves", "sections", "items", "results", "data", "result", "links"].includes(k)) pickChipList(v, out, depth + 1);
  return out;
}
export function pickAudioList(d, out = [], depth = 0) {
  if (d == null || depth > 7) return out;
  if (Array.isArray(d)) { for (const x of d) pickAudioList(x, out, depth + 1); return out; }
  if (typeof d !== "object") return out;
  if (((d.video_id || d.videoId || d.type === "song" || String(d.subjectType) === "6") || /^(playlist|album)$/i.test(String(d.type || ""))) && (d.title || d.name)) out.push(d);
  for (const [k, v] of Object.entries(d)) if (["sections", "shelves", "contents", "items", "results", "suggestions", "data", "result"].includes(k)) pickAudioList(v, out, depth + 1);
  return out;
}
export function pickSportList(d, depth = 0) {
  if (depth > 5 || d == null) return [];
  if (Array.isArray(d)) {
    const matches = d.filter((x) => x && typeof x === "object" && (x.team1 || x.team2 || x.homeTeam || x.awayTeam || x.home || x.away || x.homeTeamName || x.awayTeamName || x.matchStatus || x.fixture || x.match || x.url || x.videoUrl || x.playUrl || x.replayUrl || x.highlightUrl || x.highlight || x.cover || x.thumbnail || x.embed || x.videos || x.snippet?.title || x.id?.videoId || /highlight/i.test(String(x.type || ""))));
    if (matches.length) return matches;
    for (const x of d) { const found = pickSportList(x, depth + 1); if (found.length) return found; }
    return [];
  }
  if (typeof d !== "object") return [];
  for (const k of ["matchList", "matches", "fixtures", "replays", "resources", "bannerList", "list", "data", "result"]) {
    const found = pickSportList(d[k], depth + 1); if (found.length) return found;
  }
  for (const v of Object.values(d)) { const found = pickSportList(v, depth + 1); if (found.length) return found; }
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
  const p = x.poster ?? x.cover ?? x.image ?? x.coverUrl ?? x.thumbnail ?? x.coverImage ?? x.bannerImage;
  return {
    k, id: String(x.contentId ?? x.subjectId ?? x.id ?? ""), title: x.title ?? x.name ?? "Untitled",
    year: x.year ?? String(x.releaseDate ?? "").slice(0, 4), poster: img(p),
    type: String(x.type ?? x.subjectType ?? ""), slug: x.slug ?? x.detailPath ?? x.path ?? "", source: String(x.source ?? ""),
    rating: x.imdbRatingValue ?? x.rating ?? "",
  };
}
export function normAudio(x, provider = "") {
  const id = String(x.video_id ?? x.videoId ?? x.subjectId ?? x.id ?? "");
  const poster = img(x.thumbnail ?? x.cover ?? x.image ?? x.poster);
  const source = x.audioUrl ?? x.streamUrl ?? x.downloadUrl ?? (typeof x.url === "string" && !/youtube\.com|youtu\.be/i.test(x.url) ? x.url : "");
  const playlistId = String(x.playlist_id ?? x.playlistId ?? (/^(playlist|album)$/i.test(String(x.type || "")) ? id : ""));
  const media = x.media || (x.video_id ? `https://www.youtube.com/embed/${encodeURIComponent(x.video_id)}?autoplay=1&rel=0` : playlistId ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&autoplay=1&rel=0` : "");
  return {
    k: "audio", id, title: x.title ?? x.name ?? "Untitled track", year: String(x.releaseDate ?? x.year ?? "").slice(0, 4),
    poster, type: "audio", artist: nameOf(x.artist) || String(x.channel ?? ""), source,
    media, playlist: Boolean(playlistId), p: provider,
  };
}
export function normChannel(x, k, country) {
  return {
    k, id: String(x.channelId ?? x.id ?? x.contentId ?? ""), title: x.name ?? x.title ?? "Channel",
    poster: img(x.logo ?? x.image ?? x.poster ?? x.thumbnail), country: country || "", type: "live",
  };
}
export function normSport(x) {
  const ytSnippet = x.snippet && typeof x.snippet === "object" ? x.snippet : {};
  const sourceUrl = x.url ?? x.videoUrl ?? x.playUrl ?? x.replayUrl ?? x.highlightUrl ?? "";
  const mediaItems = [...(Array.isArray(x.media) ? x.media : []), ...(Array.isArray(x.replayOffers) ? x.replayOffers : [])];
  const replayEntry = mediaItems.find((v) => v && typeof v === "object" && /^(highlight|replay)$/i.test(String(v.type || ""))) || null;
  const replayMediaUrl = replayEntry?.proxyUrl ?? replayEntry?.url ?? replayEntry?.src ?? "";
  const linkedYoutubeId = String(sourceUrl).match(/(?:youtube\.com\/(?:embed|shorts)\/|youtu\.be\/)([\w-]{6,})/i)?.[1] || "";
  const ytId = (typeof x.id === "object" ? x.id?.videoId : "") || linkedYoutubeId;
  const fixture = x.fixture ?? x.match ?? {};
  const homeObj = x.homeTeam ?? x.home ?? x.teamA ?? x.homeSide ?? x.team1 ?? x.side1 ?? fixture.homeTeam;
  const awayObj = x.awayTeam ?? x.away ?? x.teamB ?? x.awaySide ?? x.team2 ?? x.side2 ?? fixture.awayTeam;
  const home = nameOf(homeObj) || String(findKey(x, ["homeTeamName", "homeName", "teamAName"]) ?? "");
  const away = nameOf(awayObj) || String(findKey(x, ["awayTeamName", "awayName", "teamBName"]) ?? "");
  const league = nameOf(x.league ?? x.competition ?? x.tournament ?? fixture.league) || String(findKey(x, ["leagueName", "competitionName", "tournamentName"]) ?? ytSnippet.channelTitle ?? "");
  const status = String(findKey(x, ["matchStatus", "status", "state", "matchState", "statusLive"]) ?? "");
  const score = x.score ?? x.result ?? fixture.score ?? {};
  const homeScore = score?.home ?? score?.homeScore ?? x.homeTeamScore ?? x.homeScore ?? x.homeGoals ?? fixture.homeTeamScore ?? homeObj?.score ?? x.teamMatchInfo1?.score;
  const awayScore = score?.away ?? score?.awayScore ?? x.awayTeamScore ?? x.awayScore ?? x.awayGoals ?? fixture.awayTeamScore ?? awayObj?.score ?? x.teamMatchInfo2?.score;
  const startTime = findKey(x, ["kickoffUtc", "startTime", "kickoff", "kickOff", "scheduledStart", "date"]) ?? ytSnippet.publishedAt ?? "";
  const endTime = findKey(x, ["endTime", "scheduledEnd"]) ?? "";
  const embedHtml = x.videos?.find?.((v) => v?.embed)?.embed || x.embed || "";
  const embedUrl = typeof embedHtml === "string" ? (embedHtml.match(/\bsrc=["']([^"']+)["']/i)?.[1] || (/^https?:\/\//i.test(embedHtml) ? embedHtml : "")) : "";
  const media = typeof x.media === "string" ? x.media : replayMediaUrl || sourceUrl || x.playPath || x.streamPath || x.liveSourceUrl || embedUrl || (ytId ? `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0` : "") || findUrl(x, /proxy|m3u8|hls|stream|media|play|video|url/i) || "";
  const homeArt = x.homeLogo ?? homeObj?.logo ?? homeObj?.avatar ?? homeObj?.image;
  const awayArt = x.awayLogo ?? awayObj?.logo ?? awayObj?.avatar ?? awayObj?.image;
  const leagueArt = x.leagueItem?.avatar ?? x.leagueItem?.logo;
  const isHighlight = Boolean(x.highlight || replayEntry || x.videoUrl || x.playUrl || x.replayUrl || x.highlightUrl || (sourceUrl && /youtube\.com|youtu\.be|g-video|\.(?:mp4|m3u8|webm)(?:[?#]|$)|\/embed\//i.test(String(sourceUrl))) || embedUrl || ytId || /highlight|replay/i.test(`${x.type || ""} ${x.title || ""} ${ytSnippet.title || ""}`));
  const videoPoster = img(x.poster ?? x.cover ?? x.thumbnail ?? x.thumbnailUrl ?? x.image ?? x.imageUrl ?? ytSnippet.thumbnails?.high ?? ytSnippet.thumbnails?.medium ?? ytSnippet.thumbnails?.default) || (ytId ? `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg` : "");
  const poster = videoPoster || (!isHighlight ? img(homeArt ?? awayArt ?? x.logo ?? x.leagueLogo ?? leagueArt) || findUrl(x, /logo|crest|badge|team|image|thumb/i) : "") || "";
  const live = (/live|living|ongoing|matchin|progress/i.test(status) && !/ended|finish|notstart|unlive/i.test(status))
    || (!status && /live|living|ongoing|progress/i.test(String(x.statusLive || "")));
  return {
    k: "sport", id: String(x.matchId ?? (ytId || undefined) ?? (typeof x.id === "string" ? x.id : undefined) ?? x.resourceId ?? x.videoId ?? x.sort ?? x.title ?? ""), homeTeam: home, awayTeam: away,
    homeTeamId: String(x.homeTeamId ?? homeObj?.id ?? ""), awayTeamId: String(x.awayTeamId ?? awayObj?.id ?? ""),
    title: home && away ? `${home} vs ${away}` : x.title ?? x.name ?? ytSnippet.title ?? "Match",
    sub: league, leagueId: String(x.leagueId ?? x.league?.id ?? x.competition?.id ?? x.tournament?.id ?? ""), status, live, sportType: String(x.sportType ?? x.type ?? "Football"), playType: String(x.playType ?? ""), timeDesc: String(x.timeDesc ?? (x.matchElapsed ? `${x.matchElapsed}′` : x.matchPeriod ?? "")), round: String((typeof x.round === "object" ? x.round?.name ?? x.round?.title ?? x.round?.round : x.round) ?? (typeof x.matchRound === "object" ? x.matchRound?.name ?? x.matchRound?.title ?? x.matchRound?.round : x.matchRound) ?? ""), startTime: String(startTime || ""), endTime: String(endTime || ""),
    score: homeScore !== undefined || awayScore !== undefined ? { home: homeScore ?? null, away: awayScore ?? null } : null,
    poster, homeArt: img(x.homeTeamLogo ?? homeArt), awayArt: img(x.awayTeamLogo ?? awayArt), leagueArt: img(x.leagueLogo ?? leagueArt),
    media, embed: Boolean(embedUrl || ytId), highlight: isHighlight, type: "sport",
  };
}

// Light per-instance rate limit to protect upstream providers from abuse.
const hits = new Map();
export function limited(request, max = 100) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  const now = Date.now(); let h = hits.get(ip);
  if (!h || now - h.t > 60000) { h = { t: now, n: 0 }; hits.set(ip, h); }
  if (hits.size > 5000) hits.clear();
  return ++h.n > max;
}
