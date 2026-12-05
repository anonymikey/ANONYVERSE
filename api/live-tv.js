import { json, HttpError } from "./_lib.js";
import { kv } from "./_store.js";
import { youtubeCooling, youtubeQuotaExhausted, blockYoutubeQuotaForToday, reserveYoutubeUnits } from "./_providers.js";

// Two searches cost 200 of the 10,000 daily units. A 3 minute per-instance cache burned through the
// quota in about two hours; this shared 30 minute window keeps a busy day inside budget, and the unit
// guard in _providers.js stops the last few searches before YouTube starts refusing them.
const CACHE_MS = 30 * 60 * 1000;
const youtubeKey = () => (process.env.YOUTUBE_API_KEY || "").trim().replace(/^['"]|['"]$/g, "");
// Shared across instances, so a cold lambda does not buy the same two searches again.
const CACHE_KEY = "anv:livetv:v2";
const readCache = async () => { try { const [raw] = await kv([["GET", CACHE_KEY]]); return raw ? JSON.parse(raw) : null; } catch { return null; } };
// Kept for an hour so a failed refresh still has something to show; `expires` decides freshness.
const writeCache = (value) => kv([["SET", CACHE_KEY, JSON.stringify({ value, expires: Date.now() + CACHE_MS }), "EX", 3600]]);
const unavailable = (status, message = "Live TV is temporarily unavailable. Please try again shortly.") => {
  const response = json({ error: message }, status, "no-store");
  if ([429, 500, 502, 503, 504].includes(status)) response.headers.set("Retry-After", "60");
  return response;
};
const LIVE_QUERY = '"NTV Kenya live" | "K24 TV live" | "Citizen TV Kenya live" | "KTN News Kenya live" | "TV47 Kenya live" | "KBC Kenya live" | "Kameme TV live" | "Inooro TV live" | "Kenya news live" | "Kenya sports live" | "Kenya gospel live" | "Kenya music live"';
const INTL_QUERY = '"BBC News live" | "CNN live" | "Sky News live" | "Al Jazeera English live" | "DW News live" | "France 24 English live" | "Bloomberg Television live" | "Euronews live" | "ABC News live" | "NBC News live" | "CBS News live" | "Reuters live" | "CNBC live" | "NHK World live" | "Channel NewsAsia live" | "TRT World live" | "Africanews live" | "SABC News live"';
const CATEGORIES = [
  { id: "news", title: "News & Current Affairs", match: /news|current affairs|bulletin|press/i },
  { id: "sports", title: "Sport, Live", match: /sport|football|match|cricket|rugby/i },
  { id: "faith", title: "Faith & Worship", match: /church|worship|gospel|prayer|sermon/i },
  { id: "music", title: "Music & Culture", match: /music|concert|cultural|festival/i },
  { id: "other", title: "More live broadcasts", match: null },
];
const STATIONS = [
  ["ntv", /\bntv\b/i], ["k24", /\bk24\b/i], ["citizen", /\bcitizen tv\b/i],
  ["ktn", /\bktn\b/i], ["tv47", /\btv\s?47\b/i], ["kbc", /\bkbc\b/i],
  ["kameme", /\bkameme\b/i], ["inooro", /\binooro\b/i],
];
// International broadcasters, kept in display order (BBC and CNN first).
const INTL_STATIONS = [
  ["bbc", /\bbbc news\b|\bbbc world news\b/i], ["cnn", /\bcnn\b/i], ["sky", /\bsky news\b/i],
  ["aljazeera", /\bal jazeera (english|news)\b/i], ["dw", /\bdw (news|english)\b/i], ["france24", /\bfrance 24\b/i],
  ["bloomberg", /\bbloomberg\b/i], ["euronews", /\beuronews\b/i], ["abc", /\babc news\b/i],
  ["nbc", /\bnbc news\b/i], ["cbs", /\bcbs news\b/i], ["reuters", /\breuters\b/i],
  ["cnbc", /\bcnbc\b/i], ["nhk", /\bnhk world\b/i], ["cna", /\b(cna|channel newsasia)\b/i],
  ["trt", /\btrt world\b/i], ["africanews", /\bafricanews\b/i], ["sabc", /\bsabc news\b/i],
];

function stationName(item) {
  const text = `${item.snippet?.channelTitle || ""} ${item.snippet?.title || ""}`;
  const match = STATIONS.find(([, pattern]) => pattern.test(text));
  if (!match) return "";
  return ({ ntv: "NTV Kenya", k24: "K24 TV", citizen: "Citizen TV", ktn: "KTN News", tv47: "TV47", kbc: "KBC", kameme: "Kameme TV", inooro: "Inooro TV" })[match[0]];
}

async function searchLive(query, regionCode = "KE") {
  const key = youtubeKey();
  if (!key) throw new HttpError(503, "YouTube Data API is not configured for this environment.");
  if (await youtubeQuotaExhausted()) throw new HttpError(503, "Live TV is temporarily unavailable. Please try again shortly.");
  if (await youtubeCooling()) throw new HttpError(503, "Live TV is temporarily unavailable. Please try again shortly.");
  await reserveYoutubeUnits(100);
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  const params = { part: "snippet", type: "video", eventType: "live", videoEmbeddable: "true", maxResults: "50", order: "relevance", q: query, key };
  if (regionCode) params.regionCode = regionCode;
  url.search = new URLSearchParams(params);
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (response.ok) {
      const body = await response.json();
      return (body.items || []).filter((item) => item?.id?.videoId && item?.snippet?.liveBroadcastContent === "live");
    }
    const detail = (await response.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    if (response.status === 403 && /quota|dailyLimit|rateLimit|limit exceeded/i.test(detail)) await blockYoutubeQuotaForToday();
    else if (response.status === 429) await youtubeCooling(30); // Google is throttling: back off, the cache covers us
    if (attempt === 0 && (response.status === 429 || response.status >= 500)) { await new Promise((resolve) => setTimeout(resolve, 250)); continue; }
    throw new HttpError(response.status, "Live TV is temporarily unavailable. Please try again shortly.");
  }
  throw new HttpError(502, "Live TV is temporarily unavailable. Please try again shortly.");
}

// The international row stays English: regional feeds such as CNBC Arabia or euronews Persian are skipped.
const LOCALIZED = /(arabia|العربية|فارسی|espanol|español|deutsch|francais|français|portugues|português|brasil|hindi|indonesia|turkce|türkçe|urdu|বাংলা)/i;
const localizedChannel = (text) => LOCALIZED.test(text) || /[\u0590-\u08FF\u0900-\u0DFF\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/.test(text);
const intlStation = (item) => {
  const text = `${item.snippet?.channelTitle || ""} ${item.snippet?.title || ""}`;
  const key = INTL_STATIONS.find(([, pattern]) => pattern.test(text))?.[0];
  if (!key) return "";
  return localizedChannel(text) ? "localized" : key;
};

function asChannel(item, category = "", { international = false } = {}) {
  const snippet = item.snippet || {};
  const videoId = String(item.id.videoId);
  const station = international ? "" : stationName(item);
  return {
    k: "ch1", id: videoId,     title: international ? snippet.channelTitle || snippet.title || "Live stream" : station || snippet.title || snippet.channelTitle || "Live stream",
    broadcastTitle: snippet.title || "", channelTitle: snippet.channelTitle || "YouTube live", station: international ? snippet.channelTitle || "" : station,
    country: international ? "" : "ke", type: "live", live: true, status: "live", category, ...(international ? { international: true } : {}),
    poster: snippet.thumbnails?.maxres?.url || snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
    media: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`, p: "youtube",
  };
}

export async function GET(request) {
  const forced = new URL(request.url).searchParams.get("refresh") === "1";
  const cached = await readCache();
  if (!forced && cached?.value && cached.expires > Date.now()) return json(cached.value, 200, "public, s-maxage=90, stale-while-revalidate=180");
  if (!youtubeKey()) return json({ error: "YouTube Data API is not configured for this environment." }, 503);
  try {
    const settled = await Promise.allSettled([searchLive(LIVE_QUERY, "KE"), searchLive(INTL_QUERY, "")]);
    const complete = settled.every((outcome) => outcome.status === "fulfilled");
    const results = settled.flatMap((outcome) => (outcome.status === "fulfilled" ? outcome.value : []));
    if (!results.length) throw settled[0].reason || new HttpError(502, "Live TV is temporarily unavailable. Please try again shortly.");
    const stationMap = new Map();
    const intlMap = new Map();
    const categoryMap = new Map(CATEGORIES.map((category) => [category.id, []]));
    for (const item of results) {
      const station = stationName(item);
      if (station) {
        if (!stationMap.has(station)) stationMap.set(station, asChannel(item, "Kenyan TV"));
        continue;
      }
      const intl = intlStation(item);
      if (intl === "localized") continue;
      if (intl) {
        if (!intlMap.has(intl)) intlMap.set(intl, asChannel(item, "International", { international: true }));
        continue;
      }
      const text = `${item.snippet?.title || ""} ${item.snippet?.description || ""} ${item.snippet?.channelTitle || ""}`;
      const category = CATEGORIES.find((entry) => entry.match?.test(text)) || CATEGORIES.at(-1);
      categoryMap.get(category.id).push(asChannel(item, category.title));
    }
    const stations = [...stationMap.values()];
    const international = INTL_STATIONS.map(([id]) => intlMap.get(id)).filter(Boolean);
    const categories = CATEGORIES.map((category) => ({
      ...category,
      items: [...new Map(categoryMap.get(category.id).map((item) => [item.id, item])).values()].slice(0, 18),
    })).filter((category) => category.items.length);
    const result = { stations, international, categories, updatedAt: new Date().toISOString() };
    if (complete) {
      await writeCache(result);
      return json(result, 200, "public, s-maxage=90, stale-while-revalidate=180");
    }
    // One of the two searches failed: never cache a half answer, and keep the rows we already had.
    if (cached?.value) {
      return json({
        ...cached.value, updatedAt: result.updatedAt,
        stations: result.stations.length ? result.stations : cached.value.stations || [],
        international: result.international.length ? result.international : cached.value.international || [],
        categories: result.categories.length ? result.categories : cached.value.categories || [],
      }, 200, "public, s-maxage=60, stale-while-revalidate=180");
    }
    return json(result, 200, "public, s-maxage=30, stale-while-revalidate=120");
  } catch (error) {
    // Keep showing the last good line-up rather than an error card while Google throttles us.
    if (cached?.value) return json(cached.value, 200, "public, s-maxage=30, stale-while-revalidate=180");
    const status = error.status || 502;
    return status >= 500 || [401, 403, 429].includes(status) ? unavailable(status) : json({ error: error.message }, status);
  }
}
