(() => {
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mediaType = (u) => /\.m3u8(?:\?|#|$)/i.test(u) ? "hls" : "file";
const cssUrl = (u) => `url("${encodeURI(u).replace(/["\\()']/g, (c) => "%" + c.charCodeAt(0).toString(16))}")`;
const api = async (path, params = {}) => {
  const r = await fetch(path + "?" + new URLSearchParams(params));
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.status);
  return d;
};

const memo = new Map();
const getBrowse = (p) => { const k = JSON.stringify(p), m = memo.get(k); if (m && Date.now() - m.t < 60000) return m.p; const pr = api("/api/browse", p); memo.set(k, { t: Date.now(), p: pr }); pr.catch(() => memo.delete(k)); return pr; };
const RM = matchMedia("(prefers-reduced-motion: reduce)");
let heroT;

/* ---------- Icons ---------- */
const P = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  series: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 2l4 4 4-4"/>',
  anime: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  live: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
  sports: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  list: '<path d="M6 3h12v18l-6-4-6 4z"/>', music: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zm16 0a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2zM12 20h3"/>', docs: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12l5 5 9-10"/>', play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4L4 9"/><path d="M4 4v5h5M4 13a8 8 0 0 0 14.5 4L20 15"/><path d="M20 20v-5h-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
};
const ico = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const TG = (s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>`;

/* ---------- Shell ---------- */
const NAV = [["home", "Home", "home"], ["movies", "Movies", "film"], ["series", "Shows", "series"], ["anime", "Anime", "anime"], ["live", "Live TV", "live"], ["sports", "Live Sports", "sports"], ["music", "Music", "music"], ["list", "My List", "list"]];
$("#nav").innerHTML = NAV.map(([id, l, i]) => `<a href="#${id}" data-r="${id}">${ico(i)}<span class="lbl">${l}</span></a>`).join("");
$("#sfoot").innerHTML = [
  ["/docs", "Documentation", ico("docs")], ["https://t.me/ANONYMIKEY", "Developer on Telegram", TG()],
  ["https://t.me/anonymiketech1", "Telegram channel", TG()], ["https://www.anonymiketech.space/", "Our website", ico("globe")],
].map(([h, l, i]) => `<a href="${h}" ${h.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}>${i}<span class="lbl">${l}</span></a>`).join("");
$("#searchIco").innerHTML = ico("search", 18); $("#qx").innerHTML = ico("x", 16); $("#dclose").innerHTML = ico("x", 20);
const q = $("#q"), view = $("#view");
const toast = (m) => { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2200); };
let splashDone = false;
const hideSplash = () => { if (splashDone) return; splashDone = true; $("#splash").classList.add("off"); setTimeout(() => $("#splash").remove(), 700); };
setTimeout(hideSplash, 5000);

/* ---------- Watchlist ---------- */
const WL = {
  all() { try { return JSON.parse(localStorage.getItem("anv:wl") || "[]"); } catch { return []; } },
  has(it) { return this.all().some((x) => x.k === it.k && x.id === it.id); },
  toggle(it) {
    const a = this.all(), i = a.findIndex((x) => x.k === it.k && x.id === it.id);
    if (i >= 0) a.splice(i, 1); else a.unshift({ k: it.k, id: it.id, title: it.title, p: it.p, poster: it.poster, type: it.type, year: it.year, slug: it.slug, country: it.country, media: it.media, sub: it.sub, status: it.status });
    try { localStorage.setItem("anv:wl", JSON.stringify(a)); } catch { toast("Storage is blocked in this browser"); }
    return i < 0;
  },
};
const wlBtn = (it, after) => {
  const b = document.createElement("button"); b.className = "wl";
  const paint = () => { const on = WL.has(it); b.classList.toggle("on", on); b.innerHTML = ico(on ? "check" : "plus", 18); b.setAttribute("aria-label", (on ? "Remove from" : "Add to") + " My List: " + it.title); b.title = on ? "In My List" : "Add to My List"; };
  b.onclick = (e) => { e.stopPropagation(); toast(WL.toggle(it) ? "Added to My List" : "Removed from My List"); paint(); after?.(); };
  paint(); return b;
};
const ML = {
  all() { return lsGet("anv:music", []); },
  has(it) { return this.all().some((x) => x.k === "audio" && x.id === it.id); },
  toggle(it) { const a = this.all(), i = a.findIndex((x) => x.id === it.id); if (i >= 0) a.splice(i, 1); else a.unshift({ ...it }); lsSet("anv:music", a.slice(0, 200)); return i < 0; },
};
const MQ = {
  all() { return lsGet("anv:music-queue", []); },
  set(a) { lsSet("anv:music-queue", a.slice(0, 80)); },
  add(it) { const a = this.all().filter((x) => x.id !== it.id); a.push({ ...it }); this.set(a); return a.length; },
  remove(id) { this.set(this.all().filter((x) => x.id !== id)); },
};
const musicSaveBtn = (it, after) => {
  const b = document.createElement("button"); b.className = "wl music-save";
  const paint = () => { const on = ML.has(it); b.classList.toggle("on", on); b.innerHTML = ico(on ? "check" : "plus", 18); b.setAttribute("aria-label", (on ? "Remove from" : "Save to") + " My Music: " + it.title); b.title = on ? "Saved to My Music" : "Save to My Music"; };
  b.onclick = (e) => { e.stopPropagation(); toast(ML.toggle(it) ? "Saved to My Music" : "Removed from My Music"); paint(); after?.(); }; paint(); return b;
};
const queueBtn = (it) => { const b = document.createElement("button"); b.className = "wl music-queue"; b.innerHTML = ico("plus", 16); b.title = "Add to queue"; b.setAttribute("aria-label", "Add " + it.title + " to queue"); b.onclick = (e) => { e.stopPropagation(); toast(`Added to queue · ${MQ.add(it)} track${MQ.all().length === 1 ? "" : "s"}`); }; return b; };

/* ---------- Continue watching, search history, recently viewed ---------- */
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const featureUses = (key) => lsGet("anv:feature-uses", {})[key] || 0;
const featureUse = (key) => { if (!key) return; const all = lsGet("anv:feature-uses", {}); all[key] = Math.min(5, (all[key] || 0) + 1); lsSet("anv:feature-uses", all); };
const featureBadge = (key) => key && featureUses(key) < 5 ? '<span class="new-badge">NEW</span>' : "";
const CW = { all: () => lsGet("anv:cw", []), set: (a) => lsSet("anv:cw", a.slice(0, 12)) };
const RV = { all: () => lsGet("anv:rv", []), add(it) { const a = this.all().filter((x) => !(x.k === it.k && x.id === it.id)); a.unshift({ k: it.k, id: it.id, title: it.title }); lsSet("anv:rv", a.slice(0, 10)); } };
let lastRec = "";
const SH = {
  all: () => lsGet("anv:s", {}),
  save(o) { const e = Object.entries(o); if (e.length > 60) { e.sort((a, b) => b[1].c - a[1].c || b[1].t - a[1].t); o = Object.fromEntries(e.slice(0, 40)); } lsSet("anv:s", o); },
  rec(term) { // count a search; collapse partial typing ("ave" then "avengers") into one
    term = String(term).toLowerCase().trim().replace(/\s+/g, " "); if (term.length < 3) return;
    const o = this.all();
    if (lastRec && lastRec !== term && term.startsWith(lastRec) && o[lastRec] && --o[lastRec].c <= 0) delete o[lastRec];
    const e = o[term] || { c: 0, t: 0 }; e.c++; e.t = Date.now(); o[term] = e; lastRec = term; this.save(o);
  },
  top(n) { return Object.entries(this.all()).sort((a, b) => b[1].c - a[1].c || b[1].t - a[1].t).slice(0, n).map(([t, v]) => ({ t, c: v.c })); },
  recent(n) { return Object.entries(this.all()).sort((a, b) => b[1].t - a[1].t).slice(0, n).map(([t, v]) => ({ t, c: v.c })); },
  clear() { try { localStorage.removeItem("anv:s"); } catch {} },
};
const rmBtn = (it) => {
  const b = document.createElement("button"); b.className = "wl"; b.innerHTML = ico("x", 16); b.setAttribute("aria-label", "Remove from Continue watching: " + it.title); b.title = "Remove";
  b.onclick = (e) => { e.stopPropagation(); CW.set(CW.all().filter((x) => !(x.k === it.k && x.id === it.id))); const c = b.closest(".card"), sec = c?.closest("section"); c?.remove(); if (sec && !sec.querySelector(".card")) sec.remove(); };
  return b;
};

/* ---------- Cards & rows ---------- */
const isSeriesT = (it) => it.k === "title" && /series|tv|^2$/i.test(it.type || "");
const isMedia = (it) => it.k === "title" || it.k === "anime" || it.k === "audio";
const art = (it, cls = "art") => {
  const ph = () => { const d = document.createElement("div"); d.className = "ph"; d.textContent = it.title; return d; };
  if (!it.poster) return ph();
  const i = new Image(); i.className = cls; i.loading = "lazy"; i.alt = ""; i.referrerPolicy = "no-referrer"; i.src = it.poster; i.onerror = () => i.replaceWith(ph()); return i;
};
const sportDate = (it) => { const raw = it?.startTime, n = Number(raw); const d = raw && Number.isFinite(n) && n ? new Date(n < 100000000000 ? n * 1000 : n) : new Date(raw || ""); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); };
const sportWhen = (it) => { const raw = it?.startTime, n = Number(raw); const d = raw && Number.isFinite(n) && n ? new Date(n < 100000000000 ? n * 1000 : n) : new Date(raw || ""); return Number.isNaN(d.getTime()) ? "" : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
// Only a real fixture that has not kicked off yet counts as "not started" — never a highlight, replay or finished game.
const sportStartMs = (value) => { const numeric = Number(value); if (numeric) return numeric < 100000000000 ? numeric * 1000 : numeric; return Date.parse(value) || 0; };
const sportNotStarted = (it) => {
  if (!it || it.k !== "sport" || it.live || it.highlight) return false;
  const status = String(it.status || "");
  if (/ended|finish|complete|in.?progress|ongoing/i.test(status)) return false;
  return sportStartMs(it.startTime) > Date.now() || /not.?start|scheduled|upcoming/i.test(status);
};
const sportScore = (it) => sportNotStarted(it) ? "" : it.score && (it.score.home !== null || it.score.away !== null) ? `${it.score.home ?? "–"} - ${it.score.away ?? "–"}` : "";
const sportStatusLabel = (it) => { const status = String(it?.status || ""); if (it?.live || /live|in.?progress|ongoing|match.?ing/i.test(status)) return "LIVE NOW"; if (/not.?start|scheduled|upcoming/i.test(status)) return "UPCOMING"; if (/ended|finish|complete|full.?time|final/i.test(status)) return "FULL TIME"; return status ? status.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toUpperCase() : it?.score ? "FINAL" : "SCHEDULED"; };
const sub = (it) => it.k === "title" ? [it.year, isSeriesT(it) ? "Show" : "Movie"].filter(Boolean).join(" · ") : it.k === "anime" ? "Anime" : it.k === "audio" ? [it.artist, "Music"].filter(Boolean).join(" · ") : it.k === "sport" ? [it.sub, sportStatusLabel(it), sportScore(it), sportWhen(it)].filter(Boolean).join(" · ") : it.k === "ch1" || it.k === "ch2" ? [it.channelTitle, it.category, "Live now"].filter(Boolean).join(" · ") : (it.country ? it.country.toUpperCase() + " · " : "") + "Live TV";
let sportsHighlightState = { items: [], autoplay: true, muted: true };
const openSportHighlight = (it) => {
  const queue = sportsHighlightState.items.filter((item) => item.id !== it.id);
  openPlayer(it, { sportsAutoPlay: sportsHighlightState.autoplay, sportsMuted: sportsHighlightState.muted, sportsQueue: queue });
};
/* A live broadcast serves one stable playlist, so resolve it before the tap: the card warms it on hover or
   focus, the match centre warms it on open, and the preconnect below opens the TLS connection to its host. */
const warmed = new Map();
function preconnect(url) {
  let u; try { u = new URL(url, location.href); } catch { return; }
  if (u.protocol !== "https:" || u.origin === location.origin || document.querySelector(`link[data-preconnect="${u.origin}"]`)) return;
  ["preconnect", "dns-prefetch"].forEach((rel) => { const link = document.createElement("link"); link.rel = rel; link.href = u.origin; link.dataset.preconnect = u.origin; if (rel === "preconnect") link.crossOrigin = "anonymous"; document.head.append(link); });
}
function warmLiveStream(it) {
  if (!it || it.k !== "sport" || !it.live || it.highlight || !it.id) return;
  const seen = warmed.get(it.id);
  if (seen && Date.now() - seen < 20000) return;
  warmed.set(it.id, Date.now());
  api("/api/play", { k: "sport", id: it.id, p: it.p || "", live: "1", sportType: it.sportType || "football", date: sportDate(it) })
    .then((s) => { if (s?.url) preconnect(s.url); }).catch(() => {});
}
// A live game starts playing on one tap; the player's Match centre button opens the details instead.
const open = (it) => it.k === "audio" ? openPlayer(it) : isMedia(it) ? openDetail(it) : it.k === "sport" && it.highlight && it.media ? openSportHighlight(it) : it.k === "sport" && !it.live ? openSportDetail(it) : openPlayer(it);
function card(it, onWL) {
  const c = document.createElement("div"); c.className = "card " + (isMedia(it) ? "p" : "l") + (it.k === "audio" ? " audio" : ""); c.tabIndex = 0; c.setAttribute("role", "button"); c.setAttribute("aria-label", it.title);
  if (it.k === "sport" && it.highlight) { const a = document.createElement("div"); a.className = "sport-highlight-art"; a.innerHTML = `${it.poster ? `<img src="${esc(it.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<span>${ico("play", 24)}</span>`; c.append(a); }
  else if (it.k === "sport") { const a = document.createElement("div"); a.className = "sport-art"; a.innerHTML = `${it.homeArt ? `<img src="${esc(it.homeArt)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<span>VS</span>${it.awayArt ? `<img src="${esc(it.awayArt)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}`; c.append(a); } else c.append(art(it));
  if (it.k === "sport") { const s = document.createElement("div"); s.className = "sport-score"; s.innerHTML = `<b>${esc(sportScore(it) || "VS")}</b><small>${esc(sportStatusLabel(it))}</small>`; c.append(s); }
  const pl = document.createElement("div"); pl.className = "play"; pl.innerHTML = `<span>${ico("play", 22)}</span>`; c.append(pl);
  if (it.k === "ch1" || it.k === "ch2" || it.live || (it.k === "sport" && /live|progress|ongoing|play/i.test(it.status))) { const l = document.createElement("span"); l.className = "live"; l.textContent = "LIVE"; c.append(l); }
  if (it.k === "audio") c.append(musicSaveBtn(it, () => onWL?.(c)), queueBtn(it));
  else c.append(it.resume ? rmBtn(it) : wlBtn(it, () => onWL?.(c)));
  if (it.pct) { const pb = document.createElement("div"); pb.className = "pbar"; pb.innerHTML = `<i style="width:${Math.round(it.pct)}%"></i>`; c.append(pb); }
  const cap = document.createElement("div"); cap.className = "cap"; cap.innerHTML = `<b>${esc(it.title)}</b><span>${esc(it.resume?.label || sub(it))}</span>`; c.append(cap);
  c.onclick = () => (it.resume ? openPlayer(it, it.resume) : open(it)); c.onkeydown = (e) => { if (e.key === "Enter") open(it); };
  if (it.k === "sport" && it.live && !it.highlight) { c.addEventListener("pointerenter", () => warmLiveStream(it), { passive: true }); c.addEventListener("focus", () => warmLiveStream(it)); }
  return c;
}
const sks = (n) => '<div class="sk"></div>'.repeat(n);
function autoScroll(row, dir) { // dir 1: content drifts left, -1: drifts right. Bounces at the ends.
  if (RM.matches) return;
  row.style.scrollSnapType = "none";
  const max = () => row.scrollWidth - row.clientWidth;
  if (dir < 0) row.scrollLeft = max();
  let pos = null, paused = false, vis = false, last = 0, d = dir, resume;
  const stop = () => { paused = true; clearTimeout(resume); }, go = () => { clearTimeout(resume); resume = setTimeout(() => { paused = false; pos = null; }, 2500); };
  ["pointerenter", "pointerdown", "focusin", "touchstart", "wheel"].forEach((ev) => row.addEventListener(ev, stop, { passive: true }));
  ["pointerleave", "touchend", "focusout"].forEach((ev) => row.addEventListener(ev, go, { passive: true }));
  new IntersectionObserver(([e]) => (vis = e.isIntersecting)).observe(row);
  const tick = (t) => {
    if (!row.isConnected) return;
    if (vis && !paused && !document.hidden && max() > 0) {
      if (pos === null) pos = row.scrollLeft;
      pos += d * 0.045 * (Math.min(50, t - last) || 16); // about 45px per second
      const m = max(); if (pos >= m) { pos = m; d = -1; } else if (pos <= 0) { pos = 0; d = 1; }
      row.scrollLeft = pos;
    }
    last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function mkRow(title, params, o = {}) {
  const s = document.createElement("section"); s.className = "sec";
  s.innerHTML = `<h3>${esc(title)}</h3><div class="rowwrap"><button class="arr l" aria-label="Scroll left">${ico("left")}</button><div class="row">${sks(8)}</div><button class="arr r" aria-label="Scroll right">${ico("right")}</button></div>`;
  const row = s.querySelector(".row");
  s.querySelector(".l").onclick = () => row.scrollBy({ left: -row.clientWidth * 0.8, behavior: "smooth" });
  s.querySelector(".r").onclick = () => row.scrollBy({ left: row.clientWidth * 0.8, behavior: "smooth" });
  const fill = (items, d) => {
    if (o.filter) items = items.filter(o.filter);
    row.innerHTML = ""; if (!items.length) { s.remove(); return; }
    items.forEach((i) => row.append(card(i)));
    o.onItems?.(items, d); if (o.auto) autoScroll(row, o.auto);
  };
  const load = () => {
    row.innerHTML = sks(8);
    getBrowse(params).then((d) => fill(d.items, d)).catch((e) => {
      if (o.optional) { s.remove(); return; }
      row.innerHTML = `<p class="msg">Couldn’t load this row (${esc(e.message)}). <button class="chip" type="button">Retry</button></p>`; row.querySelector("button").onclick = load;
    }).finally(hideSplash);
  };
  if (o.items) fill(o.items); else load();
  return s;
}

/* ---------- Views ---------- */
function startHero(hero, list) {
  hero.innerHTML = `<button class="hnav l" aria-label="Previous slide">${ico("left")}</button><button class="hnav r" aria-label="Next slide">${ico("right")}</button><div class="dots"></div>`;
  const dots = hero.querySelector(".dots"), slides = []; let idx = 0, paused = false, vis = true, x0 = null;
  list.forEach((it, i) => {
    const sl = document.createElement("div"); sl.className = "slide"; sl.style.setProperty("--art", cssUrl(it.poster));
    sl.innerHTML = `<img src="${esc(it.poster)}" alt="" referrerpolicy="no-referrer"><span class="tag">${esc(it.tag)}</span><h2>${esc(it.title)}</h2><div class="meta"><span class="pill">${esc(sub(it))}</span>${it.rating ? `<span class="pill">★ ${esc(it.rating)}</span>` : ""}</div><div class="actions"></div>`;
    const a = sl.querySelector(".actions");
    const play = document.createElement("button"); play.className = "btn"; play.innerHTML = ico("play", 18) + " Play"; play.onclick = () => (isSeriesT(it) ? openDetail(it) : openPlayer(it));
    const more = document.createElement("button"); more.className = "btn ghost"; more.innerHTML = ico("info", 18) + " More info"; more.onclick = () => openDetail(it);
    const w = wlBtn(it); w.style.cssText = "position:static;width:44px;height:44px"; a.append(play, more, w);
    hero.insertBefore(sl, dots.previousElementSibling && dots); slides.push(sl);
    const d = document.createElement("button"); d.setAttribute("aria-label", "Show slide " + (i + 1)); d.onclick = () => go(i); dots.append(d);
  });
  const go = (n) => { idx = (n + slides.length) % slides.length; slides.forEach((x, i) => { x.classList.toggle("on", i === idx); x.setAttribute("aria-hidden", i !== idx); }); [...dots.children].forEach((d, i) => d.setAttribute("aria-current", i === idx)); };
  hero.querySelector(".l").onclick = () => go(idx - 1); hero.querySelector(".r").onclick = () => go(idx + 1); go(0);
  if (!RM.matches) heroT = setInterval(() => { if (!paused && vis && !document.hidden) go(idx + 1); }, 6000);
  ["pointerenter", "focusin"].forEach((ev) => hero.addEventListener(ev, () => (paused = true)));
  ["pointerleave", "focusout"].forEach((ev) => hero.addEventListener(ev, () => (paused = false)));
  new IntersectionObserver(([e]) => (vis = e.isIntersecting)).observe(hero);
  hero.addEventListener("pointerdown", (e) => (x0 = e.clientX));
  hero.addEventListener("pointerup", (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(idx + (dx < 0 ? 1 : -1)); });
}
function addLiveSportsTicker(root) {
  const s = document.createElement("section"); s.className = "live-ticker"; s.setAttribute("aria-label", "Live sports now");
  s.innerHTML = `<div class="live-ticker-head"><div><span class="live-pulse">LIVE</span><h3>Sports happening now</h3></div><div class="live-ticker-actions"><a href="#sports" class="chip">View all sports</a><button class="live-ticker-close" type="button" aria-label="Dismiss live sports banner" title="Dismiss">×</button></div></div><div class="live-ticker-track"><span class="msg">Checking live scores…</span></div>`;
  const track = s.querySelector(".live-ticker-track"), dismissed = new Set(lsGet("anv:live-ticker-dismissed", [])); let shown = new Set(), ready = false;
  const paint = (d) => {
    const upcoming = d?.fallback === "upcoming";
    const items = (d.items || []).filter((x) => upcoming ? !/ended|finish|complete/i.test(x.status || "") : x.live);
    const fresh = items.filter((x) => !dismissed.has(x.id));
    if (!fresh.length) { if (!ready) s.hidden = true; return; }
    ready = true; shown = new Set(fresh.map((x) => x.id)); s.hidden = false; track.innerHTML = "";
    s.querySelector(".live-pulse").textContent = upcoming ? "NEXT" : "LIVE";
    s.querySelector("h3").textContent = upcoming ? "Kicking off soon" : "Sports happening now";
    s.setAttribute("aria-label", upcoming ? "Upcoming sports" : "Live sports now");
    fresh.slice(0, 12).forEach((it) => { const b = document.createElement("button"); b.className = "live-ticker-match"; b.type = "button"; b.innerHTML = `${it.poster ? `<img src="${esc(it.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<span><b>${esc(it.title)}</b><small>${esc(sub(it))}</small></span>`; b.onclick = () => openSportDetail(it); track.append(b); });
    autoScroll(track, 1);
  };
  s.querySelector(".live-ticker-close").onclick = () => { shown.forEach((id) => dismissed.add(id)); lsSet("anv:live-ticker-dismissed", [...dismissed].slice(-100)); s.hidden = true; };
  root.append(s);
  const poll = () => { if (!root.isConnected) return; getBrowse({ s: "sports-live" }).then(paint).catch(() => {}); };
  poll(); const timer = setInterval(poll, 30000); s.addEventListener("DOMNodeRemoved", () => clearInterval(timer), { once: true });
}
function viewHome(root) {
  root.innerHTML = `<section class="hero" id="hero" aria-roledescription="carousel" aria-label="Latest releases"><div class="dsk" style="margin:2rem;width:50%"></div></section>`;
  const hero = $("#hero");
  Promise.allSettled([getBrowse({ s: "latest-movies" }), getBrowse({ s: "latest-series" }), getBrowse({ s: "trending" })]).then(([m, sr, t]) => {
    const pick = (r, n) => (r.value?.items || []).filter((i) => i.poster).slice(0, n);
    const a = pick(m, 4), b = pick(sr, 4); let list = [];
    for (let i = 0; i < 4; i++) { if (a[i]) list.push({ ...a[i], tag: "NEW · LATEST MOVIE" }); if (b[i]) list.push({ ...b[i], tag: "NEW · LATEST SHOW" }); }
    if (list.length < 3) list = list.concat(pick(t, 5).map((i) => ({ ...i, tag: "TRENDING" })));
    if (!list.length) { hero.remove(); return; }
    startHero(hero, list);
  }).finally(hideSplash);
  addLiveSportsTicker(root);
  const add = (...a) => root.append(mkRow(...a));
  const cw = CW.all().map((x) => ({ k: x.k, id: x.id, p: x.p, title: x.title, poster: x.poster, type: x.type, year: x.year, slug: x.slug, pct: x.dur ? Math.min(100, (x.pos / x.dur) * 100) : 0, resume: { se: x.se, ep: x.ep, max: x.max, label: x.label, type: x.audio } }));
  if (cw.length) add("Continue watching", null, { items: cw });
  add("Latest movies", { s: "latest-movies" }, { auto: -1 });
  add("Latest shows", { s: "latest-series" }, { auto: 1 });
  const top = SH.top(8);
  if (top.length) {
    const sec = document.createElement("section"); sec.className = "sec"; sec.innerHTML = `<h3>Your most searched</h3><div class="tabs" style="padding:0"></div>`;
    top.forEach(({ t, c }) => { const b = document.createElement("button"); b.className = "chip"; b.innerHTML = `${ico("search", 14)}<span>${esc(t)}</span><small>×${c}</small>`; b.onclick = () => { q.value = t; SH.rec(t); runSearch(); }; sec.lastChild.append(b); });
    root.append(sec);
  }
  top.slice(0, 2).forEach(({ t }) => add(`Because you searched “${t}”`, { q: t }, { optional: 1 }));
  add("Trending now", { s: "trending" });
  const liveSports = mkRow("Live sports now", { s: "sports-live" }, { optional: 1, onItems: (items, d) => { if (d?.fallback === "upcoming") liveSports.querySelector("h3").textContent = "Kicking off soon"; } });
  root.append(liveSports);
  const liveTvHome = document.createElement("section"); liveTvHome.className = "sec"; liveTvHome.innerHTML = `<h3>Live TV now</h3><div class="rowwrap"><button class="arr l" aria-label="Scroll left">${ico("left")}</button><div class="row">${sks(8)}</div><button class="arr r" aria-label="Scroll right">${ico("right")}</button></div>`; const liveTvHomeRow = liveTvHome.querySelector(".row"); root.append(liveTvHome); api("/api/live-tv").then((d) => { const items = [...(d.stations || []), ...(d.international || []), ...(d.categories || []).flatMap((c) => c.items || [])].slice(0, 18); if (!items.length) { liveTvHome.remove(); return; } liveTvHomeRow.innerHTML = ""; items.forEach((i) => liveTvHomeRow.append(card(i))); liveTvHome.querySelector(".l").onclick = () => liveTvHomeRow.scrollBy({ left: -liveTvHomeRow.clientWidth * 0.8, behavior: "smooth" }); liveTvHome.querySelector(".r").onclick = () => liveTvHomeRow.scrollBy({ left: liveTvHomeRow.clientWidth * 0.8, behavior: "smooth" }); }).catch(() => liveTvHome.remove());
  add("Popular movies", { s: "popular-movies" });
  add("Popular shows", { s: "popular-series" });
  const rv = RV.all()[0];
  if (rv) { const w = rv.title.split(/\s+/).slice(0, 2).join(" "); if (w.length >= 3) add(`Because you watched ${rv.title}`, { q: w }, { optional: 1, filter: (i) => i.id !== rv.id }); }
  add("Coming soon", { s: "upcoming" }, { optional: 1 });
}

const VIEWS = {
  movies: { t: "Movies", tabs: [["Popular", { s: "popular-movies" }], ["Latest", { s: "latest-movies" }], ["Upcoming", { s: "upcoming" }]], chips: ["genres", "genre", "Genres"], paged: 1 },
  series: { t: "Shows", tabs: [["Popular", { s: "popular-series" }], ["Latest", { s: "latest-series" }]], chips: ["categories", "category", "Categories"], paged: 1 },
  anime: { t: "Anime", tabs: ["One Piece", "Naruto", "Bleach", "Jujutsu Kaisen", "Demon Slayer", "Attack on Titan", "Dragon Ball", "Black Clover", "Solo Leveling"].map((n) => [n, { anime: n }]) },
  live: { t: "Live TV", tabs: [["Kenya", { s: "tv-ke" }]], chips: ["countries", "country", "More countries"] },
  sports: { t: "Live Sports", tabs: [["Live now", { s: "sports-live" }], ["Upcoming", { s: "sports-today" }], ["Replays", { s: "sports-replays" }, "sports-replays"], ["Highlights", { s: "sports-highlights" }, "sports-highlights"]] },
  music: { t: "Music", tabs: [["Tems", { s: "music-search", q: "Tems" }], ["Afrobeats", { s: "music-search", q: "Afrobeats" }], ["Amapiano", { s: "music-search", q: "Amapiano" }]] },
};
function viewLiveTV(root) {
  const categoryLinks = ["News & Current Affairs", "Sport, Live", "Faith & Worship", "Music & Culture"];
  root.innerHTML = `<section class="live-tv-hero"><div class="live-tv-copy"><span class="live-tv-eyebrow"><i></i> KENYA · LIVE NOW</span><h2>Live television,<br><em>all in one place.</em></h2><p>Broadcasts happening right now, curated from Kenyan channels and the wider live community.</p></div><button class="live-tv-refresh" id="liveTVRefresh" type="button" aria-label="Refresh live television">${ico("refresh", 18)}<span>Refresh streams</span></button><div class="live-tv-orbit" aria-hidden="true">${ico("live", 78)}<span>ON AIR</span></div></section><nav class="live-tv-categories" aria-label="Browse live TV categories">${categoryLinks.map((label, i) => `<a href="#tv-category-${["news", "sports", "faith", "music"][i]}">${esc(label)}</a>`).join("")}</nav><section class="sec live-tv-stations" aria-labelledby="liveTVStationsTitle"><div class="live-tv-section-head"><div><span class="live-tv-kicker">THE FRONT ROW</span><h3 id="liveTVStationsTitle">Kenyan TV stations</h3><p>NTV, K24, Citizen, KTN and more when they&apos;re live.</p></div><span class="live-tv-count" id="liveTVCount">FINDING LIVE CHANNELS</span></div><div class="grid land" id="liveTVStations">${sks(5)}</div><p class="msg" id="liveTVStationsMsg" role="status"></p></section><section class="sec live-tv-stations" id="liveTVInternational" aria-labelledby="liveTVIntlTitle" hidden><div class="live-tv-section-head"><div><span class="live-tv-kicker">WORLDWIDE</span><h3 id="liveTVIntlTitle">International live</h3><p>BBC, CNN, Sky News and more world broadcasters when they are live.</p></div><span class="live-tv-count" id="liveTVIntlCount"></span></div><div class="grid land" id="liveTVIntlGrid"></div></section><div id="liveTVCategories"></div>`;
  const stationGrid = $("#liveTVStations"), stationMsg = $("#liveTVStationsMsg"), categoryRoot = $("#liveTVCategories"), count = $("#liveTVCount"), refresh = $("#liveTVRefresh");
  const intlSection = $("#liveTVInternational"), intlGrid = $("#liveTVIntlGrid"), intlCount = $("#liveTVIntlCount");
  let request = 0;
  const paint = (items, target) => { target.innerHTML = ""; items.forEach((item, index) => { const node = card(item); node.style.setProperty("--tv-index", index); target.append(node); }); };
  const load = async (force = false) => {
    const id = ++request;
    refresh.disabled = true; refresh.classList.add("is-loading"); count.textContent = "UPDATING LIVE STREAMS";
    stationGrid.innerHTML = sks(5); stationMsg.textContent = ""; categoryRoot.innerHTML = "";
    intlSection.hidden = true; intlGrid.innerHTML = ""; intlCount.textContent = "";
    try {
      const data = await api("/api/live-tv", force ? { refresh: "1" } : {});
      if (id !== request) return;
      const stations = data.stations || [];
      paint(stations, stationGrid);
      count.textContent = `${stations.length} STATION${stations.length === 1 ? "" : "S"} LIVE`;
      if (!stations.length) stationMsg.textContent = "No featured Kenyan station is live right now. Browse the other broadcasts below.";
      const international = data.international || [];
      intlSection.hidden = !international.length;
      intlCount.textContent = international.length ? `${international.length} LIVE` : "";
      paint(international, intlGrid);
      (data.categories || []).forEach((category) => {
        const section = document.createElement("section"); section.className = "sec live-tv-category"; section.id = `tv-category-${category.id}`;
        section.innerHTML = `<div class="live-tv-section-head"><div><span class="live-tv-kicker">LIVE · CURATED</span><h3>${esc(category.title)}</h3></div><span class="live-tv-count">${category.items.length} STREAM${category.items.length === 1 ? "" : "S"}</span></div><div class="row" role="list" aria-label="${esc(category.title)} live streams"></div>`;
        paint(category.items, section.querySelector(".row")); categoryRoot.append(section);
      });
      if (!categoryRoot.children.length) stationMsg.textContent = stations.length ? "More live categories will appear as broadcasts start." : "No matching live broadcasts were found. Try refreshing in a moment.";
    } catch (error) {
      if (id === request) { stationGrid.innerHTML = ""; intlSection.hidden = true; intlGrid.innerHTML = ""; count.textContent = "LIVE FEED UNAVAILABLE"; stationMsg.innerHTML = `Couldn’t load live streams. ${esc(error.message || "Please try again shortly.")} <button class="chip" type="button" id="liveTVRetry">Try again</button>`; $("#liveTVRetry").onclick = () => load(true); }
    } finally {
      if (id === request) { refresh.disabled = false; refresh.classList.remove("is-loading"); }
    }
  };
  refresh.onclick = () => load(true);
  load();
}

function viewMusic(root) {
  root.innerHTML = `<section class="music-head"><div><span class="tag">YOUR SOUND</span><h2>Music, uninterrupted.</h2><p>Search tracks, save them to My Music, build a queue, and keep listening while you move around ANONYVERSE.</p></div><form id="musicSearch" class="music-search"><input name="q" type="search" value="Tems" placeholder="Search songs or artists" aria-label="Search music"><button class="btn red" type="submit">Search</button></form></section><div class="tabs music-tabs"><button class="chip" data-mode="discover" aria-pressed="true">Discover</button><button class="chip" data-mode="saved">My Music</button><button class="chip" data-mode="queue">Queue <small id="queueCount"></small></button></div><section class="sec"><h3 id="musicTitle">Discover</h3><div class="grid" id="musicGrid"><p class="msg">Loading music…</p></div></section><section class="sec" id="musicRelated" hidden><h3 id="musicRelatedTitle">More from this artist</h3><div class="row"></div></section>`;
  const grid = $("#musicGrid"), title = $("#musicTitle"), related = $("#musicRelated"), relatedRow = related.querySelector(".row"), form = $("#musicSearch"), count = $("#queueCount");
  let mode = "discover", seq = 0;
  const updateCount = () => { count.textContent = MQ.all().length ? `· ${MQ.all().length}` : ""; };
  const paint = (items, heading) => { grid.innerHTML = ""; title.textContent = heading; if (!items.length) { grid.innerHTML = `<p class="msg">No tracks here yet. Search for an artist or song to start.</p>`; return; } items.forEach((it) => grid.append(card(it))); };
  const load = async (query = "Tems") => {
    const n = ++seq; grid.innerHTML = sks(12); related.hidden = true;
    try {
      const d = await getBrowse({ s: "music-search", q: query, page: 1 }); if (n !== seq) return; const items = d.items || [];
      paint(items, `Results for “${query}”`);
      const artist = items.find((x) => x.artist)?.artist;
      if (artist && artist.toLowerCase() !== query.toLowerCase()) { const more = await getBrowse({ s: "music-search", q: artist, page: 1 }); if (n !== seq) return; const rs = (more.items || []).filter((x) => !items.some((i) => i.id === x.id)).slice(0, 12); if (rs.length) { related.hidden = false; $("#musicRelatedTitle").textContent = `More from ${artist}`; rs.forEach((it) => relatedRow.append(card(it))); } }
    } catch (e) { if (n === seq) grid.innerHTML = `<p class="msg">Couldn’t load music (${esc(e.message)}).</p>`; }
  };
  const activate = (next) => { mode = next; document.querySelectorAll(".music-tabs .chip").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode)); if (mode === "saved") { related.hidden = true; paint(ML.all(), "My Music"); } else if (mode === "queue") { related.hidden = true; paint(MQ.all(), "Up next"); } else load(form.q.value.trim() || "Tems"); updateCount(); };
  form.onsubmit = (e) => { e.preventDefault(); mode = "discover"; activate("discover"); };
  root.querySelectorAll(".music-tabs .chip").forEach((b) => b.onclick = () => activate(b.dataset.mode));
  updateCount(); load();
}
function viewSports(root) {
  root.innerHTML = `<section class="sports-discovery"><div><span class="tag">MATCH CENTRE</span><h2>Official football moments</h2><p>Highlights and replays from league broadcasters and verified club channels, with the story around every match.</p></div><form class="sports-search" id="sportsSearch"><input name="q" type="search" placeholder="Search teams, games or leagues" aria-label="Search sports games"><button class="btn red" type="submit">Search</button></form></section><div class="tabs sports-tabs" id="sportsTabs"></div><section class="sec"><div class="sports-feed-heading"><div><span class="tag">LATEST MATCHES</span><h3 id="sportsHeading">Latest official highlights</h3></div><div class="highlight-options"><label><input id="sportsAutoPlay" type="checkbox" checked> Autoplay next</label><label><input id="sportsMuted" type="checkbox" checked> Muted</label></div></div><div class="grid land" id="sportsGrid"></div><p class="msg" id="sportsMsg"></p><button class="btn ghost sports-older" id="sportsOlder" hidden>Load older results</button></section><section class="sports-rail sports-rail-top" aria-label="Trending football and latest highlights"><div class="rail-heading"><span class="tag">LATEST GAMES</span><h3>Most recent match highlights</h3><div class="rail-controls"><button type="button" aria-label="Scroll latest match highlights left" data-rail="sportsTopTrack" data-direction="-1">←</button><button type="button" aria-label="Scroll latest match highlights right" data-rail="sportsTopTrack" data-direction="1">→</button></div></div><div class="rail-window"><div class="rail-track rail-left" id="sportsTopTrack" tabindex="0" role="region" aria-label="Latest match highlights"></div></div></section><section class="sports-rail sports-rail-bottom"><div class="rail-heading"><span class="tag">JUST IN</span><h3>Latest highlights and replays</h3><div class="rail-controls"><button type="button" aria-label="Scroll latest highlights and replays left" data-rail="sportsBottomTrack" data-direction="-1">←</button><button type="button" aria-label="Scroll latest highlights and replays right" data-rail="sportsBottomTrack" data-direction="1">→</button></div></div><div class="rail-window"><div class="rail-track rail-right" id="sportsBottomTrack" tabindex="0" role="region" aria-label="Latest highlights and replays"></div></div></section><section class="sec" id="previousSports"><h3>More official match moments</h3><div class="row" id="previousSportsRow"></div></section><section class="sports-support" id="sportsSupport"><div class="support-heading"><span class="tag">THE FULL STORY</span><h3>Reactions, interviews and analysis</h3><p>Hear from the clubs, managers and official football channels after the final whistle.</p></div><div class="support-grid"><article class="support-section"><h4>Post-match interviews</h4><div class="row" id="sportsInterviews"></div><p class="msg" id="sportsInterviewsMsg"></p></article><article class="support-section"><h4>Reactions and analysis</h4><div class="row" id="sportsReactions"></div><p class="msg" id="sportsReactionsMsg"></p></article></div></section>`;
  root.insertAdjacentHTML("beforeend", `<section class="sports-data-explorer" aria-labelledby="sportsDataTitle"><div class="sports-data-intro"><span class="tag">FOOTBALL DATA</span><h3 id="sportsDataTitle">Explore the football database</h3><p>Browse competitions, teams, players, coaches, fixtures, results, standings, scorers, videos and news.</p></div><form class="sports-data-form" id="sportsDataForm"><label>Data type<select id="sportsDataOp"><option value="goal-countries">Countries</option><option value="goal-country-detail">Country profile</option><option value="goal-country-leagues">Country leagues</option><option value="goal-leagues">Leagues</option><option value="goal-league-detail">League profile</option><option value="goal-teams">Teams</option><option value="goal-players">Players by team</option><option value="goal-coaches">Coaches</option><option value="goal-player-search">Players</option><option value="goal-coach-search">Coaches</option><option value="goal-results-today">Today’s results</option><option value="goal-results-yesterday">Yesterday’s results</option><option value="goal-results-high-scoring">High-scoring results</option><option value="goal-results-stats">Results summary</option><option value="goal-results">Recent results</option><option value="goal-news">Football news</option><option value="goal-videos">Recent highlights</option><option value="goal-standings">League standings</option><option value="goal-standings-home">Home standings</option><option value="goal-standings-away">Away standings</option><option value="goal-standings-form">Form table</option><option value="goal-standings-zones">Promotion and relegation zones</option><option value="goal-league-scorers">League top scorers</option><option value="goal-league-teams">League teams</option><option value="goal-league-fixtures">League fixtures</option><option value="goal-team-detail">Team profile</option><option value="goal-team-players">Team squad</option><option value="goal-team-fixtures">Team fixtures</option><option value="goal-team-results">Team results</option><option value="goal-team-stats">Team statistics</option><option value="goal-team-upcoming">Team upcoming fixtures</option><option value="goal-player-detail">Player profile</option><option value="goal-player-stats">Player statistics</option><option value="goal-player-compare">Compare players</option><option value="goal-player-top">Top players by stat</option><option value="goal-coach-detail">Coach profile</option><option value="goal-coach-country">Coaches by country</option><option value="goal-coach-team">Team coach</option><option value="goal-fixtures-date">Fixtures by date</option><option value="goal-results-date">Results by date</option><option value="goal-results-league">Results by league</option><option value="goal-results-team">Results by team</option><option value="goal-videos-match">Match highlights</option><option value="goal-videos-league">League highlights</option><option value="goal-videos-date">Highlights by date</option><option value="goal-news-team">Team news</option><option value="goal-news-league">League news</option><option value="goal-news-match">Match news</option></select></label><label>Search term, date or ID<input id="sportsDataQuery" type="search" placeholder="e.g. Premier League, team ID, 2026-12-04" autocomplete="off"></label><button class="btn red" type="submit">Load data</button></form><div class="sports-data-output" id="sportsDataOutput" aria-live="polite"><p class="msg">Choose a data type to explore GOAL API’s football coverage.</p></div></section>`);
  const dataForm = $("#sportsDataForm"), dataOp = $("#sportsDataOp"), dataQuery = $("#sportsDataQuery"), dataOutput = $("#sportsDataOutput");
  dataForm.onsubmit = async (event) => {
    event.preventDefault();
    const op = dataOp.value, value = dataQuery.value.trim(), noValue = new Set(["goal-countries", "goal-fixtures", "goal-results-stats", "goal-results-today", "goal-results-yesterday", "goal-results-high-scoring", "goal-results", "goal-news", "goal-videos"]);
    dataOutput.innerHTML = `<div class="sport-loading"><i></i><i></i><i></i><span>Loading football data…</span></div>`;
    try {
      const params = { op, page: 1, limit: 20 };
      if (!noValue.has(op)) params.id = value;
      if (["goal-leagues", "goal-teams", "goal-player-search", "goal-coach-search", "goal-coaches"].includes(op)) params.q = value;
      if (op === "goal-coach-country") params.country = value;
      if (op === "goal-players") params.teamId = value;
      if (op === "goal-fixtures" && /^\d{4}-\d{2}-\d{2}$/.test(value)) { params.from = value; params.to = value; }
      if (["goal-fixtures-date", "goal-results-date", "goal-videos-date"].includes(op)) params.date = value;
      if (op === "goal-player-top") params.stat = value || "goals";
      if (op === "goal-player-compare") params.ids = value;
      const result = await api("/api/sports-detail", params);
      dataOutput.innerHTML = sportPayloadView(result.data, "");
    } catch (error) { dataOutput.innerHTML = `<p class="msg">Couldn’t load this dataset (${esc(error.message)}). Please try again shortly.</p>`; }
  };
  const grid = $("#sportsGrid"), msg = $("#sportsMsg"), previous = $("#previousSports"), previousRow = $("#previousSportsRow"), form = $("#sportsSearch"), tabs = $("#sportsTabs"), support = $("#sportsSupport"), topRail = $(".sports-rail-top"), bottomRail = $(".sports-rail-bottom"), topTrack = $("#sportsTopTrack"), bottomTrack = $("#sportsBottomTrack"), older = $("#sportsOlder");
  const supportRows = { interviews: $("#sportsInterviews"), reactions: $("#sportsReactions") }, supportMsgs = { interviews: $("#sportsInterviewsMsg"), reactions: $("#sportsReactionsMsg") };
  root.querySelectorAll(".rail-controls button").forEach((button) => button.addEventListener("click", () => {
    const track = document.getElementById(button.dataset.rail);
    track?.scrollBy({ left: Number(button.dataset.direction) * Math.max(track.clientWidth * 0.8, 240), behavior: "smooth" });
  }));
  [topTrack, bottomTrack].forEach((track) => track.addEventListener("wheel", (event) => {
    if (track.scrollWidth <= track.clientWidth) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta) { event.preventDefault(); track.scrollLeft += delta; }
  }, { passive: false }));
  let mode = "highlights", query = "", seq = 0, all = [], previousItems = [], nextPageToken = "";
  const autoplayControl = $("#sportsAutoPlay"), mutedControl = $("#sportsMuted");
  sportsHighlightState = { items: [], autoplay: autoplayControl.checked, muted: mutedControl.checked };
  autoplayControl.onchange = () => { sportsHighlightState.autoplay = autoplayControl.checked; };
  mutedControl.onchange = () => { sportsHighlightState.muted = mutedControl.checked; };
  const unique = (items) => { const seen = new Set(); return items.filter((x) => { const k = `${x.id}|${x.title}`; if (!x.id || seen.has(k)) return false; seen.add(k); return true; }); };
  const matches = (it) => (mode === "highlights" || mode === "replays") || !query || `${it.title} ${it.sub} ${it.homeTeam} ${it.awayTeam} ${it.sportType}`.toLowerCase().includes(query);
  const renderRails = (items) => {
    const ranked = unique(items); // the server already ranks highlights: official, extended and big matches first
    const make = (track, values) => { track.innerHTML = ""; if (!values.length) { track.innerHTML = `<span class="rail-empty">No additional recent highlights available.</span>`; return; } values.forEach((it) => { const node = card(it); node.classList.add("rail-card"); track.append(node); }); };
    make(topTrack, ranked.slice(0, 8)); make(bottomTrack, ranked.slice(8, 16));
  };
  const paint = () => {
    const source = unique(all).filter(matches), old = unique(previousItems).filter(matches);
    sportsHighlightState.items = source;

    grid.innerHTML = ""; source.forEach((it) => grid.append(card(it)));
    msg.textContent = source.length ? "" : `No ${mode === "replays" ? "replays" : mode === "live" ? "live games" : mode === "upcoming" ? "upcoming games" : mode === "results" ? "results" : "highlights"} found${query ? ` for “${query}”` : " yet"}. Try another team or league.`;
    previousRow.innerHTML = ""; old.slice(0, 12).forEach((it) => previousRow.append(card(it)));
    previous.hidden = !old.length || mode !== "highlights";
    if (mode === "live") warmLiveStream(source[0]);
  };
  const loadSupport = async () => {
    if (mode === "live" || mode === "upcoming" || mode === "results") { support.hidden = true; return; }
    support.hidden = false;
    Object.values(supportRows).forEach((row) => { row.innerHTML = sks(4); });
    Object.values(supportMsgs).forEach((node) => { node.textContent = ""; });
    const q = query || "football";
    const [interviews, reactions] = await Promise.allSettled([
      getBrowse({ s: "sports-youtube-support", q: `${q} post match interview`, page: 1 }),
      getBrowse({ s: "sports-youtube-support", q: `${q} reaction analysis`, page: 1 }),
    ]);
    [["interviews", interviews], ["reactions", reactions]].forEach(([key, result]) => {
      const items = result.status === "fulfilled" ? unique(result.value.items || []).slice(0, 8) : [];
      supportRows[key].innerHTML = "";
      items.forEach((it) => supportRows[key].append(card(it)));
      supportMsgs[key].textContent = items.length ? "" : key === "interviews" ? "No official post-match interviews available yet." : "No official reactions or analysis available yet.";
    });
  };
  const load = async (olderPage = false) => {
    const token = ++seq; if (!olderPage) { grid.innerHTML = sks(10); msg.textContent = ""; previous.hidden = true; nextPageToken = ""; } older.disabled = true;
    try {
      const requests = mode === "highlights"
        ? [getBrowse({ s: "sports-highlights", q: query, page: 1, pageToken: olderPage ? nextPageToken : "" })]
        : mode === "replays" ? [getBrowse({ s: "sports-replays", q: query, page: 1, pageToken: olderPage ? nextPageToken : "" })]
        : [getBrowse({ s: mode === "live" ? "sports-live" : mode === "results" ? "sports-results-today" : "sports-today" })];
      const results = await Promise.allSettled(requests); if (token !== seq) return;
      const lists = results.filter((r) => r.status === "fulfilled").map((r) => r.value.items || []);
      const response = results.find((r) => r.status === "fulfilled")?.value || {};
      const liveFallback = mode === "live" && response.fallback === "upcoming";
      nextPageToken = response.nextPageToken || "";
      all = olderPage ? unique([...all, ...(lists[0] || [])]) : unique(lists[0] || []);
      previousItems = mode === "highlights" ? all.slice(12) : [];
      if (mode === "replays") all = unique(lists.flat());
      // Highlights keep the server's ranking (official, extended and big matches first) instead of upload time.
      if (mode === "highlights") all = all.filter((item) => item.highlight && item.media && item.poster);
      if (mode === "live") all = all.filter((it) => it.live || liveFallback);
      if (mode === "upcoming") all = all.filter((it) => !it.live && !/ended|finish|complete/i.test(it.status || ""));
      if (mode === "results") all = all.filter((it) => /finish|ended|complete/i.test(it.status || "") || it.score?.home != null || it.score?.away != null);
      const showRails = mode === "highlights" || mode === "replays";
      topRail.hidden = bottomRail.hidden = !showRails;
      if (showRails) renderRails(all);
      older.hidden = !showRails || !nextPageToken;
      $("#sportsHeading").textContent = mode === "replays" ? "Recent official full-match replays" : mode === "live" ? (liveFallback ? "Next up · nothing live right now" : "Live now") : mode === "upcoming" ? "Upcoming games" : mode === "results" ? "Latest results" : query ? `Official highlights matching “${query}”` : "Latest official highlights";
      paint();
      if (!olderPage) await loadSupport();
    } catch (e) { if (token === seq) { grid.innerHTML = ""; msg.textContent = `Couldn’t load sports (${e.message}).`; } }
    finally { hideSplash(); older.disabled = false; }
  };
  [["Live now", "live"], ["Upcoming", "upcoming"], ["Results", "results"], ["Replays", "replays", "sports-replays"], ["Highlights", "highlights", "sports-highlights"]].forEach(([label, next, feature], i) => { const b = document.createElement("button"); b.className = "chip"; b.innerHTML = `<span>${label}</span>${featureBadge(feature)}`; b.onclick = () => { featureUse(feature); mode = next; query = form.q.value.trim().toLowerCase(); [...tabs.children].forEach((x) => x.setAttribute("aria-pressed", x === b)); load(); }; b.setAttribute("aria-pressed", i === 4); tabs.append(b); });
  older.onclick = () => { if (nextPageToken) load(true); };
  form.onsubmit = (e) => { e.preventDefault(); query = form.q.value.trim().toLowerCase(); load(); };
  load();
}
function viewGrid(name, root) {
  const c = VIEWS[name]; let tab = 0, chip = null, page = 1, busy = 0; const seen = new Set();
  root.innerHTML = `<div class="tabs" id="tb"></div>${c.chips ? `<div class="tabs chips" id="cp" aria-label="${c.chips[2]}"></div>` : ""}<section class="sec"><div class="grid" id="gd"></div><p class="msg" id="gm"></p><button class="btn ghost more" id="mr" hidden>Load more</button></section>`;
  const gd = $("#gd"), gm = $("#gm"), mr = $("#mr");
  const paint = () => { [...$("#tb").children].forEach((b, i) => b.setAttribute("aria-pressed", !chip && i === tab)); [...($("#cp")?.children || [])].forEach((b) => b.setAttribute("aria-pressed", b.dataset.s === chip)); };
  c.tabs.forEach(([l, , feature], i) => { const b = document.createElement("button"); b.className = "chip"; b.innerHTML = `<span>${esc(l)}</span>${featureBadge(feature)}`; b.onclick = () => { featureUse(feature); tab = i; chip = null; paint(); load(true); }; $("#tb").append(b); });
  async function load(reset) {
    const my = ++busy; if (reset) { page = 1; seen.clear(); gd.innerHTML = sks(12); gm.textContent = ""; mr.hidden = true; }
    const p = chip ? { [c.chips[1]]: chip } : { ...c.tabs[tab][1] }; if (c.paged) p.page = page;
    try {
      const d = await api("/api/browse", p); if (my !== busy) return; if (reset) gd.innerHTML = "";
      gd.classList.toggle("land", ["sport", "ch1", "ch2"].includes(d.kind));
      const source = name === "sports" && p.s === "sports-live" ? d.items.filter((i) => i.live) : name === "sports" && p.s === "sports-today" ? d.items.filter((i) => !i.live && !/ended|finish|complete/i.test(i.status || "")) : d.items;
      const fresh = source.filter((i) => !seen.has(i.k + i.id)); fresh.forEach((i) => { seen.add(i.k + i.id); gd.append(card(i)); });
      gm.textContent = seen.size ? "" : name === "sports" ? "No matches with streams right now. Check back soon." : "Nothing here yet."; mr.hidden = !(c.paged && fresh.length >= 8);
    } catch (e) { if (my !== busy) return; if (reset) gd.innerHTML = ""; gm.textContent = `Couldn’t load (${e.message}).`; }
  }
  mr.onclick = () => { page++; load(false); };
  if (c.chips) api("/api/browse", { s: c.chips[0] }).then((d) => d.items.slice(0, 80).forEach((x) => { const b = document.createElement("button"); b.className = "chip"; b.textContent = x.name; b.dataset.s = x.slug; b.onclick = () => { chip = chip === x.slug ? null : x.slug; paint(); load(true); }; $("#cp").append(b); })).catch(() => $("#cp")?.remove());
  paint(); load(true);
}

function viewAnime(root) {
  const titles = ["One Piece", "Naruto", "Bleach", "Jujutsu Kaisen", "Demon Slayer", "Attack on Titan", "Dragon Ball", "Black Clover", "Solo Leveling", "My Hero Academia", "Tokyo Revengers", "Chainsaw Man"];
  root.innerHTML = `<section class="sec"><h2>Anime</h2><p class="msg">Browse popular and latest anime. Tap a title to open its episodes.</p></section>`;
  root.append(mkRow("Latest anime (2026)", { anime: "2026" }, { optional: 1 }));
  root.append(mkRow("Latest anime (2025)", { anime: "2025" }, { optional: 1 }));
  root.append(mkRow("Popular anime", { anime: "anime" }, { optional: 1 }));
  titles.forEach((t) => root.append(mkRow(t, { anime: t }, { optional: 1 })));
}
let qSeq = 0;
async function viewSearch(root) {
  const v = q.value.trim(), my = ++qSeq;
  if (v.length < 2) { root.innerHTML = `<div class="empty">${ico("search", 48)}<p>Type at least two letters to search.</p></div>`; return; }
  root.innerHTML = `<section class="sec"><h3>Results for “${esc(v)}”</h3><div class="grid" id="gd">${sks(10)}</div></section><div id="an"></div>`;
  const [a, b] = await Promise.allSettled([getBrowse({ q: v }), getBrowse({ anime: v })]);
  if (my !== qSeq) return;
  const gd = $("#gd"); gd.innerHTML = ""; const t = a.value?.items || [], an = b.value?.items || [];
  t.forEach((i) => gd.append(card(i)));
  if (an.length) { $("#an").innerHTML = '<section class="sec"><h3>Anime</h3><div class="grid" id="ga"></div></section>'; an.forEach((i) => $("#ga").append(card(i))); }
  if (!t.length && !an.length) gd.outerHTML = `<div class="empty">${ico("search", 48)}<p>${a.status === "rejected" ? `Search failed (${esc(a.reason.message)}).` : `No results for “${esc(v)}”. Try another spelling.`}</p></div>`;
  // related suggestions from what this user searches most
  const shown = new Set([...t, ...an].map((i) => i.id)), low = v.toLowerCase();
  const rel = SH.top(6).map((x) => x.t).find((x) => !(x.includes(low) || low.includes(x)));
  root.append(rel ? mkRow(`You may also like · because you searched “${rel}”`, { q: rel }, { filter: (i) => !shown.has(i.id), optional: 1 }) : mkRow("Trending now", { s: "trending" }, { filter: (i) => !shown.has(i.id), optional: 1 }));
}
function viewList(root = view) {
  const items = WL.all();
  if (!items.length) { root.innerHTML = `<div class="empty">${ico("list", 56)}<h3>Your list is empty</h3><p>Tap the + on any title, show, channel or match to save it here.</p></div>`; return; }
  root.innerHTML = `<section class="sec"><div class="grid" id="gd"></div></section>`;
  items.forEach((i) => $("#gd").append(card(i, (c) => { c.remove(); if (!$("#gd").children.length) viewList(); })));
}

/* ---------- Router ---------- */
let prev = "home";
const route = () => (location.hash.slice(1) || "home");
function render() {
  const r = route(), root = view; qSeq++; clearInterval(heroT);
  if (cur?.k === "audio" && pl.open && r !== "music") pl.classList.add("compact");
  document.querySelectorAll("#nav a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.r === r) || a.removeAttribute("aria-current"));
  document.querySelectorAll("#nav a[aria-current]").forEach((a) => a.setAttribute("aria-current", "page"));
  $("#title").textContent = r === "search" ? "Search" : (NAV.find((n) => n[0] === r) || ["", "Home"])[1];
  if (r !== "search" && q.value) { q.value = ""; $("#qx").hidden = true; }
  const run = () => { root.innerHTML = ""; window.scrollTo(0, 0); if (r === "search") viewSearch(root); else if (r === "list") viewList(root); else if (r === "music") viewMusic(root); else if (r === "sports") viewSports(root); else if (r === "live") viewLiveTV(root); else if (r === "anime") viewAnime(root); else if (VIEWS[r]) viewGrid(r, root); else viewHome(root); if (r !== "home") hideSplash(); };
  document.startViewTransition ? document.startViewTransition(run) : run();
}
addEventListener("hashchange", render);
const sg = $("#sg"); let qT, sT, sgi = -1;
const sgOpts = () => [...sg.querySelectorAll(".sgo")];
const hideSg = () => { sg.hidden = true; sgi = -1; };
function showSg() {
  const v = q.value.trim().toLowerCase(); let h = "";
  const row = (t, c, i) => `<button class="sgo" type="button" role="option" data-t="${esc(t)}">${ico(i, 16)}<span>${esc(t)}</span>${c ? `<small>×${c}</small>` : ""}</button>`;
  if (!v) {
    const top = SH.top(6), rec = SH.recent(5).filter((r) => !top.some((t) => t.t === r.t));
    if (top.length) h += `<div class="sgh">Your top searches</div>` + top.map((t) => row(t.t, t.c, "fire")).join("");
    if (rec.length) h += `<div class="sgh">Recent</div>` + rec.map((r) => row(r.t, 0, "clock")).join("");
    if (h) h += `<button class="sgc" type="button" data-clear>Clear search history</button>`;
  } else {
    const all = SH.all(); h = Object.keys(all).filter((t) => t.includes(v) && t !== v).sort((a, b) => all[b].c - all[a].c).slice(0, 6).map((t) => row(t, all[t].c, "clock")).join("");
  }
  sg.innerHTML = h; sg.hidden = !h; sgi = -1;
}
function runSearch() {
  clearTimeout(qT); const v = q.value.trim(); $("#qx").hidden = !v; hideSg(); if (v.length < 2) return;
  if (route() === "search") viewSearch(view); else { prev = route(); location.hash = "search"; }
}
q.addEventListener("input", () => {
  clearTimeout(qT); clearTimeout(sT); const v = q.value.trim(); $("#qx").hidden = !v; showSg();
  if (!v) { if (route() === "search") location.hash = prev; return; }
  if (v.length < 2) return;
  qT = setTimeout(runSearch, 350); sT = setTimeout(() => SH.rec(v), 1500); // counts as a real search once you pause
});
q.addEventListener("focus", showSg); q.addEventListener("blur", () => setTimeout(hideSg, 150));
sg.addEventListener("mousedown", (e) => e.preventDefault());
sg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.hasAttribute("data-clear")) { SH.clear(); showSg(); return; } q.value = b.dataset.t; SH.rec(b.dataset.t); runSearch(); });
q.addEventListener("keydown", (e) => {
  const o = sgOpts();
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && o.length) { e.preventDefault(); sgi = (sgi + (e.key === "ArrowDown" ? 1 : -1) + o.length) % o.length; o.forEach((x, i) => x.setAttribute("aria-selected", i === sgi)); }
  else if (e.key === "Enter") { e.preventDefault(); clearTimeout(sT); if (sgi >= 0 && o[sgi]) q.value = o[sgi].dataset.t; if (q.value.trim().length >= 2) SH.rec(q.value); runSearch(); }
  else if (e.key === "Escape") { if (!sg.hidden) { hideSg(); return; } q.value = ""; q.dispatchEvent(new Event("input")); q.blur(); }
});
$("#qx").onclick = () => { q.value = ""; q.dispatchEvent(new Event("input")); q.focus(); };
addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")) { e.preventDefault(); q.focus(); } });

/* ---------- Detail ---------- */
const dlg = $("#detail"), box = $("#dbox"); let dTok = 0;
$("#dclose").onclick = () => { stopTrailers(); dlg.close(); };
dlg.addEventListener("click", (e) => { if (e.target === dlg) { stopTrailers(); dlg.close(); } });
dlg.addEventListener("close", stopTrailers);
function stopTrailers() {
  box.querySelectorAll("iframe.trailer, video.trailer").forEach((el) => {
    if (el.tagName === "IFRAME") el.src = "";
    else { try { el.pause(); } catch {} el.removeAttribute("src"); try { el.load(); } catch {} }
    el.remove();
  });
}
async function openDetail(it) {
  const tok = ++dTok;
  box.innerHTML = `<div class="dhero"><div class="ph" style="width:190px">${esc(it.title)}</div><div style="flex:1"><h2>${esc(it.title)}</h2><div class="dsk" style="width:60%"></div><div class="dsk"></div><div class="dsk" style="width:85%"></div></div></div>`;
  showD(dlg); RV.add(it);
  let d = {}; try { d = await api("/api/detail", { k: it.k, id: it.id, slug: it.slug || "", p: it.p || "", title: it.title, year: it.year || "", type: it.type || "" }); } catch (e) { d = { error: e.message }; }
  if (tok === dTok && dlg.open) {
    renderDetail(it, d);
    if (!d.trailer?.url) api("/api/trailer", { title: it.title }).then((t) => {
      if (tok !== dTok || !dlg.open || !t.embed) return;
      $("#dB")?.insertAdjacentHTML("afterbegin", `<h4>Trailer</h4><iframe class="trailer" src="${esc(t.embed)}" title="${esc(t.title || it.title + " trailer")}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`);
    }).catch(() => {});
  }
}
const sportLabel = (s) => String(s ?? "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const sportScalar = (v) => v == null || typeof v === "object" ? "" : String(v);
function sportRecords(value, depth = 0) {
  if (depth > 4 || value == null) return [];
  if (Array.isArray(value)) { const rows = value.filter((x) => x && typeof x === "object" && !Array.isArray(x)); if (rows.length && Object.keys(rows[0]).filter((k) => sportScalar(rows[0][k])).length >= 2) return rows; return value.flatMap((x) => sportRecords(x, depth + 1)); }
  if (typeof value !== "object") return [];
  return Object.values(value).flatMap((x) => sportRecords(x, depth + 1));
}
function sportCell(row, keys) { for (const k of keys) { const v = row?.[k]; if (v != null && typeof v !== "object" && v !== "") return v; } return ""; }
function sportTable(rows, kind) {
  if (!rows.length) return "";
  const presets = {
    events: [["time", ["time", "minute", "eventTime", "period"]], ["event", ["event", "type", "eventType", "name"]], ["player", ["player", "playerName", "athlete"]], ["detail", ["detail", "description", "text", "value"]]],
    lineup: [["player", ["player", "playerName", "name", "athlete"]], ["team", ["team", "teamName", "side"]], ["position", ["position", "role"]], ["number", ["number", "shirtNumber", "jersey"]]],
    stats: [["metric", ["metric", "name", "label", "type"]], ["home", ["home", "homeValue", "valueHome", "team1"]], ["away", ["away", "awayValue", "valueAway", "team2"]]],
  };
  const isIdentifier = (key) => /^(?:id|.*(?:Id|ID|_id))$/.test(key) || /identifier/i.test(key);
  const cols = presets[kind] || Object.keys(rows[0]).filter((k) => !isIdentifier(k) && sportScalar(rows[0][k])).slice(0, 5).map((k) => [k, [k]]);
  const visible = cols.filter(([label, keys]) => !isIdentifier(label) && !keys.every(isIdentifier));
  if (!visible.length) return "";
  return `<div class="sport-table-wrap"><table class="sport-table"><thead><tr>${visible.map(([l]) => `<th>${esc(sportLabel(l))}</th>`).join("")}</tr></thead><tbody>${rows.slice(0, 60).map((r) => `<tr>${visible.map(([, keys]) => `<td>${esc(sportScalar(sportCell(r, keys))) || "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function sportInfo(value) {
  const root = value?.data ?? value?.result ?? value;
  if (!root || typeof root !== "object" || Array.isArray(root)) return "";
  const pairs = [], isIdentifier = (key) => /^(?:id|.*(?:Id|ID|_id))$/.test(key) || /identifier/i.test(key);
  const walk = (v, path = [], depth = 0) => {
    if (pairs.length >= 24 || depth > 3 || v == null) return;
    if (sportScalar(v)) { const key = path.at(-1) || "Detail"; if (!isIdentifier(key)) pairs.push([key, v]); return; }
    if (Array.isArray(v)) return;
    Object.entries(v).forEach(([k, x]) => { if (!isIdentifier(k)) walk(x, [...path, k], depth + 1); });
  };
  walk(root);
  return pairs.length ? `<div class="sport-info-grid">${pairs.map(([k, v]) => `<div><small>${esc(sportLabel(k))}</small><b>${esc(sportScalar(v))}</b></div>`).join("")}</div>` : "";
}
function sportPlayerCards(value) {
  const players = [], seen = new Set();
  const imageOf = (item) => {
    const image = item?.photo ?? item?.image ?? item?.picture ?? item?.avatar ?? item?.headshot ?? item?.playerPhoto ?? item?.playerImage ?? item?.profile;
    return typeof image === "string" ? image : image?.url ?? image?.src ?? "";
  };
  const walk = (node, key = "", team = "", depth = 0) => {
    if (!node || typeof node !== "object" || depth > 7) return;
    if (Array.isArray(node)) { node.forEach((item) => walk(item, key, team, depth + 1)); return; }
    const teamValue = typeof node.team === "string" ? node.team : "";
    const teamName = node.team?.name || node.teamName || node.club?.name || (teamValue === "home" ? "Home team" : teamValue === "away" ? "Away team" : teamValue) || team;
    const nested = node.player && typeof node.player === "object" ? { ...node.player, ...node } : node;
    const rawName = nested.playerName ?? nested.lineupPlayer ?? nested.athleteName ?? nested.name ?? (typeof nested.player === "string" ? nested.player : "");
    const name = typeof rawName === "object" ? rawName.name || rawName.fullName || "" : rawName;
    const inPlayerList = /player|lineup|starter|substitute|bench|startxi/i.test(key);
    if (inPlayerList && name) {
      const label = String(name).trim(), keyName = label.toLowerCase();
      if (label && !/coach/i.test(sportScalar(nested.type)) && !seen.has(keyName)) { seen.add(keyName); players.push({ name: label, team: teamName, position: sportScalar(nested.position ?? nested.role ?? nested.positionName ?? nested.lineupPosition), number: sportScalar(nested.number ?? nested.shirtNumber ?? nested.jerseyNumber ?? nested.lineupNumber), image: imageOf(nested) }); }
    }
    Object.entries(node).forEach(([childKey, child]) => walk(child, childKey, teamName, depth + 1));
  };
  walk(value);
  if (!players.length) return "";
  return `<div class="sport-player-grid">${players.slice(0, 40).map((player) => `<article class="sport-player-card">${player.image ? `<img src="${esc(player.image)}" alt="${esc(player.name)}" loading="lazy" referrerpolicy="no-referrer">` : `<i aria-hidden="true">${esc(player.name.slice(0, 1))}</i>`}<div><b>${esc(player.name)}</b><span>${esc([player.position, player.team].filter(Boolean).join(" · ") || "Squad")}</span></div>${player.number ? `<strong>${esc(player.number)}</strong>` : ""}</article>`).join("")}</div>`;
}
function sportOverviewView(value) {
  const root = value?.data ?? value?.result ?? value;
  if (!root || typeof root !== "object" || Array.isArray(root)) return "";
  const label = (value) => typeof value === "object" ? value?.name || value?.title || value?.label || "" : sportScalar(value);
  const facts = [
    ["Competition", label(root.league) || label(root.leagueName)],
    ["Round", label(root.matchRound) || label(root.round)],
    ["Kickoff", label(root.kickoffUtc) || [label(root.matchDate), label(root.matchTime)].filter(Boolean).join(" · ")],
    ["Venue", label(root.matchStadium) || label(root.stadium)],
    ["Referee", label(root.matchReferee) || label(root.referee)],
    ["Status", label(root.matchStatus) || label(root.status)],
  ].filter(([, value]) => value);
  if (!facts.length) return "";
  const league = root.league || {};
  const badge = league.logo || root.leagueLogo;
  return `<div class="sport-overview">${badge ? `<img class="sport-overview-badge" src="${esc(badge)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<div class="sport-overview-grid">${facts.map(([name, value]) => `<div><small>${esc(name)}</small><b>${esc(value)}</b></div>`).join("")}</div></div>`;
}
function sportH2HView(value) {
  const root = value?.data ?? value?.result ?? value;
  const matches = Array.isArray(root?.directMatches) ? root.directMatches : [];
  if (!matches.length) return "";
  const pick = (item, keys) => { for (const key of keys) { const value = item?.[key]; if (value != null && typeof value !== "object" && value !== "") return String(value); } return ""; };
  return `<div class="sport-h2h-list">${matches.slice(0, 20).map((match) => {
    const home = pick(match, ["match_hometeam_name", "homeTeamName", "homeName"]), away = pick(match, ["match_awayteam_name", "awayTeamName", "awayName"]);
    const homeScore = pick(match, ["match_hometeam_score", "homeTeamScore", "homeScore"]), awayScore = pick(match, ["match_awayteam_score", "awayTeamScore", "awayScore"]);
    const date = pick(match, ["match_date", "date", "kickoffUtc"]), league = pick(match, ["league_name", "leagueName"]);
    const homeBadge = pick(match, ["team_home_badge", "homeBadge"]), awayBadge = pick(match, ["team_away_badge", "awayBadge"]);
    return `<article class="sport-h2h-row"><small>${esc(date || league || "Previous meeting")}</small><div class="sport-h2h-teams">${homeBadge ? `<img src="${esc(homeBadge)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<b>${esc(home || "Home")}</b><strong>${esc(homeScore || "–")} : ${esc(awayScore || "–")}</strong><b>${esc(away || "Away")}</b>${awayBadge ? `<img src="${esc(awayBadge)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}</div><span>${esc(league)}</span></article>`;
  }).join("")}</div>`;
}
function sportUnavailable(root, kind) {
  const noRows = Array.isArray(root) && !root.length;
  if (kind === "stats" && (root?.hasStatistics === false || noRows)) return "Match statistics will appear once the game is underway.";
  if (kind === "events" && noRows) return "Match events will appear here as they happen.";
  if (kind === "lineup" && (root?.hasLineups === false || noRows)) return "Starting lineups and player photos are not available yet.";
  if (kind === "h2h" && Array.isArray(root?.directMatches) && !root.directMatches.length) return "No previous meetings are available for these teams.";
  return "";
}
function sportPayloadView(payload, kind) {
  if (!payload) return `<p class="msg">No live data was returned for this section.</p>`;
  const root = payload.data ?? payload.result ?? payload;
  const unavailable = sportUnavailable(root, kind);
  if (unavailable) return `<div class="sport-data-empty"><b>${esc(unavailable)}</b><span>Match details update as information becomes available.</span></div>`;
  const rows = sportRecords(root);
  const overview = kind === "overview" ? sportOverviewView(root) : "";
  const h2h = kind === "h2h" ? sportH2HView(root) : "";
  const players = kind === "lineup" ? sportPlayerCards(root) : "";
  const table = sportTable(rows, kind);
  return overview || h2h || players || table || sportInfo(root) || `<p class="msg">No displayable details are available yet.</p>`;
}
function sportPanel(id, label, inner) {
  return `<article class="sport-panel" id="${id}"><div class="sport-panel-head"><span class="sport-panel-kicker">MATCH CENTRE</span><h4>${esc(label)}</h4></div>${inner}</article>`;
}
function sportSection(id, label, payload, kind) {
  if (!payload) return "";
  return sportPanel(id, label, sportPayloadView(payload, kind));
}
// Goal API does not cover every live game (XCasper fixtures often have no matching id), so the overview falls
// back to what the fixture itself carries instead of showing a load error during a broadcast.
function sportLocalOverview(it) {
  const facts = [
    ["Competition", it.sub], ["Sport", sportLabel(it.sportType || "Football")], ["Kickoff", sportWhen(it) || it.timeDesc],
    ["Status", sportStatusLabel(it)], ["Score", sportScore(it)], ["Venue", it.venue],
  ].filter(([, value]) => value);
  return `<div class="sport-overview"><div class="sport-overview-grid">${facts.map(([name, value]) => `<div><small>${esc(name)}</small><b>${esc(value)}</b></div>`).join("")}</div></div><p class="msg">Detailed match data isn’t available for this game yet, but live coverage is unaffected.</p>`;
}
async function openSportDetail(it) {
  warmLiveStream(it);
  const tok = ++dTok, when = sportWhen(it), score = sportScore(it), league = it.sub || "Sports";
  const stage = it.round || it.timeDesc || (it.live ? "In progress" : "Match centre");
  box.innerHTML = `<div class="sport-detail-head ${it.live ? "is-live" : ""}"><div class="sport-hero-glow"></div><div class="sport-crest home"><span class="sport-team-orbit">${it.homeArt ? `<img src="${esc(it.homeArt)}" alt="">` : `<b>${esc((it.homeTeam || "H")[0])}</b>`}</span><b>${esc(it.homeTeam || "Home")}</b></div><div class="sport-scoreboard"><span class="tag ${it.live ? "live-tag" : ""}">${it.live ? `<i></i>` : ""}${esc(sportStatusLabel(it))}</span><strong>${esc(score || "VS")}</strong><small>${esc(league)}${when ? " · " + esc(when) : ""}</small><span class="sport-hero-line"><i></i><b>${esc(stage)}</b><i></i></span></div><div class="sport-crest away"><span class="sport-team-orbit">${it.awayArt ? `<img src="${esc(it.awayArt)}" alt="">` : `<b>${esc((it.awayTeam || "A")[0])}</b>`}</span><b>${esc(it.awayTeam || "Away")}</b></div></div><div class="sport-workspace"><div class="sport-meta"><span><small>League</small><b>${esc(league)}</b></span><span><small>Sport</small><b>${esc(it.sportType || "Football")}</b></span><span><small>Kickoff</small><b>${esc(when || it.timeDesc || "Time unavailable")}</b></span><span><small>Stage</small><b>${esc(stage)}</b></span></div><div class="actions" id="sportActions"></div><nav class="sport-detail-nav" aria-label="Match details sections"><button class="is-active" data-to="sportOverview" aria-pressed="true">Overview</button><button data-to="sportStats" aria-pressed="false">Stats</button><button data-to="sportEvents">Events</button><button data-to="sportLineup">Lineups</button><button data-to="sportTable">Table</button><button data-to="sportH2H">Head to head</button><button data-to="sportCards">Cards</button><button data-to="sportSubs">Substitutions</button><button data-to="sportCommentary">Commentary</button><button data-to="sportScorers">Top scorers</button><button data-to="sportHighlights">Highlights</button><button data-to="sportNews">News</button></nav><div class="sport-panels" id="sportPanels"><div class="sport-loading"><i></i><i></i><i></i><span>Loading match intelligence…</span></div></div></div>`;
  showD(dlg); const A = $("#sportActions"), B = $("#sportPanels");
  const play = document.createElement("button"); play.className = "btn red"; play.innerHTML = ico("play", 18) + (it.live ? " Watch live" : " Open stream"); play.disabled = !it.id || (!it.media && !it.live); play.onclick = () => { dlg.close(); openPlayer(it); };
  const share = document.createElement("button"); share.className = "btn ghost"; share.innerHTML = ico("share", 18) + " Share"; share.onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast("Match link copied"); } catch { toast("Copy is unavailable"); } };
  A.append(play, share);
  const jobs = [
    ["sportOverview", "Match overview", "sports-match-detail", "overview", it.id],
    ["sportStats", "Statistics", "sports-match-stats", "stats", it.id],
    ["sportEvents", "Events timeline", "sports-match-events", "events", it.id],
    ["sportLineup", "Lineups", "sports-match-lineup", "lineup", it.id],
    ["sportTable", "League standings", "sports-league-standings", "table", it.leagueId],
    ["sportH2H", "Head-to-head", "sports-match-head2head", "h2h", it.id],
    ["sportCards", "Match cards", "goal-fixture-cards", "cards", it.id],
    ["sportSubs", "Substitutions", "goal-fixture-subs", "events", it.id],
    ["sportCommentary", "Live commentary", "goal-fixture-commentary", "events", it.id],
    ["sportScorers", "League top scorers", "goal-league-scorers", "scorers", it.leagueId],
    ["sportHighlights", "Match highlights", "sports-match-highlights", "highlights", it.id],
    ["sportNews", "Football news", "sports-news", "news", ""],
  ];
  const loaded = new Map(); let selectedSection = "sportOverview";
  const loadSection = async (sectionId) => {
    if (tok !== dTok || !dlg.open) return;
    selectedSection = sectionId;
    if (loaded.has(sectionId)) { B.innerHTML = loaded.get(sectionId); return; }
    const job = jobs.find(([id]) => id === sectionId);
    if (!job) return;
    const [, label, op, kind, id] = job;
    if (!id && op !== "sports-news") { B.innerHTML = `<p class="msg">${esc(label)} details are not available for this match yet.</p>`; return; }
    B.innerHTML = `<div class="sport-loading"><i></i><i></i><i></i><span>Loading ${esc(label.toLowerCase())}…</span></div>`;
    try {
      const result = await api("/api/sports-detail", { op, id, p: "goalapi", source: it.p || "", home: it.homeTeam || "", away: it.awayTeam || "", sportType: it.sportType || "football", date: sportDate(it), page: 1, team1Id: it.homeTeamId || "", team2Id: it.awayTeamId || "", q: `${it.homeTeam || ""} ${it.awayTeam || ""} ${league}` });
      if (tok !== dTok || !dlg.open || selectedSection !== sectionId) return;
      const content = sportSection(sectionId, label, result.data, kind);
      loaded.set(sectionId, content); B.innerHTML = content;
      B.querySelectorAll(".sport-player-card img, .sport-h2h-row img, .sport-overview-badge").forEach((image) => image.addEventListener("error", () => { if (image.classList.contains("sport-overview-badge") || image.closest(".sport-h2h-row")) image.remove(); else { const fallback = document.createElement("i"); fallback.setAttribute("aria-hidden", "true"); fallback.textContent = image.alt.slice(0, 1) || "?"; image.replaceWith(fallback); } }, { once: true }));
    } catch (error) {
      if (tok !== dTok || !dlg.open || selectedSection !== sectionId) return;
      if (kind === "overview") { const content = sportPanel(sectionId, label, sportLocalOverview(it)); loaded.set(sectionId, content); B.innerHTML = content; return; }
      B.innerHTML = `<p class="msg">Couldn’t load ${esc(label.toLowerCase())} (${esc(error.message)}).</p>`;
    }
  };
  box.querySelectorAll(".sport-detail-nav button").forEach((button) => button.onclick = () => {
    box.querySelectorAll(".sport-detail-nav button").forEach((item) => { const active = item === button; item.classList.toggle("is-active", active); item.setAttribute("aria-pressed", String(active)); });
    selectedSection = button.dataset.to;
    loadSection(selectedSection);
  });
  loadSection("sportOverview");
}
function renderDetail(it, d) {
  const seasons = d.seasons || [], series = seasons.length > 0 || isSeriesT(it) || it.k === "anime";
  const metas = [it.year || d.year, d.runtime, d.rating && "★ " + d.rating, ...(d.genres || [])].filter(Boolean);
  box.innerHTML = `<div class="dhero">${it.poster ? `<img src="${esc(it.poster)}" alt="" referrerpolicy="no-referrer">` : `<div class="ph">${esc(it.title)}</div>`}<div><h2>${esc(d.title || it.title)}</h2><div class="meta">${metas.map((m) => `<span class="pill">${esc(m)}</span>`).join("")}</div>${d.overview ? `<p class="over">${esc(d.overview)}</p>` : d.error ? `<p class="msg">More details aren’t available right now (${esc(d.error)}).</p>` : ""}<div class="actions" id="dA"></div></div></div><div class="dbody" id="dB"></div>`;
  if (it.poster) box.querySelector(".dhero").style.setProperty("--art", cssUrl(it.poster));
  const A = $("#dA"), B = $("#dB");
  if (d.trailer?.url) B.insertAdjacentHTML("beforeend", `<h4>Trailer</h4><video class="trailer" controls preload="metadata" poster="${esc(d.trailer.poster || it.poster || "")}" src="${esc(d.trailer.url)}"></video>`);
  const play = document.createElement("button"); play.className = "btn red"; play.innerHTML = ico("play", 18) + (series ? " Play first episode" : " Play");
  const s0 = seasons[0], e0 = s0?.eps[0];
  play.onclick = () => (series ? (e0 ? playEp(s0, e0) : openPlayer(it, { se: 1, ep: 1 })) : openPlayer(it));
  const wl = document.createElement("button"); wl.className = "btn ghost";
  const paint = () => (wl.innerHTML = WL.has(it) ? ico("check", 18) + " In My List" : ico("plus", 18) + " My List");
  wl.onclick = () => { toast(WL.toggle(it) ? "Added to My List" : "Removed from My List"); paint(); if (route() === "list") viewList(); }; paint();
  const shr = document.createElement("button"); shr.className = "btn ghost"; shr.setAttribute("aria-label", "Share"); shr.innerHTML = ico("share", 18);
  shr.onclick = async () => { try { if (navigator.share) await navigator.share({ title: it.title, text: `Watch ${it.title} on ANONYVERSE`, url: location.origin }); else { await navigator.clipboard.writeText(location.origin); toast("Link copied"); } } catch {} };
  A.append(play, wl, shr);
  let type = "sub";
  const playEp = (s, e) => openPlayer(it, { se: it.k === "anime" ? undefined : s.se, ep: e.n, type, max: s.eps[s.eps.length - 1].n, label: epLabel(it.k, s.se, e.n) });
  if (d.cast?.length) {
    B.insertAdjacentHTML("beforeend", `<h4>Cast</h4><div class="cast">${d.cast.map((p) => `<div class="who">${p.image ? `<img loading="lazy" src="${esc(p.image)}" alt="${esc(p.name)}" referrerpolicy="no-referrer">` : `<i>${esc(p.name[0])}</i>`}<b>${esc(p.name)}</b><span>${esc(p.character)}</span></div>`).join("")}</div>`);
    B.querySelectorAll(".who img").forEach((im) => (im.onerror = () => { const i = document.createElement("i"); i.textContent = im.alt[0] || "?"; im.replaceWith(i); }));
  }
  if (series) {
    B.insertAdjacentHTML("beforeend", `<h4>Episodes</h4><div class="eph" id="eph"></div><div class="eps" id="eps"></div>`);
    if (!seasons.length) {
      $("#eph").innerHTML = `<label>Season <input id="fs" type="number" min="1" value="1" style="width:4.5rem"></label> <label>Episode <input id="fe" type="number" min="1" value="1" style="width:4.5rem"></label> <button class="btn red" id="fg">Play</button>`;
      $("#fg").onclick = () => openPlayer(it, { se: +$("#fs").value || 1, ep: +$("#fe").value || 1, label: `S${$("#fs").value || 1} · E${$("#fe").value || 1}` });
      $("#eps").innerHTML = `<p class="msg">Episode list isn’t available for this title, so pick a season and episode above.</p>`; return;
    }
    const sel = document.createElement("select"); sel.setAttribute("aria-label", "Season");
    sel.innerHTML = seasons.map((s, i) => `<option value="${i}">${it.k === "anime" ? "Episodes" : "Season " + s.se} (${s.eps.length})</option>`).join(""); if (seasons.length > 1 || it.k !== "anime") $("#eph").append(sel);
    if (it.k === "anime" && d.hasDub) { const t = document.createElement("select"); t.setAttribute("aria-label", "Audio"); t.innerHTML = '<option value="sub">Subbed</option><option value="dub">Dubbed</option>'; t.onchange = () => (type = t.value); $("#eph").append(t); }
    const draw = () => { const s = seasons[+sel.value]; $("#eps").innerHTML = ""; s.eps.forEach((e) => { const b = document.createElement("button"); b.className = "ep"; b.innerHTML = `<span class="n">${e.n}</span>${e.image ? `<img class="th" loading="lazy" src="${esc(e.image)}" alt="" referrerpolicy="no-referrer">` : `<span class="th">${ico("play", 22)}</span>`}<div><b>${esc(e.title || "Episode " + e.n)}</b>${e.overview ? `<small>${esc(e.overview)}</small>` : ""}</div>`; b.onclick = () => playEp(s, e); $("#eps").append(b); }); };
    sel.onchange = draw; draw();
  }
}

/* ---------- Player ---------- */
const pl = $("#player"), vid = $("#vid"); let frm = $("#frm"); const st = $("#status"), ld = $("#ld"), streamNotice = $("#streamNotice"), streamNoticeDetail = $("#streamNoticeDetail"), pb = $("#playBtn"), sportCentre = $("#sportCentre"), musicCtl = $("#musicCtl"), musicSave = $("#musicSave"), musicQueue = $("#musicQueue"), musicRepeat = $("#musicRepeat"), musicAuto = $("#musicAuto"), musicMode = $("#musicMode"), musicFormat = $("#musicFormat"), musicDownload = $("#musicDownload"), musicProgress = $("#musicProgress"), musicFloat = $("#musicFloat"), musicFloatArt = $("#musicFloatArt"), musicFloatTitle = $("#musicFloatTitle");
let stallT, stalls = 0, lastS, nextT, cur = null, timer = null, hls = null, recovering = false, fails = 0, lastSave = 0, ytPlayer = null, ytApiPromise = null;
let musicRepeatMode = localStorage.getItem("anv:music-repeat") || "off";
let musicAutoPlay = localStorage.getItem("anv:music-autoplay") === "1";
let musicPlaybackMode = localStorage.getItem("anv:music-mode") || "audio";
const pkey = () => `anv:p:${cur.k}:${cur.id}:${cur.se || 0}-${cur.ep || 0}`;
const store = { get(k) { try { return +localStorage.getItem(k) || 0; } catch { return 0; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
const resumable = () => cur && (cur.k === "title" || cur.k === "anime");
const cwOf = () => ({ k: cur.k, id: cur.id, p: cur.p, title: cur.title, poster: cur.poster, type: cur.type, year: cur.year, slug: cur.slug, se: cur.se, ep: cur.ep, max: cur.max, label: cur.label, audio: cur.audio });
const epLabel = (k, se, ep) => `${k === "anime" ? "" : "S" + se + " · "}E${ep}`;
function saveProg() { // remembers position + feeds the Continue watching row
  if (!resumable()) return; const pos = vid.currentTime, dur = vid.duration; store.set(pkey(), pos);
  if (!isFinite(dur) || pos < 10) return;
  const a = CW.all().filter((x) => !(x.k === cur.k && x.id === cur.id)); if (dur - pos > 45) a.unshift({ ...cwOf(), pos, dur }); CW.set(a);
}
function armStall() { // if nothing loads for 15s, ask the server for the next provider
  clearTimeout(stallT); if (!lastS || lastS.type === "embed") return;
  stallT = setTimeout(() => {
    if (!cur || vid.readyState >= 2) return;
    if (cur.k === "sport" && hls) { st.textContent = "Live feed is catching up…"; if (Number.isFinite(hls.liveSyncPosition)) { vid.currentTime = hls.liveSyncPosition; vid.play().catch(() => {}); } else hls.startLoad(-1); armStall(); return; }
    if (++stalls > 4) { ld.classList.add("off"); st.textContent = "This source isn’t responding. Try a lower quality, another title, or tap Report."; return; }
    const rs = $("#res");
    if (cur.k === "title" && rs.selectedIndex < rs.options.length - 1) { rs.selectedIndex++; if (cur) { cur.adaptive = false; cur.adaptiveDone = true; } st.textContent = `Slow stream, trying ${rs.value}p…`; refresh(); return; }
    (cur.skip ||= []).push(lastS.provider); st.textContent = "This stream is slow, trying another…"; refresh();
  }, cur.k === "sport" && lastS.type === "hls" ? 12000 : 15000);
}
function openPlayer(it, o = {}) {
  try { stopTrailers(); } catch {}
  cur = { ...it, se: o.se, ep: o.ep, audio: o.type || "sub", max: o.max, label: o.label, audioFallback: false, sportsAutoPlay: o.sportsAutoPlay ?? it.k === "sport", sportsMuted: o.sportsMuted ?? it.k === "sport", sportsQueue: o.sportsQueue || [] }; fails = 0; stalls = 0; clearTimeout(stallT); pb.hidden = true; clearTimeout(nextT); if (isMedia(it)) RV.add(it);
  const notStarted = sportNotStarted(it);
  streamNotice.hidden = !notStarted;
  streamNoticeDetail.textContent = [it.homeTeam && it.awayTeam ? `${it.homeTeam} vs ${it.awayTeam}` : "", sportWhen(it)].filter(Boolean).join(" · ") || "We’ll begin as soon as the live event starts.";
  $("#pTitle").textContent = it.title; $("#pMeta").textContent = [o.label, sub(it)].filter(Boolean).join(" · ");
  $("#res").hidden = $("#dl").hidden = it.k !== "title"; $("#next").hidden = !(o.max && o.ep < o.max); musicCtl.hidden = it.k !== "audio"; sportCentre.hidden = it.k !== "sport" || !!it.highlight;
  if (it.k === "audio") { musicRepeat.value = musicRepeatMode; musicMode.value = musicPlaybackMode; musicAuto.checked = musicAutoPlay; musicSave.textContent = ML.has(it) ? "Saved" : "Save track"; st.textContent = it.source ? "Direct audio source" : "Music video fallback · playback continues while you browse"; }
  if (it.k === "title" || it.k === "anime") {
    $("#res").value = "480";
    cur.adaptive = true; cur.adaptiveUpgrading = false; cur.adaptiveDone = false; cur.adaptiveTimer = null;
  } else { cur.adaptive = false; cur.adaptiveUpgrading = false; cur.adaptiveDone = true; cur.adaptiveTimer = null; }
  pl.classList.toggle("music-mode", it.k === "audio"); pl.classList.remove("compact"); updateMusicFloat(); syncMediaSession(); showD(pl, it.k !== "audio"); refresh(resumable() ? store.get(pkey()) : 0);
}
function updateMusicFloat() {
  const on = !!cur?.k && cur.k === "audio";
  musicFloat.hidden = !on;
  if (!on) return;
  musicFloatTitle.textContent = cur.title || "Now playing";
  musicFloatArt.src = cur.poster || "/assets/logo.png";
  musicFloat.classList.toggle("playing", !vid.paused || frm.src);
}
function placeMusicFloat(x, y) {
  const pad = 10, w = musicFloat.offsetWidth || 240, h = musicFloat.offsetHeight || 52;
  const left = Math.max(pad, Math.min(window.innerWidth - w - pad, x));
  const top = Math.max(pad, Math.min(window.innerHeight - h - pad, y));
  musicFloat.style.left = `${left}px`; musicFloat.style.top = `${top}px`; musicFloat.style.right = "auto"; musicFloat.style.bottom = "auto";
  return { x: left, y: top };
}
let floatDrag = null;
try { const saved = JSON.parse(localStorage.getItem("anv:music-float") || "null"); if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) { musicFloat.style.left = `${saved.x}px`; musicFloat.style.top = `${saved.y}px`; musicFloat.style.right = "auto"; musicFloat.style.bottom = "auto"; } } catch {}
musicFloat.addEventListener("pointerdown", (e) => { if (e.button !== undefined && e.button !== 0) return; const r = musicFloat.getBoundingClientRect(); floatDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: r.left, y: r.top, moved: false }; musicFloat.setPointerCapture?.(e.pointerId); e.preventDefault(); });
musicFloat.addEventListener("pointermove", (e) => { if (!floatDrag || e.pointerId !== floatDrag.id) return; const dx = e.clientX - floatDrag.sx, dy = e.clientY - floatDrag.sy; if (Math.hypot(dx, dy) > 6) floatDrag.moved = true; if (floatDrag.moved) placeMusicFloat(floatDrag.x + dx, floatDrag.y + dy); });
musicFloat.addEventListener("pointerup", (e) => { if (!floatDrag || e.pointerId !== floatDrag.id) return; const d = floatDrag; floatDrag = null; musicFloat.releasePointerCapture?.(e.pointerId); if (d.moved) { const r = musicFloat.getBoundingClientRect(); try { localStorage.setItem("anv:music-float", JSON.stringify({ x: r.left, y: r.top })); } catch {} } else { if (!pl.open) showD(pl, false); pl.classList.remove("compact"); } });
addEventListener("resize", () => { if (musicFloat.style.left) placeMusicFloat(parseFloat(musicFloat.style.left), parseFloat(musicFloat.style.top)); });
async function fetchPlay() {
  if ((cur.k === "ch1" || cur.k === "ch2") && cur.p === "youtube" && cur.media) {
    const url = new URL(cur.media, location.href);
    url.searchParams.set("enablejsapi", "1"); url.searchParams.set("origin", location.origin);
    return { url: url.href, type: "embed" };
  }
  if (cur.k === "sport" && cur.media && cur.embed) {
    const url = new URL(cur.media, location.href);
    if (/youtube\.com|youtu\.be/i.test(url.hostname)) {
      url.searchParams.set("autoplay", cur.sportsAutoPlay ? "1" : "0");
      url.searchParams.set("mute", cur.sportsMuted ? "1" : "0");
      url.searchParams.set("enablejsapi", "1");
      url.searchParams.set("origin", location.origin);
    }
    return { url: url.href, type: "embed" };
  }
  if (cur.k === "sport" && cur.media && /^https?:\/\//i.test(cur.media) && !(cur.highlight && !cur.live)) return { url: cur.media, type: /m3u8|hls/i.test(cur.media) ? "hls" : "file" };
  if (cur.k === "audio" && musicPlaybackMode === "audio" && cur.source) return { url: cur.source, type: mediaType(cur.source) };
  if (cur.k === "audio" && cur.media) { const id = cur.media.match(/embed\/([^?]+)/i)?.[1]; const loop = musicRepeatMode === "one" && id ? `&loop=1&playlist=${encodeURIComponent(id)}` : ""; return { url: cur.media + (cur.media.includes("?") ? "&" : "?") + "enablejsapi=1&origin=" + encodeURIComponent(location.origin) + loop, type: "embed" }; }
  const p = { k: cur.k, id: cur.id, p: cur.p || "", title: cur.title, year: cur.year || "", source: cur.source || "", slug: cur.slug || "", contentType: cur.type || "" }; if (cur.skip?.length) p.skip = cur.skip.join(",");   if (cur.k === "sport") { p.live = cur.live ? "1" : ""; p.replay = cur.highlight && !cur.live ? "1" : ""; p.sportType = cur.sportType || "football"; p.date = sportDate(cur); }   if (cur.k === "title" || cur.k === "anime") p.resolution = $("#res").value || "480";
  if (cur.se) p.se = cur.se; if (cur.ep) p.ep = cur.ep; if (cur.k === "anime") p.type = cur.audio; if (cur.country) p.country = cur.country;
  if (cur.k === "sport" && cur.highlight && !cur.live && cur.media) {
    try { return await api("/api/play", p); } catch (e) {
      if (/^https?:\/\//i.test(cur.media)) return { url: cur.media, type: /m3u8|hls/i.test(cur.media) ? "hls" : "file" };
      throw e;
    }
  }
  return api("/api/play", p);
}
function clean() { hls?.destroy(); hls = null; clearTimeout(timer); ytPlayer?.destroy(); ytPlayer = null; }
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT); };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script"); script.src = "https://www.youtube.com/iframe_api"; document.head.append(script);
    }
  });
  return ytApiPromise;
}
const videoIdFromEmbed = (url) => {
  try { const parsed = new URL(url); return parsed.hostname.includes("youtu.be") ? parsed.pathname.slice(1) : parsed.pathname.match(/\/embed\/([^/]+)/)?.[1] || ""; } catch { return ""; }
};
function advanceSportHighlight(failed = false) {
  if (cur?.k !== "sport" || !cur.highlight || !cur.sportsAutoPlay) return;
  const [next, ...queue] = cur.sportsQueue || [];
  if (!next) { st.textContent = failed ? "This highlight is unavailable or can’t be embedded. Try another match." : "Highlight finished. You’re all caught up."; return; }
  if (failed) st.textContent = "This highlight is unavailable. Skipping to the next match…";
  const options = { sportsAutoPlay: cur.sportsAutoPlay, sportsMuted: cur.sportsMuted, sportsQueue: queue };
  const stage = pl.querySelector(".stage"); stage.classList.add("highlight-transition"); st.textContent = "Next match highlight…";
  setTimeout(() => { openPlayer(next, options); setTimeout(() => stage.classList.remove("highlight-transition"), 520); }, 220);
}
function restoreFrame() {
  if (ytPlayer) { ytPlayer.destroy(); ytPlayer = null; }
  if (!frm.isConnected) {
    const frame = document.createElement("iframe"); frame.id = "frm"; frame.allow = "autoplay; fullscreen; picture-in-picture"; frame.allowFullscreen = true; frame.hidden = true; frame.title = "Video player";
    pl.querySelector(".stage").append(frame); frm = frame;
  }
}
function setSource(s, pos, play) {
  hls?.destroy(); hls = null; st.textContent = "";
  if (s.type === "embed") {
    vid.pause(); vid.hidden = true; frm.hidden = false;
    const ytId = cur?.k === "sport" ? videoIdFromEmbed(s.url) : "";
    if (ytId) {
      const active = cur;
      const start = (YT) => {
        if (cur !== active) return;
        if (ytPlayer?.loadVideoById) { ytPlayer.loadVideoById(ytId); if (cur.sportsMuted) ytPlayer.mute(); else ytPlayer.unMute(); return; }
        restoreFrame(); frm.src = s.url;
        ytPlayer = new YT.Player(frm, { events: {
          onReady: (event) => { if (cur !== active) return; cur.sportsMuted ? event.target.mute() : event.target.unMute(); if (cur.sportsAutoPlay) event.target.playVideo(); else event.target.pauseVideo(); ld.classList.add("off"); ld.hidden = true; },
          onStateChange: (event) => { if (event.data === YT.PlayerState.PLAYING) { streamNotice.hidden = true; ld.hidden = true; } if (event.data === YT.PlayerState.ENDED) advanceSportHighlight(); },
          onError: () => advanceSportHighlight(true),
        } });
      };
      loadYouTubeApi().then(start).catch(() => { restoreFrame(); frm.src = s.url; });
    } else { restoreFrame(); frm.onload = () => { ld.classList.add("off"); updateMusicFloat(); }; frm.src = s.url; }
    updateMusicFloat(); return;
  }
  restoreFrame(); frm.hidden = true; frm.removeAttribute("src"); vid.hidden = false;
  vid.muted = cur?.k === "sport" ? cur.sportsMuted : false;
  frm.hidden = true; frm.removeAttribute("src"); vid.hidden = false;
  vid.onloadedmetadata = () => { if (pos > 0 && isFinite(vid.duration) && pos < vid.duration - 2) vid.currentTime = pos; if (play) vid.play().catch(() => { pb.innerHTML = ico("play", 18) + " Tap to play"; pb.hidden = false; ld.classList.add("off"); }); };
  if (s.type === "hls" && !vid.canPlayType("application/vnd.apple.mpegurl") && window.Hls?.isSupported()) {
    hls = new Hls({
      lowLatencyMode: true, liveSyncDurationCount: 3, liveMaxLatencyDurationCount: 10,
      maxLiveSyncPlaybackRate: 1.3, maxBufferLength: 30, maxMaxBufferLength: 60, backBufferLength: 30,
      highBufferWatchdogPeriod: 2, manifestLoadingMaxRetry: 6, levelLoadingMaxRetry: 6,
      fragLoadingMaxRetry: 6, fragLoadingRetryDelay: 1000, fragLoadingMaxRetryTimeout: 8000,
    });
    hls.loadSource(s.url); hls.attachMedia(vid); hls.on(Hls.Events.ERROR, (_, d) => {
      if (!d.fatal) return;
      if (d.type === Hls.ErrorTypes.NETWORK_ERROR) { st.textContent = "Live feed is reconnecting…"; hls.startLoad(-1); return; }
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR) { st.textContent = "Recovering live playback…"; hls.recoverMediaError(); return; }
      onFail();
    });
  } else { vid.src = s.url; vid.load(); }
}
async function upgradeResolution() {
  if (!cur?.adaptive || cur.adaptiveUpgrading || cur.adaptiveDone) return;
  const current = Number($("#res").value || 480);
  const next = current >= 1080 ? null : current >= 720 ? 1080 : 720;
  if (!next) { cur.adaptiveDone = true; return; }
  cur.adaptiveUpgrading = true;
  const pos = vid.currentTime || 0;
  const play = !vid.paused;
  const previousRes = $("#res").value;
  const previousSource = lastS;
  $("#res").value = String(next);
  try {
    const s = await fetchPlay();
    const got = Number(s.resolution || next);
    if (got <= current) {
      $("#res").value = String(current);
      cur.adaptiveDone = true;
      cur.adaptiveUpgrading = false;
      return;
    }
    lastS = s;
    setSource(s, pos, play);
    $("#res").value = String(got);
    cur.adaptiveUpgrading = false;
    if (got < 1080) scheduleAdaptiveUpgrade(); else cur.adaptiveDone = true;
  } catch (e) {
    $("#res").value = previousRes;
    if (previousSource) setSource(previousSource, pos, play);
    cur.adaptiveUpgrading = false;
    cur.adaptiveDone = true;
  }
}
function scheduleAdaptiveUpgrade() {
  if (!cur?.adaptive || cur.adaptiveDone || cur.adaptiveUpgrading) return;
  clearTimeout(cur.adaptiveTimer);
  cur.adaptiveTimer = setTimeout(() => {
    if (cur?.adaptive && !cur.adaptiveDone && !cur.adaptiveUpgrading && vid.readyState >= 3 && !vid.paused) upgradeResolution();
  }, 8000);
}
async function refresh(resumeAt) {
  if (recovering || !cur) return; recovering = true;
  const pos = resumeAt ?? (vid.currentTime || 0), play = resumeAt != null ? true : cur.k === "sport" ? cur.sportsAutoPlay : !vid.paused;
  ld.hidden = false; ld.classList.remove("off"); st.textContent = "Loading stream…";
  try {
    const s = await fetchPlay(); clearTimeout(timer);
    if (s.expiresIn) timer = setTimeout(() => refresh(), Math.max(30, s.expiresIn - 90) * 1000); // refresh ~90s before expiry
    lastS = s; setSource(s, pos, play); armStall();
  } catch (e) { ld.classList.add("off"); const upcoming = sportNotStarted(cur); if (upcoming) ld.hidden = true; st.textContent = upcoming ? "Live coverage will appear when the event begins." : `Couldn’t start playback (${e.message}).`; }
  finally { recovering = false; }
}
const mediaErr = () => { const e = vid.error; return e ? ["", "aborted", "network error", "decode error", "source not supported"][e.code] || "code " + e.code : "unknown"; };
function onFail() { if (!cur || !(vid.getAttribute("src") || hls)) return;
  if (cur.k === "audio" && musicPlaybackMode === "audio" && !cur.audioFallback && cur.media) { cur.audioFallback = true; const id = cur.media.match(/embed\/([^?]+)/i)?.[1]; if (id) { st.textContent = "Direct audio is unavailable here; switching to YouTube playback…"; setSource({ url: cur.media + (cur.media.includes("?") ? "&" : "?") + "enablejsapi=1&origin=" + encodeURIComponent(location.origin), type: "embed" }, 0, true); return; } }
  if (cur.k === "audio" && musicPlaybackMode === "audio" && !cur.media) { ld.classList.add("off"); st.textContent = "This audio source is unavailable. Switch to Video mode or choose another track."; return; }
  if (lastS && lastS.type === "file" && !lastS.triedHls && window.Hls?.isSupported() && /m3u8|manifest|playlist/i.test(lastS.url)) { lastS.triedHls = true; setSource({ url: lastS.url, type: "hls" }, 0, true); return; } if (++fails > 3) { ld.classList.add("off"); st.textContent = "Playback keeps failing (" + mediaErr() + "). Try another quality or title."; return; } if (fails >= 2 && lastS?.provider) (cur.skip ||= []).push(lastS.provider); refresh(); }
vid.addEventListener("error", onFail);
vid.addEventListener("playing", () => { fails = 0; stalls = 0; clearTimeout(stallT); ld.classList.add("off"); ld.hidden = true; pb.hidden = true; streamNotice.hidden = true; st.textContent = ""; updateMusicFloat(); if (cur?.adaptive && !cur.adaptiveDone && !cur.adaptiveUpgrading) scheduleAdaptiveUpgrade(); });
vid.addEventListener("pause", updateMusicFloat);
vid.addEventListener("waiting", () => { ld.hidden = false; ld.classList.remove("off"); if (cur?.k === "sport") st.textContent = "Buffering the live feed…"; clearTimeout(cur?.adaptiveTimer); });
vid.addEventListener("canplay", () => { ld.classList.add("off"); ld.hidden = true; });
vid.addEventListener("timeupdate", () => { if (!resumable() || Date.now() - lastSave < 5000) return; lastSave = Date.now(); saveProg(); });
vid.addEventListener("ended", () => {
  if (cur?.k === "sport" && cur.highlight) { advanceSportHighlight(); return; }
  if (cur?.k === "audio") {
    if (musicRepeatMode === "one") { vid.currentTime = 0; vid.play().catch(() => {}); return; }
    const next = MQ.all(); if (musicRepeatMode === "all" && next.length) { const n = next.shift(); MQ.set(next); openPlayer(n); return; }
    if (musicAutoPlay && next.length) { const n = next.shift(); MQ.set(next); openPlayer(n); return; }
    st.textContent = "Track finished. Choose another song or add one to the queue."; return;
  }
  if (!resumable()) return; store.del(pkey());
  const a = CW.all().filter((x) => !(x.k === cur.k && x.id === cur.id));
  if (cur.max && cur.ep < cur.max) { const ep = cur.ep + 1; a.unshift({ ...cwOf(), ep, label: epLabel(cur.k, cur.se, ep), pos: 0, dur: 0 }); st.textContent = "Next episode starting…"; clearTimeout(nextT); nextT = setTimeout(() => !$("#next").hidden && $("#next").click(), 3500); }
  CW.set(a);
});
pb.onclick = () => { pb.hidden = true; vid.play().catch(() => refresh()); };
sportCentre.onclick = () => { if (!cur || cur.k !== "sport") return; const it = { ...cur }; pl.close(); openSportDetail(it); };
$("#res").onchange = () => { if (cur) { cur.adaptive = false; cur.adaptiveDone = true; clearTimeout(cur.adaptiveTimer); } refresh(); };
$("#next").onclick = () => { clearTimeout(nextT); if (!vid.ended) saveProg(); cur.ep++; cur.label = epLabel(cur.k, cur.se, cur.ep); $("#pMeta").textContent = [cur.label, sub(cur)].filter(Boolean).join(" · "); $("#next").hidden = !(cur.max && cur.ep < cur.max); refresh(store.get(pkey())); };
$("#dl").onclick = async () => { try { const s = await api("/api/play", { k: cur.k, id: cur.id, resolution: $("#res").value, se: cur.se || "", ep: cur.ep || "", download: 1 }); location.href = s.url; } catch (e) { st.textContent = `Download failed (${e.message}).`; } };
musicSave.onclick = () => { if (!cur) return; toast(ML.toggle(cur) ? "Saved to My Music" : "Removed from My Music"); musicSave.textContent = ML.has(cur) ? "Saved" : "Save track"; };
musicQueue.onclick = () => { if (!cur) return; toast(`Added to queue · ${MQ.add(cur)} track${MQ.all().length === 1 ? "" : "s"}`); };
musicRepeat.onchange = () => { musicRepeatMode = musicRepeat.value; localStorage.setItem("anv:music-repeat", musicRepeatMode); toast(musicRepeatMode === "off" ? "Repeat off" : musicRepeatMode === "one" ? "Repeating this track" : "Repeating the queue"); if (cur?.k === "audio" && cur.media) refresh(0); };
musicAuto.onchange = () => { musicAutoPlay = musicAuto.checked; localStorage.setItem("anv:music-autoplay", musicAutoPlay ? "1" : "0"); };
musicDownload.onclick = async () => {
  if (!cur) return;
  musicProgress.hidden = false; musicProgress.removeAttribute("value"); st.textContent = "Resolving verified download…";
  try {
    let d;
    const requested = musicFormat.value === "original" ? (cur.source ? "original" : "webm") : musicFormat.value;
    if (requested === "original" && cur.source && !/youtube\.com|youtu\.be/i.test(cur.source)) d = { url: cur.source, format: mediaType(cur.source) === "hls" ? "m3u8" : "file", filename: `${cur.title || "track"}` };
    else d = await api("/api/music-download", { videoId: cur.id, subjectId: cur.p === "xcasper" ? cur.id : "", provider: cur.p || "", title: cur.title || "", format: requested === "original" ? "webm" : requested });
    if (d.downloadable === false) { st.textContent = d.note || "This media URL cannot be downloaded safely by this browser."; toast("Download unavailable for this media URL"); return; }
    musicProgress.value = 100; st.textContent = d.note || `Ready: ${String(d.format || "file").toUpperCase()}. Starting download…`;
    const a = document.createElement("a"); a.href = d.url; a.download = d.filename || `${cur.title || "track"}.${d.format || "bin"}`; a.target = "_blank"; a.rel = "noopener"; a.click();
    toast(`Download ready · ${String(d.format || "file").toUpperCase()}`);
  } catch (e) { musicProgress.value = 0; st.textContent = `Download failed (${e.message}).`; toast("Download could not be prepared"); }
  finally { setTimeout(() => { musicProgress.hidden = true; musicProgress.removeAttribute("value"); }, 3500); }
};
musicMode.onchange = () => { musicPlaybackMode = musicMode.value; localStorage.setItem("anv:music-mode", musicPlaybackMode); if (cur?.k === "audio") { cur.audioFallback = false; cur.source = musicPlaybackMode === "video" ? "" : cur.source; refresh(0); } };
function syncMediaSession() {
  if (!cur || cur.k !== "audio" || !("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: cur.title || "ANONYVERSE Music", artist: cur.artist || "", album: "ANONYVERSE Music", artwork: cur.poster ? [{ src: cur.poster }] : [] });
  for (const [action, handler] of Object.entries({ play: () => vid.play().catch(() => refresh()), pause: () => vid.pause(), nexttrack: () => { const queue = MQ.all(); const n = queue.shift(); if (n) { MQ.set(queue); openPlayer(n); } }, previoustrack: () => { vid.currentTime = 0; } })) try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
}
$("#pip").onclick = () => document.pictureInPictureEnabled && !vid.hidden && vid.requestPictureInPicture().catch(() => {});
try { vid.autoPictureInPicture = true; } catch {}
addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden" || !cur || vid.hidden || vid.paused) return;
  if (!document.pictureInPictureEnabled || document.pictureInPictureElement) return;
  vid.requestPictureInPicture?.().catch(() => {});
});
const closePlayer = () => { if (cur?.k === "audio") { pl.classList.add("compact"); updateMusicFloat(); return; } pl.close(); };
$("#pclose").onclick = closePlayer; pl.addEventListener("click", (e) => { if (e.target === pl) closePlayer(); });
pl.addEventListener("close", () => { clearTimeout(nextT); clearTimeout(stallT); if (cur?.adaptiveTimer) clearTimeout(cur.adaptiveTimer); if (cur && vid.currentTime > 5) saveProg(); cur = null; pl.classList.remove("music-mode", "compact"); musicCtl.hidden = true; musicFloat.hidden = true; clean(); vid.pause(); vid.removeAttribute("src"); vid.load(); frm.removeAttribute("src"); frm.hidden = true; vid.hidden = false; });

/* ---------- Extras: back button, footer, offline, install ---------- */
let skipBack = 0, ignorePop = 0; // the phone Back button closes the player/details first
function showD(d, modal = true) { if (!d.open) { modal ? d.showModal() : d.show(); history.pushState({ d: 1 }, ""); } }
[dlg, pl].forEach((d) => d.addEventListener("close", () => { if (skipBack > 0) { skipBack--; return; } ignorePop++; history.back(); }));
addEventListener("popstate", () => { if (ignorePop > 0) { ignorePop--; return; } if (pl.open) { if (cur?.k === "audio") { pl.classList.add("compact"); updateMusicFloat(); } else { skipBack++; pl.close(); } } else if (dlg.open) { skipBack++; dlg.close(); } });
$("#pxx").innerHTML = ico("x", 20); $("#pxx").onclick = closePlayer;
$("#foot").innerHTML = `<span>© ${new Date().getFullYear()} ANONYVERSE</span><a href="/docs">Docs</a><a href="https://t.me/ANONYMIKEY" target="_blank" rel="noopener">${TG(16)} Developer</a><a href="https://t.me/anonymiketech1" target="_blank" rel="noopener">${TG(16)} Channel</a><a href="https://www.anonymiketech.space/" target="_blank" rel="noopener">${ico("globe", 16)} anonymiketech.space</a>`;
addEventListener("online", () => toast("Back online")); addEventListener("offline", () => toast("You’re offline"));
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

render();
})();
