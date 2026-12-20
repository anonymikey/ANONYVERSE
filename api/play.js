import { json, fail, findKey, findUrl, typeOfUrl, limited, HttpError } from "./_lib.js";
import { session, findMatch } from "./_router.js";
import { cachedLiveStream, storeLiveStream } from "./_providers.js";

const num = (v) => (/^\d{1,4}$/.test(v || "") ? v : undefined);
const RES = new Set(["360", "480", "720", "1080"]);
const KIND = { title: ["movies", "stream"], anime: ["anime", "anime-stream"], audio: ["music", "music-stream"], ch1: ["livetv", "tv1-stream"], ch2: ["livetv", "tv2-stream"], sport: ["sports", "sports-stream"] };
const sportDate = (v) => { const s = String(v || ""); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const n = Number(s); if (!n) return ""; const d = new Date(n < 100000000000 ? n * 1000 : n); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); };

function extract(k, d) {
  let url, type, expiresIn = findKey(d, ["expiresIn"]), expiresAt = findKey(d, ["expiresAt"]);
  if (k === "title") {
    const streams = Array.isArray(d?.data?.streams) ? d.data.streams : (Array.isArray(d?.streams) ? d.streams : null);
    if (streams?.length) {
      const best = streams.reduce((a, b) => (Number(b?.resolutions) || 0) > (Number(a?.resolutions) || 0) ? b : a, streams[0]);
      url = best?.proxyUrl || best?.url || findUrl(best, /^(url|link|stream|src|play)/i);
      type = url && typeOfUrl(url);
    } else {
      url = d?.hlsUrl ?? d?.url ?? findUrl(d, /^(url|link|stream|src|play)/i);
      type = url && typeOfUrl(url);
    }
  }
  else if (k === "audio") { url = d?.url ?? findUrl(d, /^(url|link|stream|audio|src|play)/i); type = url && typeOfUrl(url); }
  else if (k === "anime") { url = findUrl(d, /proxy/i) || findUrl(d, /^(url|stream|hls|src)/i); type = url && typeOfUrl(url); if (!url) { url = findUrl(d, /embed/i); type = "embed"; } }
  else if (k === "ch1") { url = findUrl(d, /proxy/i) || findUrl(d, /^(url|stream|hls|src)/i); type = url && "hls"; if (!url) { url = findUrl(d, /embed/i); type = "embed"; } }
  else { url = d?.url ?? findUrl(d, /proxy/i) ?? findUrl(d, /m3u8|hls|stream|play/i); const declared = d?.type === "hls" || d?.type === "file" ? d.type : ""; type = url && (declared || (/m3u8|hls/i.test(url) ? "hls" : "file")); if (!url) { url = findUrl(d, /embed/i); type = "embed"; } }
  return { url, type, expiresIn: Number(expiresIn) || undefined, expiresAt: expiresAt || undefined };
}

async function verifyStream(url, type) {
  if (type === "embed") return {};
  let res;
  try {
    res = await fetch(url, { headers: { Range: "bytes=0-1", "User-Agent": "Mozilla/5.0 (compatible; ANONYVERSE/1.0)" }, signal: AbortSignal.timeout(7000), redirect: "follow", cache: "no-store" });
  } catch (e) { throw new HttpError(502, `Stream probe failed: ${e.message}`); }
  const contentType = res.headers.get("content-type") || "";
  try { await res.body?.cancel(); } catch {}
  if (!res.ok) throw new HttpError(res.status, `Stream is unavailable (${res.status})`);
  if (/json|html|text\/plain/i.test(contentType)) throw new HttpError(502, "The upstream returned an error document instead of media");
  // A playlist endpoint ("/api/live/stream?matchId=...") has no .m3u8 in its URL, so trust the media type:
  // without this the browser gets a manifest as a plain file and desktop Chrome can never play it.
  return { type: /mpegurl/i.test(contentType) ? "hls" : "" };
}

// Returns only short-lived playback URLs. Keys never leave the server. If the item's own provider is down,
// the next provider is asked to find the same title (exact match) and play it.
export async function GET(request) {
  if (limited(request, 60)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams, k = p.get("k"), id = p.get("id") || "", source = (p.get("source") || "").toLowerCase(), domain = KIND[k]?.[0], baseOp = KIND[k]?.[1], op = k === "sport" && p.get("live") === "1" ? "sports-live-stream" : k === "sport" && p.get("replay") === "1" ? "sports-replay" : k === "title" && source === "showbox" ? "stream-showbox" : baseOp;
  if (!op) return json({ error: "Unknown kind" }, 400);
  if (!/^[\w-]{1,64}$/.test(id)) return json({ error: "Invalid id" }, 400);
  const pref = (p.get("p") || "").toLowerCase(), title = (p.get("title") || "").slice(0, 120), year = (p.get("year") || "").slice(0, 4), contentType = p.get("contentType") || "";
  const skip = (p.get("skip") || "").split(",").filter(Boolean).slice(0, 6);
  const country = /^[a-z]{2}$/i.test(p.get("country") || "") ? p.get("country").toLowerCase() : undefined;
  // A live match keeps one playlist for the broadcast: skip the provider call and manifest probe while it
  // is still fresh, unless the client is retrying because that URL stopped working.
  const liveKey = op === "sports-live-stream" ? `${pref}:${id}` : "";
  if (liveKey && !skip.length) {
    const cached = await cachedLiveStream(liveKey);
    if (cached) return json({ ...cached, provider: cached.provider || pref || "", matched: Boolean(pref && (cached.provider || pref) !== pref), cached: true });
  }
  let S, last;
  try {
    S = await session(request, domain, op, { prefer: pref, skip });
    const baseRes = RES.has(p.get("resolution")) ? p.get("resolution") : "1080";
    // Try the requested quality first, then fall back to lower qualities so a title that lacks 1080p still plays.
    const resOrder = ["1080", "720", "480", "360"].slice(["1080", "720", "480", "360"].indexOf(baseRes));
    const resolutions = (k === "title" || k === "anime") ? resOrder : [baseRes];
    for (const prov of S.list) {
      try {
        let pid = id;
        if (pref && prov.id !== pref) { if (!(k === "title" || k === "anime") || !title) continue; const m = await findMatch(S, prov, k === "anime" ? "anime-search" : "search", title, year); if (!m) continue; pid = m.id; }
        const playbackId = op === "stream-showbox" ? (p.get("slug") || pid) : pid;
        let lastErr;
        for (const res of resolutions) {
          try {
            const d = await S.call(prov, op, { id: playbackId, resolution: res, se: num(p.get("se")), ep: num(p.get("ep")) || (k === "anime" ? "1" : undefined), download: p.get("download") === "1" ? "1" : undefined, lang: p.get("lang") || undefined, type: k === "title" ? (/series|show|tv|^2$/i.test(contentType) ? "tv" : "movie") : (p.get("type") || "tv"), audio: p.get("type") === "dub" ? "dub" : "sub", country, sportType: (p.get("sportType") || "football").slice(0, 30), date: sportDate(p.get("date")) });
            const r = extract(k, d); if (!r.url) throw new HttpError(502, `${prov.id}: no playable stream returned`);
            { const probe = await verifyStream(r.url, r.type); if (probe?.type) r.type = probe.type; }
            if (liveKey && r.type === "hls") await storeLiveStream(liveKey, { url: r.url, type: r.type, provider: prov.id });
            return json({ ...r, resolution: res, provider: prov.id, matched: Boolean(pref && prov.id !== pref) });
          } catch (e) { lastErr = e; }
        }
        throw lastErr || new HttpError(502, `${prov.id}: no playable stream returned`);
      } catch (e) { last = e; }
    }
    throw last || new HttpError(502, "No stream source could play this title");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
