import { json, fail, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";
import { OPS } from "./_providers.js";

const allowed = new Set(Object.entries(OPS).filter(([, m]) => m.d === "sports" && m.k === "raw" && m.v !== "page").map(([op]) => op));

export async function GET(request) {
  if (limited(request, 100)) return json({ error: "Too many requests. Please slow down a little." }, 429);
  const p = new URL(request.url).searchParams;
  const op = p.get("op") || "sports-match-detail", id = p.get("id") || "";
  if (!allowed.has(op)) return json({ error: "Unknown sports operation" }, 400);
  if (!/^[\w-]{1,100}$/.test(id)) return json({ error: "Invalid match or league id" }, 400);
  const vars = { id, page: Math.max(1, Number(p.get("page")) || 1), sportType: (p.get("sportType") || "football").slice(0, 30), date: (p.get("date") || "").slice(0, 20) };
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
