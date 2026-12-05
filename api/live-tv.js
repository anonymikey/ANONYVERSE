import { json, HttpError } from "./_lib.js";

const CACHE_MS = 3 * 60 * 1000;
const youtubeKey = () => (process.env.YOUTUBE_API_KEY || "").trim().replace(/^['"]|['"]$/g, "");
const cache = globalThis.__anvLiveTvCache ||= { value: null, expires: 0 };
const LIVE_QUERY = '"NTV Kenya live" | "K24 TV live" | "Citizen TV Kenya live" | "KTN News Kenya live" | "TV47 Kenya live" | "KBC Kenya live" | "Kameme TV live" | "Inooro TV live" | "Kenya news live" | "Kenya sports live" | "Kenya gospel live" | "Kenya music live"';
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

function stationName(item) {
  const text = `${item.snippet?.channelTitle || ""} ${item.snippet?.title || ""}`;
  const match = STATIONS.find(([, pattern]) => pattern.test(text));
  if (!match) return "";
  return ({ ntv: "NTV Kenya", k24: "K24 TV", citizen: "Citizen TV", ktn: "KTN News", tv47: "TV47", kbc: "KBC", kameme: "Kameme TV", inooro: "Inooro TV" })[match[0]];
}

async function searchLive(query) {
  const key = youtubeKey();
  if (!key) throw new HttpError(503, "YouTube Data API is not configured for this environment.");
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    part: "snippet", type: "video", eventType: "live", regionCode: "KE",
    videoEmbeddable: "true", maxResults: "50", order: "relevance", q: query, key,
  });
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw new HttpError(response.status, "Live TV is temporarily unavailable. Please try again shortly.");
  const body = await response.json();
  return (body.items || []).filter((item) => item?.id?.videoId && item?.snippet?.liveBroadcastContent === "live");
}

function asChannel(item, category = "") {
  const snippet = item.snippet || {};
  const videoId = String(item.id.videoId);
  return {
    k: "ch1", id: videoId,     title: stationName(item) || snippet.title || snippet.channelTitle || "Live stream",
    broadcastTitle: snippet.title || "", channelTitle: snippet.channelTitle || "YouTube live", station: stationName(item),
    country: "ke", type: "live", live: true, status: "live", category,
    poster: snippet.thumbnails?.maxres?.url || snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
    media: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`, p: "youtube",
  };
}

export async function GET(request) {
  if (cache.value && cache.expires > Date.now() && new URL(request.url).searchParams.get("refresh") !== "1") {
    return json(cache.value, 200, "public, s-maxage=90, stale-while-revalidate=180");
  }
  if (!youtubeKey()) return json({ error: "YouTube Data API is not configured for this environment." }, 503);
  try {
    const results = await searchLive(LIVE_QUERY);
    const stationMap = new Map();
    const categoryMap = new Map(CATEGORIES.map((category) => [category.id, []]));
    for (const item of results) {
      const station = stationName(item);
      if (station) {
        if (!stationMap.has(station)) stationMap.set(station, asChannel(item, "Kenyan TV"));
        continue;
      }
      const text = `${item.snippet?.title || ""} ${item.snippet?.description || ""} ${item.snippet?.channelTitle || ""}`;
      const category = CATEGORIES.find((entry) => entry.match?.test(text)) || CATEGORIES.at(-1);
      categoryMap.get(category.id).push(asChannel(item, category.title));
    }
    const stations = [...stationMap.values()];
    const categories = CATEGORIES.map((category) => ({
      ...category,
      items: [...new Map(categoryMap.get(category.id).map((item) => [item.id, item])).values()].slice(0, 18),
    })).filter((category) => category.items.length);
    const result = { stations, categories, updatedAt: new Date().toISOString() };
    cache.value = result;
    cache.expires = Date.now() + CACHE_MS;
    return json(result, 200, "public, s-maxage=90, stale-while-revalidate=180");
  } catch (error) {
    if (cache.value) return json(cache.value, 200, "public, s-maxage=30, stale-while-revalidate=180");
    const status = error.status || 502;
    return json({ error: status >= 500 || [401, 403, 429].includes(status) ? "Live TV is temporarily unavailable. Please try again shortly." : error.message }, status);
  }
}
