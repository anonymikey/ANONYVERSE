import { json, fail, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";
import { OPS } from "./_providers.js";

const allowed = new Set(Object.entries(OPS).filter(([, m]) => m.d === "sports" && m.k === "raw").map(([op]) => op));
const pageOnly = new Set(["sports-news", "sports-mobile-news", "sports-highlights-banner", "goal-countries", "goal-fixtures", "goal-results-stats", "goal-leagues", "goal-teams", "goal-players", "goal-player-search", "goal-player-compare", "goal-player-top", "goal-coaches", "goal-coach-search", "goal-coach-country", "goal-results", "goal-results-today", "goal-results-yesterday", "goal-results-high-scoring", "goal-results-date", "goal-videos", "goal-videos-date", "goal-news", "goal-h2h-direct", "goal-h2h-stats"]);
const sportDate = (v) => { const s = String(v || ""); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const n = Number(s); if (!n) return ""; const d = new Date(n < 100000000000 ? n * 1000 : n); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); };

export async function GET(request) {
  if (limited(request, 100)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams;
  const op = p.get("op") || "sports-match-detail", id = p.get("id") || "";
  if (!allowed.has(op)) return json({ error: "Unknown sports operation" }, 400);
  if (!pageOnly.has(op) && !/^[\w-]{1,100}$/.test(id)) return json({ error: "Invalid match or league id" }, 400);
  const page = Math.max(1, Number(p.get("page")) || 1), limit = Math.min(50, Math.max(1, Number(p.get("limit")) || 20));
  const date = sportDate(p.get("date")) || new Date().toISOString().slice(0, 10);
  const vars = { id, page, date, from: sportDate(p.get("from")), to: sportDate(p.get("to")), q: (p.get("q") || "").trim().slice(0, 100), country: (p.get("country") || "").trim().slice(0, 80), countryId: (p.get("countryId") || "").trim().slice(0, 40), season: (p.get("season") || "").trim().slice(0, 12), status: (p.get("status") || "").trim().slice(0, 24), leagueId: (p.get("leagueId") || "").trim().slice(0, 40), teamId: (p.get("teamId") || "").trim().slice(0, 40), team1Id: (p.get("team1Id") || "").trim().slice(0, 40), team2Id: (p.get("team2Id") || "").trim().slice(0, 40), ids: (p.get("ids") || "").trim().slice(0, 100), stat: (p.get("stat") || "goals").trim().slice(0, 30), type: (p.get("type") || "").trim().slice(0, 30), limit, offset: Math.min(500, (page - 1) * limit), sportType: (p.get("sportType") || "football").slice(0, 30) };
  let S;
  try {
    S = await session(request, "sports", op, { prefer: p.get("p") || "" });
    let last;
    for (const prov of S.list) {
      try { return json({ data: await S.call(prov, op, vars), operation: op, provider: prov.id }, 200, "public, s-maxage=30, stale-while-revalidate=120"); }
      catch (e) { last = e; }
    }
    throw last || new HttpError(502, "Sports details unavailable");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
