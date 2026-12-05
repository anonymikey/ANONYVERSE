import { json, fail, limited, HttpError, pickList, pickSportList, normSport } from "./_lib.js";
import { session } from "./_router.js";
import { OPS } from "./_providers.js";

const allowed = new Set(Object.entries(OPS).filter(([, m]) => m.d === "sports" && m.k === "raw").map(([op]) => op));
const goalDetailOps = new Set(["sports-match-detail", "sports-match-stats", "sports-match-events", "sports-match-lineup", "sports-match-head2head", "sports-match-flow", "sports-match-highlights", "sports-league-standings", "sports-news", "goal-fixture-cards", "goal-fixture-subs", "goal-fixture-commentary", "goal-league-scorers"]);
const goalFixtureOps = new Set(["sports-match-detail", "sports-match-stats", "sports-match-events", "sports-match-lineup", "sports-match-head2head", "sports-match-flow", "sports-match-highlights", "goal-fixture-cards", "goal-fixture-subs", "goal-fixture-commentary"]);
const goalLeagueFixtureOps = new Set(["sports-league-standings", "goal-league-scorers"]);
const normalizeTeam = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(fc|afc|cf|sc|club)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const sameMatch = (fixture, home, away) => {
  const expectedHome = normalizeTeam(home), expectedAway = normalizeTeam(away);
  return expectedHome && expectedAway && normalizeTeam(fixture.homeTeam) === expectedHome && normalizeTeam(fixture.awayTeam) === expectedAway;
};
const fixtureCache = globalThis.__anvGoalFixtureCache ||= new Map();
async function resolveGoalFixture(S, provider, vars, date) {
  const cacheName = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const key = `${date}|${cacheName(vars.home)}|${cacheName(vars.away)}`;
  const cached = fixtureCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.fixture;
  const data = await S.call(provider, "sports-today", { date, from: date, to: date, page: 1, limit: 100, offset: 0 });
  let match = pickSportList(data).map(normSport).find((fixture) => sameMatch(fixture, vars.home, vars.away));
  if (!match) {
    const teams = pickList(await S.call(provider, "goal-teams", { q: vars.home, limit: 20, offset: 0 }));
    const homeTeam = teams.find((team) => normalizeTeam(team.name ?? team.teamName) === normalizeTeam(vars.home));
    if (homeTeam?.id) {
      const upcoming = await S.call(provider, "goal-team-upcoming", { id: String(homeTeam.id), limit: 100, offset: 0 });
      match = pickSportList(upcoming).map(normSport).find((fixture) => sameMatch(fixture, vars.home, vars.away));
    }
  }
  if (fixtureCache.size > 500) fixtureCache.clear();
  fixtureCache.set(key, { fixture: match || null, expires: Date.now() + 180000 });
  return match || null;
}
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
  const vars = { id, page, date, from: sportDate(p.get("from")), to: sportDate(p.get("to")), q: (p.get("q") || "").trim().slice(0, 100), home: (p.get("home") || "").trim().slice(0, 100), away: (p.get("away") || "").trim().slice(0, 100), source: (p.get("source") || "").trim().slice(0, 30), country: (p.get("country") || "").trim().slice(0, 80), countryId: (p.get("countryId") || "").trim().slice(0, 40), season: (p.get("season") || "").trim().slice(0, 12), status: (p.get("status") || "").trim().slice(0, 24), leagueId: (p.get("leagueId") || "").trim().slice(0, 40), teamId: (p.get("teamId") || "").trim().slice(0, 40), team1Id: (p.get("team1Id") || "").trim().slice(0, 40), team2Id: (p.get("team2Id") || "").trim().slice(0, 40), ids: (p.get("ids") || "").trim().slice(0, 100), stat: (p.get("stat") || "goals").trim().slice(0, 30), type: (p.get("type") || "").trim().slice(0, 30), limit, offset: Math.min(500, (page - 1) * limit), sportType: (p.get("sportType") || "football").slice(0, 30) };
  let S;
  try {
    S = await session(request, "sports", op, { prefer: p.get("p") || "" });
    if (goalDetailOps.has(op)) {
      const goal = S.list.find((provider) => provider.id === "goalapi");
      if (!goal) throw new HttpError(503, "Goal API match data is temporarily unavailable.");
      let detailVars = vars;
      if ((goalFixtureOps.has(op) || goalLeagueFixtureOps.has(op)) && vars.home && vars.away && vars.source !== "goalapi") {
        const match = await resolveGoalFixture(S, goal, vars, date);
        if (!match?.id || match.id === vars.home || match.id === vars.away) throw new HttpError(404, "Goal API does not have a matching fixture for this date.");
        detailVars = { ...vars, id: goalLeagueFixtureOps.has(op) ? match.leagueId : match.id, team1Id: match.homeTeamId, team2Id: match.awayTeamId };
      }
      return json({ data: await S.call(goal, op, detailVars), operation: op, source: "goalapi" }, 200, "public, s-maxage=30, stale-while-revalidate=120");
    }
    let last;
    for (const prov of S.list) {
      try { return json({ data: await S.call(prov, op, vars), operation: op }, 200, "public, s-maxage=30, stale-while-revalidate=120"); }
      catch (e) { last = e; }
    }
    throw last || new HttpError(502, "Sports details unavailable");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
