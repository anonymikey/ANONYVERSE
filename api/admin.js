import crypto from "node:crypto";
import { pickList, pickAudioList, pickSportList, findUrl, HttpError } from "./_lib.js";
import { kv, toObj, persistent, storeState } from "./_store.js";
import { loadConfig, saveConfig, callProvider, assertPublicUrl, safeUrl, OPS, DOMAINS, youtubeQuotaStatus } from "./_providers.js";
import { breaker } from "./_router.js";

const TOKEN = () => (process.env.ADMIN_TOKEN || "").trim();
const sig = (exp) => crypto.createHmac("sha256", TOKEN()).update("anv-admin:" + exp).digest("hex");
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const tries = (globalThis.__anvTries ||= new Map());
const PROBE = { movies: ["trending", "search"], anime: ["anime-search"], livetv: ["tv-ke", "tv-country"], sports: ["sports-live", "sports-today"], music: ["music-search", "music-home"] };
const PV = { page: 1, q: "man", country: "ke", id: "1", genre: "action", category: "movies" };

function authed(request) {
  if (!TOKEN()) return false;
  const m = /(?:^|;\s*)anv_admin=(\d+)\.([a-f0-9]{64})/.exec(request.headers.get("cookie") || "");
  if (!m || +m[1] < Date.now()) return false;
  return crypto.timingSafeEqual(Buffer.from(m[2], "hex"), Buffer.from(sig(+m[1]), "hex"));
}
const pub = (cfg) => ({
  domains: Object.fromEntries(Object.entries(cfg.domains).map(([domain, d]) => [domain, {
    ...d,
    order: (d.order || []).filter((id) => id !== "framex"),
    manual: d.manual === "framex" ? "" : d.manual,
  }])),
  providers: Object.fromEntries(Object.entries(cfg.providers).filter(([id]) => id !== "framex").map(([id, p]) => [id, { ...p, keySet: !p.auth?.env || !!process.env[p.auth.env] }]))
});

function endpoints(j) {
  const out = [];
  if (j?.paths && typeof j.paths === "object") {
    for (const [path, m] of Object.entries(j.paths)) for (const [method, o] of Object.entries(m || {})) {
      if (!/^(get|post|put|delete|patch)$/i.test(method)) continue;
      out.push({ method: method.toUpperCase(), path, summary: o.summary || o.description || "", tag: (o.tags || [])[0] || "", params: (o.parameters || []).map((x) => x.name).filter(Boolean) });
    }
    return out;
  }
  const walk = (o, d, tag) => {
    if (d > 4 || !o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1, tag));
    const path = o.path || o.url || o.endpoint;
    if (typeof path === "string" && path.startsWith("/")) { out.push({ method: String(o.method || "GET").toUpperCase(), path, summary: o.description || o.name || "", tag: o.category || tag || "", params: (o.params || o.parameters || []).map((x) => x.name || x).filter((x) => typeof x === "string") }); return; }
    for (const [k, v] of Object.entries(o)) walk(v, d + 1, o.name || o.category || tag || k);
  };
  walk(j, 0, ""); return out;
}

const STREAM_OPS = ["stream", "anime-stream", "tv1-stream", "tv2-stream", "sports-stream", "sports-live-stream"];
// Fetches the first KB of a playback URL the way a browser would, and explains what came back.
async function probeUrl(first, site) {
  let url = first;
  for (let hop = 0; hop < 4; hop++) {
    const pu = await assertPublicUrl(url), t = Date.now();
    const r = await fetch(pu, { headers: { Range: "bytes=0-1023", Referer: site + "/", Origin: site, "User-Agent": "Mozilla/5.0" }, redirect: "manual", signal: AbortSignal.timeout(10000) });
    const loc = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && loc) { url = new URL(loc, pu).href; continue; }
    let head = "", bytes = 0;
    if (r.body && r.status < 400) { const rd = r.body.getReader(); const { value } = await rd.read(); await rd.cancel().catch(() => {}); bytes = value?.length || 0; head = Buffer.from(value || []).subarray(0, 200).toString("latin1"); }
    const ct = r.headers.get("content-type") || "", cr = r.headers.get("content-range") || "", media = /^(video|audio)\//i.test(ct), hls = /mpegurl/i.test(ct) || head.startsWith("#EXTM3U");
    let verdict;
    if (r.status === 206 && cr) verdict = "Healthy: the media is served with Range support (206), so seeking works.";
    else if (r.status === 200 && media) verdict = "Plays, but the server ignored the Range request (200). Seeking may fail on long videos.";
    else if (hls) verdict = "HLS playlist detected. The player uses hls.js for these.";
    else if (/text\/html/i.test(ct)) verdict = "Got a web page, not media. The URL is wrong, expired or blocked.";
    else if (r.status === 401 || r.status === 403) verdict = `Blocked (${r.status}). The link may be expired or need a different Referer.`;
    else if (r.status === 404 || r.status === 410) verdict = `Not found or expired (${r.status}).`;
    else if (r.status >= 500) verdict = `The media server returned an error (${r.status}).`;
    else verdict = `Unexpected response (${r.status}, ${ct || "no content-type"}).`;
    return { status: r.status, contentType: ct, contentRange: cr, acceptRanges: r.headers.get("accept-ranges") || "", contentLength: r.headers.get("content-length") || "", host: pu.hostname, hops: hop, ms: Date.now() - t, bytes, verdict, ok: r.status === 206 || (r.status === 200 && (media || hls)) };
  }
  throw new HttpError(502, "Too many redirects");
}

async function probe(p, domain, op, request) {
  const t = Date.now();
  try { const d = await callProvider(p, op, PV, request, 8000); return { id: p.id, domain, op, ok: true, ms: Date.now() - t, count: OPS[op]?.k === "sport" ? pickSportList(d).length : OPS[op]?.k === "audio" ? pickAudioList(d).length : pickList(d).length }; }
  catch (e) { return { id: p.id, domain, op, ok: false, ms: Date.now() - t, error: String(e.message).slice(0, 160), status: e.status }; }
}
async function ping(p, request) {
  const t = Date.now();
  try { await callProvider(p, p.health, {}, request, 6000, true); return { id: p.id, domain: "health", op: p.health, ok: true, ms: Date.now() - t }; }
  catch (e) { return { id: p.id, domain: "health", op: p.health, ok: false, ms: Date.now() - t, error: String(e.message).slice(0, 160), status: e.status }; }
}

export async function GET(request) { return handle(request); }
export async function POST(request) { return handle(request); }

async function handle(request) {
  const a = new URL(request.url).searchParams.get("a");
  const no = (d, s = 200, h = {}) => Response.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...h } });
  try {
    if (a === "me") return no({ configured: !!TOKEN(), authed: authed(request), persistent, storeError: storeState.error });
    if (a === "login") {
      if (request.method !== "POST") return no({ error: "POST only" }, 405);
      if (!TOKEN()) return no({ error: "ADMIN_TOKEN is not set" }, 503);
      const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
      const rec = tries.get(ip) || { n: 0, t: Date.now() };
      if (Date.now() - rec.t > 600000) { rec.n = 0; rec.t = Date.now(); }
      if (rec.n >= 8) return no({ error: "Too many attempts. Try again in 10 minutes." }, 429);
      const body = await request.json().catch(() => ({}));
      if (!crypto.timingSafeEqual(sha(body.token || ""), sha(TOKEN()))) { rec.n++; tries.set(ip, rec); await new Promise((r) => setTimeout(r, 500)); return no({ error: "Invalid token" }, 401); }
      tries.delete(ip); const exp = Date.now() + 12 * 3600 * 1000;
      return no({ ok: true }, 200, { "Set-Cookie": `anv_admin=${exp}.${sig(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200` });
    }
    if (a === "logout") return no({ ok: true }, 200, { "Set-Cookie": "anv_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" });
    if (!authed(request)) return no({ error: "Not signed in" }, 401);
    const post = request.method === "POST";
    if (post && request.headers.get("x-requested-with") !== "anv-admin") return no({ error: "Bad request" }, 400);
    const body = post ? await request.json().catch(() => ({})) : {};

    if (a === "state") {
      const cfg = await loadConfig(true), [h] = await kv([["GET", "anv:health"]]);
      return no({ cfg: pub(cfg), health: h ? JSON.parse(h) : null, breaker: Object.fromEntries(Object.entries(breaker).map(([k, v]) => [k, { fails: v.fails, until: v.until }])), ops: OPS, domains: DOMAINS, persistent, storeError: storeState.error, siteUrl: process.env.SITE_URL || "", youtube: await youtubeQuotaStatus() });
    }
    if (a === "usage") {
      const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)).reverse();
      const r = await kv([["HGETALL", "anv:u"], ["LRANGE", "anv:log", 0, 99], ...days.map((d) => ["HGETALL", "anv:d:" + d])]);
      return no({ totals: toObj(r[0]), log: (r[1] || []).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean), days: days.map((d, i) => ({ day: d, ...toObj(r[2 + i]) })) });
    }
    if (a === "cleanup-usage" && post) {
      const retired = new Set(["framex", "rapidapi"]), days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
      const r = await kv([["HGETALL", "anv:u"], ["LRANGE", "anv:log", 0, 99], ...days.map((d) => ["HGETALL", "anv:d:" + d])]);
      const fields = (flat) => { const out = []; for (let i = 0; i < (flat || []).length; i += 2) if (retired.has(String(flat[i]).split("|")[0])) out.push(flat[i]); return out; };
      const cmds = [];
      for (const f of fields(r[0])) cmds.push(["HDEL", "anv:u", f]);
      for (let i = 0; i < days.length; i++) for (const f of fields(r[2 + i])) cmds.push(["HDEL", "anv:d:" + days[i], f]);
      const keep = (r[1] || []).filter((x) => { try { return !retired.has(String(JSON.parse(x)?.p || "")); } catch { return true; } });
      if (keep.length !== (r[1] || []).length) { cmds.push(["DEL", "anv:log"]); if (keep.length) cmds.push(["RPUSH", "anv:log", ...keep], ["LTRIM", "anv:log", 0, 99]); }
      if (cmds.length) await kv(cmds);
      return no({ ok: true, removed: { aggregateFields: fields(r[0]).length, dailyFields: days.reduce((n, _, i) => n + fields(r[2 + i]).length, 0), logEntries: (r[1] || []).length - keep.length } });
    }
    if (a === "health" && post) {
      const cfg = await loadConfig(true), jobs = [];
      for (const p of Object.values(cfg.providers)) {
        for (const d of DOMAINS) { const op = PROBE[d].find((o) => p.ops?.[o]); if (op) jobs.push(probe(p, d, op, request)); }
        if (p.health) jobs.push(ping(p, request));
      }
      const snap = { t: Date.now(), items: await Promise.all(jobs) };
      await kv([["SET", "anv:health", JSON.stringify(snap)]]); return no(snap);
    }
    if (a === "save" && post) { const cfg = await saveConfig(body); return no({ cfg: pub(cfg) }); }
    if (a === "reset" && post) { delete breaker[body.id]; return no({ ok: true }); }
    if (a === "test" && post) {
      const cfg = await loadConfig(true), p = cfg.providers[body.provider];
      if (!p || !OPS[body.op]) return no({ error: "Unknown provider or operation" }, 400);
      const vars = { ...PV, ...(body.vars || {}) }, t = Date.now();
      try {
        const d = await callProvider(p, body.op, vars, request, 10000);
        const kind = OPS[body.op]?.k, list = kind === "sport" ? pickSportList(d) : kind === "audio" ? pickAudioList(d) : pickList(d);
        const f = list[0] || {}; return no({ ok: true, ms: Date.now() - t, url: safeUrl(p, body.op, vars), count: list.length, firstId: f.contentId ?? f.subjectId ?? f.id ?? null, firstTitle: f.title ?? f.name ?? null, topKeys: Object.keys(d || {}).slice(0, 20), sample: JSON.stringify(list[0] ?? d, null, 1).slice(0, 1800) });
      } catch (e) { return no({ ok: false, ms: Date.now() - t, url: safeUrl(p, body.op, vars), error: e.message, status: e.status }); }
    }
    if (a === "probe" && post) {
      const cfg = await loadConfig(true), p = cfg.providers[body.provider];
      if (!p || !STREAM_OPS.includes(body.op)) return no({ error: "Pick a provider and a stream operation (stream, anime-stream, tv1-stream, tv2-stream, sports-stream or sports-live-stream)." }, 400);
      const vars = { ...PV, ...(body.vars || {}) }, site = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
      try {
        const d = await callProvider(p, body.op, vars, request, 10000);
        const url = d?.url ?? findUrl(d, /proxy|^url|stream|src|play/i) ?? findUrl(d, /embed/i);
        if (!url) return no({ error: "The provider answered but no playable URL was found in the response.", sample: JSON.stringify(d).slice(0, 700) });
        return no(await probeUrl(url, site));
      } catch (e) { return no({ error: e.message, status: e.status }); }
    }
    if (a === "discover" && post) {
      const base = String(body.base || "").trim().replace(/\/$/, ""); await assertPublicUrl(base);
      for (const path of ["/openapi.json", "/api-catalog.json", "/swagger.json", "/api/openapi.json"]) {
        try {
          const u = await assertPublicUrl(base + path), r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" }, redirect: "manual" });
          if (!r.ok) continue; const eps = endpoints(await r.json());
          if (eps.length) return no({ source: path, total: eps.length, endpoints: eps.slice(0, 600) });
        } catch {}
      }
      return no({ error: "No openapi.json or api-catalog.json found at that address." }, 404);
    }
    return no({ error: "Unknown action" }, 400);
  } catch (e) { return no({ error: e instanceof HttpError ? e.message : "Server error" }, e.status || 500); }
}
