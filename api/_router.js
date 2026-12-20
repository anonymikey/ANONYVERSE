import { callProvider, loadConfig, goalApiBudgetExhausted } from "./_providers.js";
import { kv } from "./_store.js";
import { HttpError, pickList, normTitle } from "./_lib.js";

export const breaker = (globalThis.__anvCB ||= {}); // per-instance circuit breaker: 3 hard failures -> skip for 60s
const isOpen = (id) => (breaker[id]?.until || 0) > Date.now();
const hard = (st) => !st || st >= 500 || st === 401 || st === 403 || st === 429;

// Picks providers for a section/operation according to the admin's routing mode, then lets the caller try them in order.
export async function session(request, domain, op, { prefer, skip = [] } = {}) {
  const cfg = await loadConfig(), d = cfg.domains[domain];
  const eligible = Object.values(cfg.providers).filter((p) => p.enabled !== false && p.ops?.[op]);
  let list;
  if (d.mode === "manual") {
    list = eligible.filter((p) => p.id === d.manual);
    // Movie playback can fall through to another provider when the chosen one has no playable source.
    if (domain === "movies" && op === "stream") for (const p of eligible) if (!list.includes(p)) list.push(p);
  } else { list = d.order.map((id) => eligible.find((p) => p.id === id)).filter(Boolean); eligible.forEach((p) => !list.includes(p) && list.push(p)); }
  if (domain === "sports" && ["sports-live", "sports-today"].includes(op)) {
    list = eligible.filter((provider) => provider.id === "xcasper" || provider.id === "framex");
  } else if (domain === "sports" && d.mode === "manual") {
    const preferred = [...eligible.filter((p) => p.id === "goalapi"), ...list, ...d.order.map((id) => eligible.find((p) => p.id === id)).filter(Boolean), ...eligible];
    list = [...new Map(preferred.map((provider) => [provider.id, provider])).values()];
  }
  if (domain === "sports" && await goalApiBudgetExhausted()) list = list.filter((p) => p.id !== "goalapi");
  if (domain === "sports" && ["sports-highlights", "sports-youtube-highlights", "sports-youtube-replays"].includes(op) && process.env.YOUTUBE_API_KEY?.trim()) {
    const youtubeIndex = list.findIndex((p) => p.id === "youtube");
    if (youtubeIndex > 0) list.unshift(...list.splice(youtubeIndex, 1));
  }
  if (domain === "sports" && op === "sports-replays") {
    const framexIndex = list.findIndex((p) => p.id === "framex");
    if (framexIndex > 0) list.unshift(...list.splice(framexIndex, 1));
  }
  if (d.mode === "auto" && prefer) { const i = list.findIndex((p) => p.id === prefer); if (i > 0) list.unshift(...list.splice(i, 1)); }
  const keep = list.filter((p) => !skip.includes(p.id)); if (keep.length) list = keep;
  list = [...list.filter((p) => !isOpen(p.id)), ...list.filter((p) => isOpen(p.id))];
  if (!list.length) {
    if (domain === "sports" && ["sports-live", "sports-today"].includes(op)) throw new HttpError(503, "Live and upcoming sports data is temporarily unavailable.");
    throw new HttpError(503, `No stream source is enabled for ${domain}. Check the admin panel.`);
  }
  const cmds = [], tried = [], day = new Date().toISOString().slice(0, 10);
  const track = (p, o, ok, ms, err, st) => {
    const c = (breaker[p.id] ||= { fails: 0, until: 0 });
    if (ok) { c.fails = 0; c.until = 0; } else if (hard(st) && ++c.fails >= 3) c.until = Date.now() + 60000;
    cmds.push(["HINCRBY", "anv:u", `${p.id}|${domain}|req`, 1], ["HINCRBY", `anv:d:${day}`, `${p.id}|req`, 1],
      ok ? ["HINCRBY", "anv:u", `${p.id}|${domain}|ms`, ms] : ["HINCRBY", "anv:u", `${p.id}|${domain}|err`, 1],
      ["LPUSH", "anv:log", JSON.stringify({ t: Date.now(), p: p.id, d: domain, o, ok, ms, e: err ? String(err).slice(0, 140) : undefined })]);
    if (!ok) cmds.push(["HINCRBY", `anv:d:${day}`, `${p.id}|err`, 1]);
  };
  const call = async (p, o, vars) => {
    const t = Date.now();
    try { const data = await callProvider(p, o, vars, request); track(p, o, true, Date.now() - t); return data; }
    catch (e) { track(p, o, false, Date.now() - t, e.message, e.status); tried.push({ id: p.id, error: e.message }); throw e; }
  };
  const done = async () => { if (cmds.length) { cmds.push(["LTRIM", "anv:log", 0, 99], ["EXPIRE", `anv:d:${day}`, 3456000]); await kv(cmds.splice(0)); } };
  return { cfg, mode: d.mode, list, tried, call, done };
}

const summary = (tried = []) => {
  const errors = tried.filter((item) => item.error && item.error !== "returned no results").map((item) => `${item.id}: ${item.error}`);
  return errors.length ? `Sports sources failed (${errors.slice(0, 3).join("; ")}). Please try again shortly.` : "All stream sources returned no results. Try another team or league.";
};
// List operations: first provider that answers with data wins (auto/manual), or combine every provider (merge).
export async function runList(request, domain, op, vars, { prefer, skip, accept } = {}) {
  const S = await session(request, domain, op, { prefer, skip }); let empty = null;
  try {
    if (S.mode === "merge") {
      const rs = await Promise.allSettled(S.list.map((p) => S.call(p, op, vars).then((data) => ({ p, data }))));
      const ok = rs.filter((r) => r.status === "fulfilled").map((r) => r.value);
      if (!ok.length) throw new HttpError(502, ["sports-live", "sports-today"].includes(op) ? "Live and upcoming sports data is temporarily unavailable." : summary(S.tried));
      return { results: ok, tried: S.tried };
    }
    for (const p of S.list) {
      try { const data = await S.call(p, op, vars); if (!accept || accept(data)) return { results: [{ p, data }], tried: S.tried }; empty ||= { results: [{ p, data }], tried: S.tried }; S.tried.push({ id: p.id, error: "returned no results" }); } catch {}
    }
    if (empty) return empty;
    throw new HttpError(502, summary(S.tried));
  } finally { await S.done(); }
}

// Finds the same title on another provider (exact title match only, so we never play the wrong movie).
export async function findMatch(S, prov, op, title, year) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const stripSeasons = (s) => {
    let out = norm(s);
    let previous;
    do {
      previous = out;
      out = out.replace(/\s+(?:s\d{1,3}|season\s*\d{1,3}|episode\s*\d{1,3})$/i, "").trim();
    } while (out !== previous);
    // Titles such as "Breaking Bad S1-S5" normalise to "breaking bad s1 s5"; remove every trailing season token.
    out = out.replace(/(?:\s+s\d{1,3})+$/i, "").trim();
    return out;
  };
  const base = stripSeasons;
  const search = async (q) => pickList(await S.call(prov, op, { q, page: 1 })).map((x) => normTitle(x, "title")).filter((x) => x.id);
  let list = await search(title);
  const t = norm(title);
  const exact = list.find((x) => norm(x.title) === t && (!year || !x.year || String(x.year) === year)) || list.find((x) => norm(x.title) === t);
  if (exact) return exact;
  const stripped = base(title);
  if (stripped && stripped !== t) {
    try { list = await search(stripped); } catch { list = []; }
    const wantSeries = /s\d{1,3}|season\s*\d{1,3}/i.test(t);
    const candidates = list.filter((x) => base(x.title) === stripped);
    return candidates.find((x) => wantSeries && /series|show|tv|^2$/i.test(String(x.type || "")))
      || candidates.find((x) => !year || !x.year || String(x.year) === year)
      || candidates[0] || null;
  }
  return null;
}
