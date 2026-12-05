import { json, fail, pickList, pickSportList, normTitle, normAudio, normChannel, normSport, nameOf, slugify, limited } from "./_lib.js";
import { runList } from "./_router.js";
import { OPS } from "./_providers.js";

const slug = (v) => (/^[\w.-]{1,80}$/.test(v || "") ? v : null);
const chip = (x) => (typeof x === "string" ? { name: x, slug: slugify(x) } : { name: nameOf(x) || x.label, slug: x.slug ?? x.code ?? x.id ?? x.path });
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
const youtubeItems = (op, data) => {
  return pickSportList(data).sort((a, b) => {
    const published = (item) => Date.parse(item?.snippet?.publishedAt || item?.publishedAt || item?.date || "") || 0;
    const newest = published(b) - published(a);
    if (newest) return newest;
    const official = Number(trustedFootballChannel(b?.snippet?.channelTitle)) - Number(trustedFootballChannel(a?.snippet?.channelTitle));
    if (official) return official;
    return Number(youtubeCategory(op, b)) - Number(youtubeCategory(op, a));
  });
};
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
      if (m.k !== "sport") return pickList(d).length > 0;
      const candidates = youtubeOp ? youtubeItems(op, d) : pickSportList(d);
      if (op === "sports-highlights") return candidates.some((item) => { const highlight = normSport(item); return highlight.highlight && highlight.media && highlight.poster; });
      return candidates.length > 0;
    } });
    const items = [], seen = new Set();
    for (const { p: prov, data } of r.results) {
      for (const x of (m.k === "sport" ? (youtubeOp || prov.id === "youtube" ? youtubeItems(op, data) : pickSportList(data)) : pickList(data))) {
        const it = m.k === "chips" ? chip(x) : m.k === "sport" ? normSport(x) : m.k === "audio" ? normAudio(x, prov.id) : m.k === "ch1" || m.k === "ch2" ? normChannel(x, m.k, vars.country) : normTitle(x, m.k);
        if (op === "sports-highlights" && (!it.highlight || !it.media || !it.poster)) continue;
        if (!(it.id || it.slug)) continue;
        const key = String(it.title ?? it.name).toLowerCase() + "|" + (it.year || it.id || it.slug);
        if (seen.has(key)) continue; seen.add(key); items.push({ ...it, p: prov.id });
      }
    }
    if (op === "sports-live") {
      const live = items.filter((item) => item.live), cache = "public, s-maxage=30, stale-while-revalidate=120";
      if (live.length) return json({ items: live, kind: m.k }, 200, cache);
      const upcoming = await upcomingFixtures(request, date);
      return json({ items: upcoming, kind: m.k, fallback: upcoming.length ? "upcoming" : "" }, 200, cache);
    }
    const videoProvider = r.results.find(({ p: provider }) => provider.id === "youtube");
    const nextPageToken = videoProvider ? String(videoProvider.data?.nextPageToken || "") : "";
    return json({ items, kind: m.k, ...(nextPageToken ? { nextPageToken } : {}) }, 200, `public, s-maxage=${m.k === "sport" ? 30 : 45}, stale-while-revalidate=120`);
  } catch (e) { return fail(e); }
}
