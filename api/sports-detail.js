import { json, fail, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";
import { OPS } from "./_providers.js";

const allowed = new Set(Object.entries(OPS).filter(([, m]) => m.d === "sports" && m.k === "raw").map(([op]) => op));
const pageOnly = new Set(["sports-news", "sports-mobile-news", "sports-highlights-banner"]);
const sportDate = (v) => { const s = String(v || ""); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const n = Number(s); if (!n) return ""; const d = new Date(n < 100000000000 ? n * 1000 : n); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); };

export async function GET(request) {
  if (limited(request, 100)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams;
  const op = p.get("op") || "sports-match-detail", id = p.get("id") || "";
  if (!allowed.has(op)) return json({ error: "Unknown sports operation" }, 400);
  if (!pageOnly.has(op) && !/^[\w-]{1,100}$/.test(id)) return json({ error: "Invalid match or league id" }, 400);
  const vars = { id, page: Math.max(1, Number(p.get("page")) || 1), sportType: (p.get("sportType") || "football").slice(0, 30), date: sportDate(p.get("date")) };
  let S;
  try {
    S = await session(request, "sports", op, { prefer: p.get("p") || "" });
    let last;
    for (const prov of S.list) {
      try { return json({ data: await S.call(prov, op, vars), provider: prov.id, operation: op }, 200, "public, s-maxage=15, stale-while-revalidate=60"); }
      catch (e) { last = e; }
    }
    throw last || new HttpError(502, "Sports details unavailable");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
