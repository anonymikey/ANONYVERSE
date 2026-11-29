import { json, fail, findKey, findUrl, limited, HttpError, pickList } from "./_lib.js";
import { session } from "./_router.js";

const FORMATS = new Map([["mp3", "music-download-mp3"], ["mp4", "music-download-mp4"], ["m4a", "music-download-audio"], ["webm", "music-download-audio"]]);
const X_OP = "music-download-xcasper";
const cleanName = (s) => String(s || "ANONYVERSE Music").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "ANONYVERSE Music";
const ext = (s) => String(s || "").toLowerCase().replace(/^\./, "").replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";

function youtubeUrl(value) {
  const s = String(value || "").trim();
  if (/^[A-Za-z0-9_-]{6,20}$/.test(s)) return `https://youtu.be/${s}`;
  let u;
  try { u = new URL(s); } catch { throw new HttpError(400, "A valid YouTube track is required"); }
  if (u.protocol !== "https:" || !/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) throw new HttpError(400, "Only YouTube music downloads are supported");
  return u.toString();
}

export function resultOf(data) {
  const r = data?.result ?? data?.data ?? data;
  const url = findUrl(r, /download|stream|audio|video|media|source|^url$|^link$/i);
  if (!url) throw new HttpError(502, "Provider returned no downloadable media URL");
  const declared = findKey(r, ["format", "ext", "extension", "mimeType"]);
  const format = declared ? ext(declared) : (/(video|mp4)/i.test(url) ? "mp4" : "bin");
  const title = findKey(r, ["title", "name"]) || "ANONYVERSE Music";
  const thumbnail = findKey(r, ["thumbnail", "cover", "image"]);
  return { url, format, title, thumbnail };
}

async function probe(url) {
  let u;
  try { u = new URL(url); } catch { throw new HttpError(502, "Provider returned an invalid media URL"); }
  if (u.protocol !== "https:") throw new HttpError(502, "Provider returned a non-HTTPS media URL");
  let response;
  try { response = await fetch(u, { headers: { Range: "bytes=0-1", "User-Agent": "Mozilla/5.0 (compatible; ANONYVERSE/1.0)" }, signal: AbortSignal.timeout(7000), redirect: "follow", cache: "no-store" }); }
  catch (e) { throw new HttpError(502, `Download probe failed: ${e.message}`); }
  const type = response.headers.get("content-type") || "";
  try { await response.body?.cancel(); } catch {}
  if (response.status === 403 && /(^|\.)googlevideo\.com$/i.test(u.hostname)) return false;
  if (!response.ok) throw new HttpError(502, `Download media is unavailable (${response.status})`);
  if (/json|html|text\/plain/i.test(type)) throw new HttpError(502, "Provider returned an error document instead of media");
  return true;
}

function responseFor(media, requestedFormat, provider, probed) {
  const actual = ext(media.format);
  return {
    url: media.url, format: actual, requestedFormat,
    filename: `${cleanName(media.title)}.${actual}`, title: media.title, thumbnail: media.thumbnail || null,
    provider, validation: probed ? "media-probe-ok" : "signed-provider-url", downloadable: probed,
    progress: { stage: "ready", percent: 100, byteProgress: false },
    note: !probed ? "The provider returned an IP-bound upstream media URL that this browser cannot download directly. No blank download tab was opened." : actual !== requestedFormat ? `Provider returned ${actual.toUpperCase()} for the requested ${requestedFormat.toUpperCase()} format; no unverified conversion was applied.` : "",
  };
}

async function tryXcasper(request, title, subjectId, requestedFormat) {
  let searchSession, downloadSession;
  try {
    let id = subjectId;
    if (!id && title) {
      searchSession = await session(request, "music", "music-search", { prefer: "xcasper" });
      const p = searchSession.list.find((x) => x.id === "xcasper");
      if (!p) throw new HttpError(503, "XCasper Music search is not available");
      const data = await searchSession.call(p, "music-search", { q: title, page: 1 });
      const items = pickList(data).filter((x) => x && (x.subjectId || x.id));
      const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const exact = items.find((x) => norm(x.title || x.name) === norm(title));
      id = String((exact || items[0])?.subjectId || (exact || items[0])?.id || "");
      if (!id) throw new HttpError(502, "XCasper found no matching Music item");
    }
    if (!id) throw new HttpError(400, "A Music item is required for XCasper download");
    downloadSession = await session(request, "music", X_OP, { prefer: "xcasper" });
    const p = downloadSession.list.find((x) => x.id === "xcasper");
    if (!p) throw new HttpError(503, "XCasper Music download is not mapped");
    const data = await downloadSession.call(p, X_OP, { id });
    if (data?.success !== true) throw new HttpError(502, "XCasper reported an unsuccessful Music download");
    const media = resultOf(data), probed = await probe(media.url);
    return responseFor(media, requestedFormat, "xcasper", probed);
  } finally {
    await searchSession?.done();
    await downloadSession?.done();
  }
}

export async function GET(request) {
  if (limited(request, 30)) return json({ error: "Too many download requests. Please wait a moment." }, 429);
  const params = new URL(request.url).searchParams;
  const requestedFormat = String(params.get("format") || "mp3").toLowerCase();
  const daveOp = FORMATS.get(requestedFormat);
  if (!daveOp) return json({ error: "Unsupported format. Choose MP3, M4A, MP4, or WEBM." }, 400);
  const providerHint = String(params.get("provider") || "").toLowerCase();
  const title = String(params.get("title") || "").slice(0, 160);
  const subjectId = String(params.get("subjectId") || "").trim();
  const videoId = params.get("videoId") || params.get("url");
  let last, S;
  try {
    if (providerHint === "xcasper" || title) {
      try { return json(await tryXcasper(request, title, subjectId, requestedFormat)); } catch (e) { last = e; }
    }
    if (!videoId) throw last || new HttpError(400, "A YouTube URL or Music item is required");
    const url = youtubeUrl(videoId);
    S = await session(request, "music", daveOp, { prefer: "davetech" });
    for (const provider of S.list) {
      try {
        if (provider.id !== "davetech") throw new HttpError(502, `${provider.id}: downloader is not verified for YouTube URLs`);
        const data = await S.call(provider, daveOp, { url });
        if (data?.status !== true) throw new HttpError(502, "Dave Tech reported an unsuccessful download");
        const media = resultOf(data), probed = await probe(media.url), response = responseFor(media, requestedFormat, provider.id, probed);
        if (!probed) response.note = "Dave Tech returned an IP-bound Googlevideo URL that this browser cannot download directly. No blank download tab was opened; playback remains available through Video mode.";
        return json(response);
      } catch (e) { last = e; }
    }
    throw last || new HttpError(502, "No verified Music downloader is available");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
