import { json, fail, findKey, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";

export async function GET(request) {
  if (limited(request, 80)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams, title = (p.get("title") || "").slice(0, 120);
  if (title.length < 2) return json({ error: "A title is required" }, 400);
  let S, last;
  try {
    S = await session(request, "movies", "trailer-search", { prefer: "davetech" });
    for (const prov of S.list) {
      try {
        const d = await S.call(prov, "trailer-search", { q: title });
        const rows = findKey(d, ["results", "items"]) || [];
        const list = Array.isArray(rows) ? rows : [];
        const x = list.find((v) => v && (v.video_id || v.videoId || v.id));
        if (!x) throw new HttpError(502, `${prov.id}: no trailer found`);
        const id = String(x.video_id || x.videoId || x.id);
        return json({ title: x.title || `${title} trailer`, videoId: id, thumbnail: x.thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hq720.jpg`, embed: `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`, provider: prov.id }, 200, "public, s-maxage=300");
      } catch (e) { last = e; }
    }
    throw last || new HttpError(404, "Trailer unavailable");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
