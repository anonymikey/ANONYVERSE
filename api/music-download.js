import { json, fail, findKey, findUrl, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";

const FORMATS = new Map([["mp3", "music-download-mp3"], ["mp4", "music-download-mp4"], ["m4a", "music-download-audio"], ["webm", "music-download-audio"]]);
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
  if (!url) throw new HttpError(502, "The upstream returned no downloadable media URL");
  const declared = findKey(r, ["format", "ext", "extension", "mimeType"]);
  const format = declared ? ext(declared) : (/(video|mp4)/i.test(url) ? "mp4" : "bin");
  const title = findKey(r, ["title", "name"]) || "ANONYVERSE Music";
  const thumbnail = findKey(r, ["thumbnail", "cover", "image"]);
  return { url, format, title, thumbnail };
}

async function probe(url) {
  let u;
  try { u = new URL(url); } catch { throw new HttpError(502, "The upstream returned an invalid media URL"); }
  if (u.protocol !== "https:") throw new HttpError(502, "The upstream returned a non-HTTPS media URL");
  let response;
  try { response = await fetch(u, { headers: { Range: "bytes=0-1", "User-Agent": "Mozilla/5.0 (compatible; ANONYVERSE/1.0)" }, signal: AbortSignal.timeout(7000), redirect: "follow", cache: "no-store" }); }
  catch (e) { throw new HttpError(502, `Download probe failed: ${e.message}`); }
  const type = response.headers.get("content-type") || "";
  try { await response.body?.cancel(); } catch {}
  if (response.status === 403 && /(^|\.)googlevideo\.com$/i.test(u.hostname)) return false;
  if (!response.ok) throw new HttpError(502, `Download media is unavailable (${response.status})`);
  if (/json|html|text\/plain/i.test(type)) throw new HttpError(502, "The upstream returned an error document instead of media");
  return true;
}

function responseFor(media, requestedFormat, provider, probed) {
  const actual = ext(media.format);
  return {
    url: media.url, format: actual, requestedFormat,
    filename: `${cleanName(media.title)}.${actual}`, title: media.title, thumbnail: media.thumbnail || null,
    validation: probed ? "media-probe-ok" : "signed-media-url", downloadable: probed,
    progress: { stage: "ready", percent: 100, byteProgress: false },
    note: !probed ? "The upstream returned an IP-bound media URL that this browser cannot download directly. No blank download tab was opened." : actual !== requestedFormat ? `The upstream returned ${actual.toUpperCase()} for the requested ${requestedFormat.toUpperCase()} format; no unverified conversion was applied.` : "",
  };
}

export async function GET(request) {
  if (limited(request, 30)) return json({ error: "Too many download requests. Please wait a moment." }, 429);
  const params = new URL(request.url).searchParams;
  const requestedFormat = String(params.get("format") || "mp3").toLowerCase();
  const daveOp = FORMATS.get(requestedFormat);
  if (!daveOp) return json({ error: "Unsupported format. Choose MP3, M4A, MP4, or WEBM." }, 400);
  const videoId = params.get("videoId") || params.get("url");
  let S;
  try {
    if (!videoId) throw new HttpError(400, "A verified YouTube URL is required; XCasper direct music downloads are not currently available");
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
