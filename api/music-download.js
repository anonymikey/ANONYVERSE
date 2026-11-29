import { json, fail, findKey, findUrl, limited, HttpError } from "./_lib.js";
import { session } from "./_router.js";

const FORMATS = new Map([
  ["mp3", "music-download-mp3"],
  ["mp4", "music-download-mp4"],
  ["m4a", "music-download-audio"],
  ["webm", "music-download-audio"],
]);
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
  if (!url) throw new HttpError(502, "Dave Tech returned no downloadable media URL");
  const declared = findKey(r, ["format", "ext", "extension", "mimeType"]);
  const format = declared ? ext(declared) : (/(video|mp4)/i.test(url) ? "mp4" : "bin");
  const title = findKey(r, ["title", "name"]) || "ANONYVERSE Music";
  const thumbnail = findKey(r, ["thumbnail", "cover", "image"]);
  return { url, format, title, thumbnail };
}

async function probe(url) {
  let u;
  try { u = new URL(url); } catch { throw new HttpError(502, "Dave Tech returned an invalid media URL"); }
  if (u.protocol !== "https:") throw new HttpError(502, "Dave Tech returned a non-HTTPS media URL");
  let response;
  try {
    response = await fetch(u, { headers: { Range: "bytes=0-1", "User-Agent": "Mozilla/5.0 (compatible; ANONYVERSE/1.0)" }, signal: AbortSignal.timeout(7000), redirect: "follow", cache: "no-store" });
  } catch (e) { throw new HttpError(502, `Download probe failed: ${e.message}`); }
  const type = response.headers.get("content-type") || "";
  try { await response.body?.cancel(); } catch {}
  // Dave Tech can return Googlevideo URLs signed to its own egress IP. A probe from
  // ANONYVERSE may therefore receive 403 even though the provider returned a valid
  // signed media URL for the browser to open.
  if (response.status === 403 && /(^|\.)googlevideo\.com$/i.test(u.hostname)) return false;
  if (!response.ok) throw new HttpError(502, `Download media is unavailable (${response.status})`);
  if (/json|html|text\/plain/i.test(type)) throw new HttpError(502, "Provider returned an error document instead of media");
  return true;
}

export async function GET(request) {
  if (limited(request, 30)) return json({ error: "Too many download requests. Please wait a moment." }, 429);
  const params = new URL(request.url).searchParams;
  const format = String(params.get("format") || "mp3").toLowerCase();
  const op = FORMATS.get(format);
  if (!op) return json({ error: "Unsupported format. Choose MP3, M4A, MP4, or WEBM." }, 400);
  let S;
  try {
    const url = youtubeUrl(params.get("videoId") || params.get("url"));
    S = await session(request, "music", op, { prefer: "davetech" });
    let last;
    for (const provider of S.list) {
      try {
        const data = await S.call(provider, op, { url });
        if (provider.id !== "davetech") throw new HttpError(502, `${provider.id}: downloader is not verified`);
        if (data?.status !== true) throw new HttpError(502, "Dave Tech reported an unsuccessful download");
        const media = resultOf(data);
        const probed = await probe(media.url);
        const actual = ext(media.format);
        return json({
          url: media.url,
          format: actual,
          requestedFormat: format,
          filename: `${cleanName(media.title)}.${actual}`,
          title: media.title,
          thumbnail: media.thumbnail || null,
          provider: provider.id,
          validation: probed ? "media-probe-ok" : "signed-provider-url",
          downloadable: probed,
          progress: { stage: "ready", percent: 100, byteProgress: false },
          note: !probed ? "Dave Tech returned an IP-bound Googlevideo URL that this browser cannot download directly. Playback remains available through Video mode; no blank download tab was opened." : actual !== format ? `Dave Tech returned ${actual.toUpperCase()} for the requested ${format.toUpperCase()} format; no unverified conversion was applied.` : "",
        });
      } catch (e) { last = e; }
    }
    throw last || new HttpError(502, "No verified music downloader is available");
  } catch (e) { return fail(e); } finally { await S?.done(); }
}
