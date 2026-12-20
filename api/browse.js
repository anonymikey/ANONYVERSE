import { json, fail, pickList, pickChipList, pickAudioList, pickSportList, normTitle, normAudio, normChannel, normSport, nameOf, slugify, limited } from "./_lib.js";
import { runList } from "./_router.js";
import { OPS, callProvider, loadConfig } from "./_providers.js";

const slug = (v) => (/^[\w.-]{1,80}$/.test(v || "") ? v : null);
const chip = (x) => (typeof x === "string" ? { name: x, slug: slugify(x) } : { name: nameOf(x) || x.label, slug: x.slug ?? x.code ?? x.id ?? x.path ?? slugify(nameOf(x) || x.label) });
const trustedFootballChannel = (title) => {
  const s = String(title || "").toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
  return /^(premier league|sky sports football|sky sports|the fa|uefa champions league|uefa europa league)$/.test(s)
    || /^sky sports( news)?/.test(s)
    || /^(arsenal|chelsea|liverpool|manchester united|manchester city|man city|tottenham hotspur|newcastle united|everton|west ham united|aston villa|fc barcelona|real madrid|bayern munich|paris saint-germain|juventus|ac milan|inter|borussia dortmund)( football club| fc)?$/.test(s)
    || /(official|football club|fc$)/.test(s) && /(arsenal|chelsea|liverpool|manchester united|manchester city|tottenham|newcastle|everton|west ham|aston villa|barcelona|real madrid|bayern|psg|juventus|ac milan|inter milan|dortmund|ajax|celtic|rangers)/.test(s);
};
const youtubeCategory = (op, item) => {
  const text = `${item?.snippet?.title || ""} ${item?.snippet?.description || ""}`.toLowerCase();
  if (op === "sports-youtube-support") return /reaction|interview|press conference|post[- ]match|analysis|review|inside|tunnel|manager speaks/.test(text);
  if (["sports-replays", "sports-youtube-replays"].includes(op)) return /full match|full game|match replay|extended replay|90 in 90|complete match|replay/.test(text);
  return /highlight|highlights|goals|best moments|matchday|extended/.test(text);
};
// Highlights are ranked by what viewers actually want: big competitions and the clubs people
// follow first, then official broadcasters and extended cuts, then how fresh the upload is.
const BIG_COMPETITIONS = [
  [/uefa champions league|champions league/i, 45],
  [/world cup/i, 45],
  [/afcon|africa cup of nations/i, 40],
  [/premier league/i, 40],
  [/la ?liga|el clasico/i, 36],
  [/copa (america|libertadores)/i, 34],
  [/serie a/i, 34],
  [/bundesliga/i, 34],
  [/ligue 1/i, 30],
  [/europa league|conference league/i, 30],
  [/fa cup|carabao cup|league cup/i, 26],
];
const BIG_CLUBS = /(manchester united|manchester city|liverpool|arsenal|chelsea|tottenham|newcastle|real madrid|barcelona|bayern munich|borussia dortmund|paris saint-germain|psg|juventus|ac milan|inter milan|ajax|celtic|al ahly|gor mahia|harambee stars)/i;
const EXTENDED_CUT = /(extended|full[- ]match|full[- ]game|all goals|every goal|90 in 90)/i;
const videoPublished = (item) => Date.parse(item?.snippet?.publishedAt || item?.publishedAt || item?.date || "") || 0;
const sportsVideoScore = (op, item) => {
  const s = item?.snippet || {};
  const text = `${s.title || ""} ${s.description || ""} ${s.channelTitle || ""} ${Array.isArray(s.tags) ? s.tags.join(" ") : ""}`;
  const published = videoPublished(item), ageHours = published ? Math.max(0, (Date.now() - published) / 3600000) : 24 * 21;
  let score = Math.max(0, 120 - ageHours * 2.2); // freshness, spent after about two and a half days
  if (trustedFootballChannel(s.channelTitle)) score += 55; // official broadcaster or club channel
  if (EXTENDED_CUT.test(text)) score += 42;
  const competition = BIG_COMPETITIONS.find(([pattern]) => pattern.test(text));
  if (competition) score += competition[1];
  if (BIG_CLUBS.test(text)) score += 12;
  if (youtubeCategory(op, item)) score += 10;
  return score;
};
const youtubeItems = (op, data) => pickSportList(data).sort((a, b) => sportsVideoScore(op, b) - sportsVideoScore(op, a) || videoPublished(b) - videoPublished(a));
const startMs = (value) => {
  const numeric = Number(value);
  if (numeric) return numeric < 100000000000 ? numeric * 1000 : numeric;
  return Date.parse(value) || 0;
};
// When nothing is genuinely live, the next fixtures stand in for the live row.
const upcomingFixtures = async (request, date) => {
  try {
    const r = await runList(request, "sports", "sports-today", { page: 1, date }, { accept: (d) => pickSportList(d).length > 0 });
    const now = Date.now() - 10 * 60000, seen = new Set(), upcoming = [];
    for (const { p: prov, data } of r.results) {
      for (const x of pickSportList(data)) {
        const it = normSport(x), start = startMs(it.startTime);
        if (!it.id || it.live || !start || start < now || /ended|finish|complete/i.test(it.status || "")) continue;
        const key = String(it.title).toLowerCase();
        if (seen.has(key)) continue; seen.add(key); upcoming.push({ ...it, p: prov.id });
      }
    }
    return upcoming.sort((a, b) => startMs(a.startTime) - startMs(b.startTime)).slice(0, 12);
  } catch { return []; }
};
const youtubeQuery = (op, raw) => {
  const q = String(raw || "").trim();
  if (["sports-replays", "sports-youtube-replays"].includes(op)) return q ? `${q} full match` : "football full match replay";
  if (op === "sports-youtube-support") return q ? `${q} football` : "football post match interview reaction analysis";
  return q ? `${q} highlights` : "football match highlights";
};

export async function GET(request) {
  if (limited(request, 150)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams;
  const page = Math.max(1, parseInt(p.get("page") || "1", 10) || 1);
  const requestedDate = p.get("date") || "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : new Date().toISOString().slice(0, 10);
  let op, vars = { page, date };
  const youtubeOp = ["sports-youtube-highlights", "sports-youtube-replays", "sports-youtube-support"].includes(p.get("s"));
  const videoOp = ["sports-highlights", "sports-replays"].includes(p.get("s"));
  if (youtubeOp || videoOp) { op = p.get("s"); vars = { q: youtubeQuery(op, p.get("q")).slice(0, 350), pageToken: (p.get("pageToken") || "").slice(0, 200), page, date, limit: 24, offset: (page - 1) * 24 }; }
  else if (p.get("q") && p.get("s") === "music-search") { op = "music-search"; vars = { q: p.get("q").slice(0, 200), page }; }
  else if (p.get("q") && p.get("s") === "music-suggestions") { op = "music-suggestions"; vars = { q: p.get("q").slice(0, 200) }; }
  else if (p.get("mood") && p.get("s") === "music-mood") { op = "music-mood"; vars = { mood: slug(p.get("mood")) }; }
  else if (p.get("q")) { op = "search"; vars = { q: p.get("q").slice(0, 200), page }; }
  else if (p.get("anime")) { op = "anime-search"; vars = { q: p.get("anime").slice(0, 100) }; }
  else if (slug(p.get("genre"))) { op = "genre"; vars = { genre: p.get("genre"), page }; }
  else if (slug(p.get("category"))) { op = "category"; vars = { category: p.get("category"), page }; }
  else if (/^[a-z]{2}$/i.test(p.get("country") || "")) { op = "tv-country"; vars = { country: p.get("country").toLowerCase() }; }
  else op = p.get("s");
  const m = OPS[op];
  if (!m || m.k === "raw") return json({ error: "Unknown section" }, 400);
  try {
    const r = await runList(request, m.d, op, vars, { accept: (d) => {
      if (m.k === "audio") return pickAudioList(d).length > 0;
      if (m.k === "chips") return pickChipList(d).length > 0;
      if (m.k !== "sport") return pickList(d).length > 0;
      const candidates = youtubeOp ? youtubeItems(op, d) : pickSportList(d);
      if (op === "sports-highlights") return candidates.some((item) => { const highlight = normSport(item); return highlight.highlight && highlight.media && highlight.poster; });
      if (op === "sports-replays") return candidates.some((item) => { const replay = normSport(item); return Boolean(replay.media); });
      return candidates.length > 0;
    } });
    const items = [], seen = new Set();
    for (const { p: prov, data } of r.results) {
      for (const x of (m.k === "sport" ? (youtubeOp || prov.id === "youtube" ? youtubeItems(op, data) : pickSportList(data)) : m.k === "audio" ? pickAudioList(data) : m.k === "chips" ? pickChipList(data) : pickList(data))) {
        const type = String(x?.subjectType ?? x?.type ?? "").toLowerCase();
        if (op === "latest-movies" && type && !["1", "movie", "film"].includes(type)) continue;
        if (op === "latest-series" && type && !["2", "tv", "series", "show"].includes(type)) continue;
        const it = m.k === "chips" ? chip(x) : m.k === "sport" ? normSport(x) : m.k === "audio" ? normAudio(x, prov.id) : m.k === "ch1" || m.k === "ch2" ? normChannel(x, m.k, vars.country) : normTitle(x, m.k);
        if (op === "sports-highlights" && (!it.highlight || !it.media || !it.poster)) continue;
        if (op === "sports-replays" && !it.media) continue;
        if (!(it.id || it.slug)) continue;
        const key = String(it.title ?? it.name).toLowerCase() + "|" + (it.year || it.id || it.slug);
        if (seen.has(key)) continue; seen.add(key); items.push({ ...it, p: prov.id });
      }
    }
    if (op === "sports-live") {
      const live = items.filter((item) => item.live), cache = "public, s-maxage=30, stale-while-revalidate=120";
      // A live card is only useful when its broadcast actually resolves: xcasper returns 404 for matches
      // whose upstream stream is not provisioned (text-only feeds, not-yet-started broadcasts). Probe each
      // one and drop the dead streams so users never reach "Couldn't start playback".
      let alive = [];
      if (live.length) {
        // FRAMEX live rows already carry short-lived proxy media URLs; XCasper rows still need a stream lookup.
        const accepted = new Set(live.filter((item) => item.media));
        const probed = live.filter((item) => !item.media && item.p === "xcasper");
        if (probed.length) {
          let provider = null;
          try { provider = (await loadConfig()).providers?.xcasper; } catch { provider = null; }
          if (provider && provider.enabled !== false && provider.ops?.["sports-live-stream"]) {
            const results = await Promise.allSettled(probed.map((item) =>
              callProvider(provider, "sports-live-stream", { id: item.id }, request, 4000)
                .then((d) => { if (!d?.url) throw Object.assign(new Error("no stream url"), { status: 404 }); return item; })
            ));
            probed.forEach((item, i) => { if (results[i].status === "fulfilled") accepted.add(item); });
          }
        }
        alive = live.filter((item) => accepted.has(item));
      }
      if (alive.length) return json({ items: alive, kind: m.k }, 200, cache);
      const upcoming = await upcomingFixtures(request, date);
      return json({ items: upcoming, kind: m.k, fallback: upcoming.length ? "upcoming" : "" }, 200, cache);
    }
    const videoProvider = r.results.find(({ p: provider }) => provider.id === "youtube");
    const nextPageToken = videoProvider ? String(videoProvider.data?.nextPageToken || "") : "";
    return json({ items, kind: m.k, ...(nextPageToken ? { nextPageToken } : {}) }, 200, `public, s-maxage=${m.k === "sport" ? 30 : 45}, stale-while-revalidate=120`);
  } catch (e) { return fail(e); }
}
