'use strict';
/* Offcut core: helpers, project model, history, media store, saving. Loaded first; everything here is global to the other scripts. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const clone = o => JSON.parse(JSON.stringify(o)), wait = ms => new Promise(r => setTimeout(r, ms));
const EPS = 1e-3;

/** Build an element. Text is always set as text, never as markup. */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') typeof v === 'string' ? e.style.cssText = v : Object.assign(e.style, v);
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k in e && k !== 'list' && k !== 'form') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
const ICONS = {
  media: 'M3 5h18v14H3zM3 9h18M7 5v4M12 5v4M17 5v4', audio: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z', text: 'M5 6V4h14v2M12 4v16M9 20h6',
  scenes: 'M3 19l6-9 4 5 3-4 5 8zM16.5 7.5a1.8 1.8 0 1 0 .1 0', shapes: 'M4 13h7v7H4zM17 13a3.5 3.5 0 1 0 .1 0M12 3l4 7H8z', trans: 'M3 5h8v14H3zM13 5l8 14h-8z',
  smart: 'M4 20L15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3M8 4v3M6.5 5.5h3', edit: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3',
  split: 'M12 3v18M8 7H4v10h4M16 7h4v10h-4', del: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', dup: 'M8 8h12v12H8zM4 16V4h12', mark: 'M6 21V4h12l-3 4 3 4H6', snap: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 .1 0', eyeoff: 'M3 3l18 18M6 7c-2.500 2-4 5-4 5s4 7 10 7c2 0 4-.8 5.500-2M10 5c8-1.500 12 7 12 7l-2.500 3.500',
  sound: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', mute: 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', unlock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.500-2',
  start: 'M6 4v16M20 4L9 12l11 8z', end: 'M18 4v16M4 4l11 8-11 8z', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', key: 'M12 4l8 8-8 8-8-8z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', plus: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01', x: 'M5 5l14 14M19 5L5 19',
  loop: 'M4 12a7 7 0 0 1 12-5l3 3M19 4v6h-6M20 12a7 7 0 0 1-12 5l-3-3M5 20v-6h6', folder: 'M3 6h6l2 2h10v11H3z', reset: 'M4 4v6h6M5 10a8 8 0 1 1-1 5', cut: 'M6 9a3 3 0 1 0-.1 0M6 21a3 3 0 1 0-.1 0M8.500 8L20 19M8.500 16L20 5', cam: 'M4 7h4l2-3h4l2 3h4v13H4zM12 10a3.500 3.500 0 1 0 .1 0',
  sticker: 'M4 4h16v9l-7 7H4zM20 13h-7v7M8.500 9v.5M15 9v.5M9 13c1 .9 2.500 1.200 4 .6', fx: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16v5M16.500 18.500h5M4 17v3M2.500 18.500h3', filter: 'M12 4a5 5 0 1 0 .1 0M8 11a5 5 0 1 0 .1 0M16 11a5 5 0 1 0 .1 0', cap: 'M3 5h18v14H3zM7 14h6M15 14h2M7 10.500h2M11 10.500h6', find: 'M10.500 4a6.500 6.500 0 1 0 .1 0M15.500 15.500L21 21', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', ok: 'M4 12.500l5 5L20 6.500', back: 'M15 5l-7 7 7 7',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', adjust: 'M5 4v7M5 15v5M12 4v3M12 11v9M19 4v10M19 18v2M3 13h4M10 9h4M17 16h4', ratio: 'M4 6h16v12H4zM8 10v4M16 10v4M12 10.500v.1M12 13.500v.1', bg: 'M4 4h16v16H4zM4 14L14 4M4 20L20 4M12 20l8-8', pen: 'M4 20c3-1 3-5 6-5s1 4 4 3M9 13L19 3l2 2-10 10z', person: 'M12 4a4 4 0 1 0 .1 0M4 21c0-5 4-7 8-7s8 2 8 7', spark: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z', speed: 'M4 17a8.500 8.500 0 1 1 16 0M12 14l4-5', crop: 'M7 2v15h15M2 7h15v15', mask: 'M3 5h18v14H3zM12 8a4 4 0 1 0 .1 0', swap: 'M4 8h13l-3-3M20 16H7l3 3', opacity: 'M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11zM12 9v11', reverse: 'M11 6l-7 6 7 6zM20 6l-7 6 7 6z', anim: 'M4 12h.1M8 12h.1M13 12a3.500 3.500 0 1 0 7 0 3.500 3.500 0 1 0-7 0', cutout: 'M12 5a3.500 3.500 0 1 0 .1 0M6 20c0-4 3-6 6-6s6 2 6 6M3 3h3M3 3v3M21 3h-3M21 3v3M3 21h1M21 21h-1', noise: 'M3 12h2l2-5 3 12 3-15 3 11 2-3h3', track: 'M12 8a4 4 0 1 0 .1 0M12 2v4M12 18v4M2 12h4M18 12h4', steady: 'M7 3h10v18H7zM3 8v8M21 8v8', say: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
};
function icon(n, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic ic-' + n);
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONS[n] || ''); s.append(p); return s;
}
function fmt(t, frames) {
  t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60);
  if (frames) return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(Math.floor((t % 1) * S.p.fps + 1e-4)).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}
const bytes = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' KB';

/* Events */
const bus = {};
const on = (n, f) => (bus[n] ||= []).push(f), emit = (n, ...a) => (bus[n] || []).forEach(f => f(...a));

let toastT;
function toast(msg, act) {
  const t = $('#toast'); t.replaceChildren(h('span', {}, msg), act ? h('button', { onclick: () => { t.hidden = true; act[1](); } }, act[0]) : '');
  ($('dialog[open]') || document.body).append(t); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, act ? 8000 : 4200);
}

/* ---------- Project model ---------- */
/** Every number a clip can animate, with its resting value. Clips store only what differs. */
const DEF = { x: 0, y: 0, scale: 1, rot: 0, opacity: 1, vol: 1, pan: 0, cl: 0, cr: 0, ct: 0, cb: 0, radius: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, sat: 0, vib: 0, temp: 0, tint: 0, hue: 0, fade: 0, vignette: 0, grain: 0, sharpen: 0, blur: 0, rgb: 0, pixel: 0, glitch: 0, halftone: 0, lutAmt: 1, fxAmt: .8, mx: 0, my: 0, msize: .5, mfeather: .05, rx: 0, ry: 0, mblur: 0, str: 0 };
const RATIOS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '4:3': [1440, 1080], '21:9': [2520, 1080] };
const newProject = (name = 'Untitled cut') => ({
  v: 1, id: uid(), name, w: 1920, h: 1080, fps: 30, bg: { type: 'color', color: '#000000' }, magnet: true, link: true,
  tracks: [{ id: 'main', kind: 'v' }, { id: uid(), kind: 'a' }], clips: [], markers: [],
});
const S = { p: newProject(), sel: new Set(), t: 0, playing: false, loop: false, pps: 60, snap: true, tab: 'media', itab: 'frame', only: null, sheet: false, clipboard: [], transSel: null };

const clipOf = id => S.p.clips.find(c => c.id === id), trackOf = id => S.p.tracks.find(t => t.id === id);
/** How far a straightened crop has to be zoomed so no empty corner shows. Edges are fractions of a picture nw by nh. */
function straightZoom(cl, ct, cr, cb, nw, nh, deg) {
  const a = deg * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = Math.max(.02, 1 - cl - cr), hh = Math.max(.02, 1 - ct - cb), mx = cl + w / 2, my = ct + hh / 2, W = w * nw, H = hh * nh;
  return Math.max(1, (W * c + H * s) / (2 * Math.max(1, Math.min(mx, 1 - mx) * nw)), (W * s + H * c) / (2 * Math.max(1, Math.min(my, 1 - my) * nh)));
}
const cend = c => c.start + c.dur, mainTrack = () => S.p.tracks.filter(t => t.kind === 'v').at(-1);
const onTrack = id => S.p.clips.filter(c => c.track === id).sort((a, b) => a.start - b.start);
const projDur = () => S.p.clips.reduce((m, c) => Math.max(m, cend(c)), 0);
const selected = () => S.p.clips.filter(c => S.sel.has(c.id));
const isAV = c => c.type === 'video' || c.type === 'audio', isVisual = c => c.type !== 'audio';
const P = (c, k) => c.p?.[k] ?? DEF[k];
const setP = (c, k, v) => { c.p ||= {}; if (v === DEF[k]) delete c.p[k]; else c.p[k] = v; };
const EASES = {
  linear: k => k, smooth: k => k * k * (3 - 2 * k), in: k => k * k * k, out: k => 1 - (1 - k) ** 3,
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, bounce: k => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984375; }, hold: k => k < 1 ? 0 : 1,
};
/** Value of an animatable property at timeline time t. */
function val(c, k, t) {
  const a = c.kf?.[k]; if (!a?.length) return P(c, k);
  const x = t - c.start; if (x <= a[0].t) return a[0].v; if (x >= a.at(-1).t) return a.at(-1).v;
  let i = 1; while (a[i].t < x) i++;
  const p = a[i - 1], q = a[i]; return lerp(p.v, q.v, (EASES[p.e] || EASES.smooth)((x - p.t) / (q.t - p.t || 1)));
}
function setKey(c, k, t, v, e = 'smooth') {
  const x = +(clamp(t, c.start, cend(c)) - c.start).toFixed(4), a = (c.kf ||= {})[k] ||= [];
  const near = a.find(o => Math.abs(o.t - x) < .02); if (near) near.v = v; else { a.push({ t: x, v, e }); a.sort((p, q) => p.t - q.t); }
}
/** Change a value the way a person means it: on a keyed property this writes a key at the playhead. */
const editVal = (c, k, v) => c.kf?.[k]?.length ? setKey(c, k, S.t, v) : setP(c, k, v);

/* ---------- Speed ramps: relative speed across the source, kept as a cumulative time table ---------- */
const RAMPS = { ease: ['Ease into slow', [2, 2, 1.6, .7, .45, .45]], bullet: ['Bullet time', [2.6, 2.4, .35, .3, 2.4, 2.6]], hero: ['Hero moment', [1, 1.8, .4, .4, 1.8, 1]], jump: ['Slow then snap', [.5, .5, .6, 3, 3, 1]], pulse: ['Pulse', [2.4, .5, 2.4, .5, 2.4, .5]], rush: ['Build to a rush', [.4, .6, 1, 1.6, 2.4, 3.2]] };
const rampTab = new Map(), rampPts = r => r.pts || RAMPS[r.id][1], rampName = r => RAMPS[r.id]?.[0] || 'Your curve';
/** Speed at a fraction of the source: a built-in curve is evenly spaced speeds, a hand-drawn one is [place, speed] pairs. */
function rampAt(pts, u) {
  if (Array.isArray(pts[0])) { let j = 0; while (j < pts.length - 2 && u > pts[j + 1][0]) j++; const [a, x] = pts[j], [b, y] = pts[j + 1]; return Math.exp(lerp(Math.log(x), Math.log(y), EASES.smooth(clamp((u - a) / (b - a || 1), 0, 1)))); }
  const v = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(v)); return lerp(pts[j], pts[j + 1], EASES.smooth(v - j));
}
function rampT(r) {
  const key = r.pts ? JSON.stringify(r.pts) : r.id; if (rampTab.has(key)) return rampTab.get(key); if (rampTab.size > 300) rampTab.clear();
  const pts = rampPts(r), n = 256, T = new Float64Array(n + 1); for (let i = 0; i < n; i++) T[i + 1] = T[i] + 1 / n / rampAt(pts, (i + .5) / n); rampTab.set(key, T); return T;
}
const tabAt = (T, u) => { const x = clamp(u, 0, 1) * 256, i = Math.min(255, Math.floor(x)); return lerp(T[i], T[i + 1], x - i); };
const tabInv = (T, y) => { let a = 0, b = 256; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= y ? a = m : b = m; } return (a + (y - T[a]) / (T[b] - T[a] || 1)) / 256; };
const rampK = c => { if (!c.ramp) return 1; const T = rampT(c.ramp); return (c.ramp.b - c.ramp.a) / (tabAt(T, c.ramp.b) - tabAt(T, c.ramp.a)); };
/** Seconds of source a clip consumes. */
const srcLen = c => c.dur * (c.speed || 1) * rampK(c);
const rampFrac = (c, f) => { if (!c.ramp || f <= 0 || f >= 1) return f; const T = rampT(c.ramp), a = tabAt(T, c.ramp.a), b = tabAt(T, c.ramp.b); return (tabInv(T, a + f * (b - a)) - c.ramp.a) / (c.ramp.b - c.ramp.a); };
/** Source time shown at timeline time t. Runs past the clip's edges so transitions can use spare footage. */
function srcAt(c, t) { const f = rampFrac(c, (t - c.start) / c.dur), L = srcLen(c); return (c.in || 0) + L * (c.reverse ? 1 - f : f); }
/** Timeline time at which a source time appears (inverse of srcAt). */
function tlAt(c, s) {
  let f = (s - (c.in || 0)) / srcLen(c); if (c.reverse) f = 1 - f;
  if (c.ramp && f > 0 && f < 1) { const T = rampT(c.ramp), a = tabAt(T, c.ramp.a), b = tabAt(T, c.ramp.b); f = (tabAt(T, c.ramp.a + f * (c.ramp.b - c.ramp.a)) - a) / (b - a); }
  return c.start + f * c.dur;
}
const mediaDur = c => { const m = media.get(c.media); return m && m.kind !== 'image' ? m.dur : Infinity; };

/* ---------- Arrangement ---------- */
const overlaps = (c, s, d) => c.start < s + d - EPS && cend(c) > s + EPS;
/** Nearest free start on a track for something d seconds long. */
function fitFree(track, start, d, skip = new Set()) {
  const o = onTrack(track).filter(c => !skip.has(c.id)); start = Math.max(0, start);
  if (!o.some(c => overlaps(c, start, d))) return start;
  const c = [0, ...o.map(cend), ...o.map(x => x.start - d)].filter(s => s >= -EPS && !o.some(x => overlaps(x, s, d)));
  return Math.max(0, c.sort((a, b) => Math.abs(a - start) - Math.abs(b - start))[0]);
}
/** Clips riding on a main-track clip: they start over it and are no longer than it. */
const riders = m => S.p.link ? S.p.clips.filter(c => c.track !== m.track && !trackOf(c.track)?.locked && c.start >= m.start - EPS && c.start < cend(m) - EPS && c.dur <= m.dur + .5) : [];
/** Close every gap on the main track, carrying riders along. */
function packMain() {
  if (!S.p.magnet) return;
  const list = onTrack(mainTrack().id).sort((a, b) => a.start + a.dur / 2 - b.start - b.dur / 2), moves = [];
  let t = 0;
  for (const c of list) { const d = t - c.start; if (Math.abs(d) > 1e-6) { for (const r of riders(c)) moves.push([r, d]); moves.push([c, d]); } t += c.dur; }
  for (const [c, d] of moves) c.start = Math.max(0, c.start + d);
  settle();
}
/** Push apart anything left overlapping on a track. */
function settle() { for (const tr of S.p.tracks) { let end = 0; for (const c of onTrack(tr.id)) { if (c.start < end - EPS) c.start = end; end = Math.max(end, cend(c)); } } }
function tidy() {
  const m = mainTrack(), used = new Set(S.p.clips.map(c => c.track)); let a = 0;
  S.p.tracks = S.p.tracks.filter(t => t === m || used.has(t.id) || (t.kind === 'a' && !a++ && !S.p.tracks.some(x => x.kind === 'a' && used.has(x.id))));
  for (const c of S.p.clips) if (c.trans && !prevOf(c)) delete c.trans;
}
const prevOf = c => S.p.clips.find(o => o.track === c.track && o !== c && Math.abs(cend(o) - c.start) < .02);
function newTrack(kind) { const t = { id: uid(), kind }; kind === 'v' ? S.p.tracks.unshift(t) : S.p.tracks.push(t); return t; }
/** A track with room for a clip; opens a new one when none has. */
function roomFor(kind, start, d, avoidMain) {
  const m = mainTrack(), ts = S.p.tracks.filter(t => t.kind === kind && !t.locked && !(avoidMain && t === m));
  if (kind === 'v') ts.reverse();
  return ts.find(t => !onTrack(t.id).some(c => overlaps(c, start, d))) || newTrack(kind);
}
/** Place a clip. Footage lands on the main track; titles and shapes go above; sound goes below. */
function addClip(c, opt = {}) {
  c = { id: uid(), start: S.t, dur: 4, in: 0, speed: 1, p: {}, ...c };
  if (opt.track) { c.track = opt.track; const main = opt.track === mainTrack().id && S.p.magnet; if (!main) c.start = fitFree(opt.track, c.start, c.dur); }
  else if (c.type === 'audio') c.track = roomFor('a', c.start, c.dur).id;
  else if (['text', 'shape', 'adjust'].includes(c.type) || opt.overlay) c.track = roomFor('v', c.start, c.dur, true).id;
  else {
    const m = mainTrack(); c.track = m.id;
    if (S.p.magnet) {
      const at = onTrack(m.id).find(o => S.t > o.start + EPS && S.t < cend(o) - EPS);
      c.start = at ? (S.t - at.start < at.dur / 2 ? at.start : cend(at)) - 1e-4 : Math.min(S.t, projMainEnd());
      for (const o of onTrack(m.id)) if (o.start >= c.start - EPS) { for (const r of riders(o)) r.start += c.dur; o.start += c.dur; }
    } else c.start = fitFree(m.id, S.t, c.dur);
  }
  S.p.clips.push(c); packMain(); return c;
}
const projMainEnd = () => onTrack(mainTrack().id).reduce((m, c) => Math.max(m, cend(c)), 0);
function splitClip(c, t) {
  const x = t - c.start; if (x < .03 || x > c.dur - .03) return null;
  const n = clone(c); n.id = uid(); n.start = t; n.dur = c.dur - x; delete n.trans;
  if (isAV(c)) {
    const s = srcAt(c, t), a = c.in, f = rampFrac(c, x / c.dur);
    if (c.ramp) { const u = c.ramp.a + f * (c.ramp.b - c.ramp.a); n.ramp = { ...c.ramp, a: u }; c.ramp = { ...c.ramp, b: u }; }
    if (c.reverse) { n.in = a; c.in = s; } else n.in = s;
  }
  for (const k in c.kf || {}) {
    const v = val(c, k, t), l = c.kf[k].filter(o => o.t < x - .01), r = n.kf[k].filter(o => o.t > x + .01).map(o => ({ ...o, t: o.t - x }));
    c.kf[k] = l.length ? [...l, { t: x, v, e: 'smooth' }] : []; n.kf[k] = r.length ? [{ t: 0, v, e: l.at(-1)?.e || 'smooth' }, ...r] : [];
    if (!l.length) { delete c.kf[k]; setP(c, k, v); } if (!r.length) { delete n.kf[k]; setP(n, k, v); }
  }
  if (n.trig) n.trig.forEach(q => q.t -= x);
  if (c.text?.words) { n.text.words = c.text.words.filter(w => w.s >= x - .02).map(w => ({ ...w, s: w.s - x, e: w.e - x })); c.text.words = c.text.words.filter(w => w.s < x - .02); if (n.text.words.length && c.text.words.length) { n.text.s = n.text.words.map(w => w.w).join(' '); c.text.s = c.text.words.map(w => w.w).join(' '); } }
  c.dur = x; delete c.fadeOut; delete n.fadeIn; if (c.anim) { delete c.anim.out; } if (n.anim) delete n.anim.in;
  S.p.clips.push(n); return n;
}
/** Trim a clip to [from, to] on the timeline. */
function trimTo(c, from, to) {
  if (isAV(c)) {
    const a = srcAt(c, from), b = srcAt(c, to); c.in = Math.min(a, b);
    if (c.ramp) { const r = c.ramp, u = f => clamp(r.a + rampFrac(c, clamp((f - c.start) / c.dur, 0, 1)) * (r.b - r.a), 0, 1); c.ramp = { ...r, a: u(from), b: u(to) }; }
  }
  const d = from - c.start; if (c.kf) for (const k in c.kf) c.kf[k].forEach(o => o.t -= d); c.trig?.forEach(q => q.t -= d);
  if (c.text?.words) c.text.words.forEach(w => { w.s -= d; w.e -= d; });
  c.start = from; c.dur = to - from;
}
function removeClips(ids, ripple) {
  const gone = S.p.clips.filter(c => ids.has(c.id)); S.p.clips = S.p.clips.filter(c => !ids.has(c.id));
  if (ripple) for (const g of gone.sort((a, b) => b.start - a.start)) if (g.track !== mainTrack().id || !S.p.magnet) for (const c of onTrack(g.track)) if (c.start >= g.start) c.start -= g.dur;
  for (const i of ids) S.sel.delete(i); packMain();
}
/** Remove spans of timeline from one clip (jump cuts). Returns seconds removed. */
function cutSpans(c, spans) {
  let cur = c, gone = 0; const kill = new Set(), kept = [c];
  for (const [a, b] of spans.map(([a, b]) => [Math.max(a, c.start), Math.min(b, c.start + c.dur)]).filter(([a, b]) => b - a > .04).sort((x, y) => x[0] - y[0])) {
    if (a > cur.start + .03) { const n = splitClip(cur, a); if (n) { cur = n; kept.push(n); } }
    if (b < cend(cur) - .03) { const n = splitClip(cur, b); kill.add(cur.id); gone += b - a; cur = n; kept.push(n); } else { kill.add(cur.id); gone += cur.dur; break; }
  }
  removeClips(kill, true); return { gone, kept: kept.filter(k => !kill.has(k.id)) };
}

/* ---------- History ---------- */
const Hist = { u: [], r: [], last: '' };
function commit() {
  packMain(); tidy(); const s = JSON.stringify(S.p); if (s !== Hist.last) { if (Hist.last) Hist.u.push(Hist.last); while (Hist.u.length > 100 || Hist.u.length * s.length > 3e7) Hist.u.shift(); Hist.r = []; Hist.last = s; saveSoon(); }
  emit('change');
}
function travel(from, to) { const s = from.pop(); if (!s) return; to.push(Hist.last); Hist.last = s; S.p = JSON.parse(s); for (const i of S.sel) if (!clipOf(i)) S.sel.delete(i); saveSoon(); emit('change'); }
const undo = () => travel(Hist.u, Hist.r), redo = () => travel(Hist.r, Hist.u);
/** Clips grouped together are always chosen together. */
const mates = i => { const g = clipOf(i)?.grp; return g ? S.p.clips.filter(c => c.grp === g).map(c => c.id) : [i]; };
function select(ids, add) { if (!add) S.sel.clear(); const seen = new Set(); for (const i of [].concat(ids || [])) { if (seen.has(i)) continue; const all = mates(i), off = add && S.sel.has(i); for (const k of all) { seen.add(k); off ? S.sel.delete(k) : S.sel.add(k); } } S.transSel = null; emit('select'); }

/* ---------- Media ---------- */
const media = new Map();
function kindOf(f) { const t = f.type || '', x = f.name.split('.').pop().toLowerCase(); if (/^video/.test(t) || /^(mp4|mov|webm|mkv|m4v|avi)$/.test(x)) return 'video'; if (/^audio/.test(t) || /^(mp3|wav|m4a|aac|ogg|flac|opus)$/.test(x)) return 'audio'; if (/^image/.test(t) || /^(png|jpe?g|webp|gif|svg|avif)$/.test(x)) return 'image'; return null; }
async function importFiles(files) {
  const out = [];
  for (const f of files) {
    if (/\.(srt|vtt)$/i.test(f.name)) { importSubs(await f.text()); continue; }
    if (/\.cube$/i.test(f.name)) { await loadLut(f); continue; }
    if (/\.zip$/i.test(f.name)) { await openBundle(f); continue; }
    if (/\.(ttf|otf|woff2?)$/i.test(f.name)) { await addFont(f); continue; }
    const kind = kindOf(f); if (!kind) { toast(`${f.name} is not a video, image or sound file`); continue; }
    const m = { id: uid(), name: f.name, kind, blob: f, size: f.size, at: Date.now() };
    try { await openMedia(m); } catch (e) { toast(`This browser can't play ${f.name}. Try an MP4 (H.264) or WebM version.`); continue; }
    media.set(m.id, m); (S.p.bin ||= []).push(m.id); out.push(m); saveMedia(m); emit('media'); prepare(m);
  }
  if (out.length) saveSoon(); return out;
}
const once = (el, ok, bad = 'error') => new Promise((r, j) => { el.addEventListener(ok, r, { once: true }); el.addEventListener(bad, () => j(el.error || new Error('load')), { once: true }); });
async function openMedia(m) {
  if (m.kind === 'font') { const f = new FontFace(m.name, await m.blob.arrayBuffer()); await f.load(); document.fonts.add(f); return; }
  m.url ||= URL.createObjectURL(m.blob);
  if (m.kind === 'image') { const i = new Image(); i.src = m.url; await i.decode().catch(() => once(i, 'load')); m.img = i; m.w = i.naturalWidth || 1000; m.h = i.naturalHeight || 1000; m.dur = 4; }
  else {
    const v = document.createElement(m.kind); v.preload = 'metadata'; v.muted = true; v.src = m.url; await Promise.race([once(v, 'loadedmetadata'), wait(15000).then(() => { throw new Error('timeout'); })]);
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await Promise.race([once(v, 'durationchange'), wait(4000)]); }
    m.dur = isFinite(v.duration) ? v.duration : 0; m.w = v.videoWidth || 0; m.h = v.videoHeight || 0;
    if (m.kind === 'video' && !m.w) { m.kind = 'audio'; } if (!m.dur) throw new Error('empty'); v.removeAttribute('src'); v.load();
  }
}
/** Slow work done after a file is already usable: sound, waveform, thumbnails. */
let prepQ = Promise.resolve();
/** Slow work after a file is usable. One file at a time: a phone must not hold several whole files in memory at once. */
function prepare(m) { return prepQ = prepQ.then(() => prepareOne(m)).catch(() => { }); }
async function prepareOne(m) {
  if (m.kind === 'font') return;
  if (m.kind === 'image') { m.thumbs = [{ t: 0, c: shrink(m.img, m.w, m.h) }]; emit('media'); return; }
  await Promise.all([decodeSound(m).catch(() => { m.buf = null; }).then(() => { m.soundReady = true; emit('sound', m); }), m.kind === 'video' ? makeThumbs(m).catch(() => { }) : 0]); emit('media');
}
function shrink(src, w, h, H = 72) { const c = document.createElement('canvas'); c.height = H; c.width = Math.max(1, Math.round(H * w / h)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; }
async function makeThumbs(m) {
  const n = clamp(Math.ceil(m.dur / 1.2), 4, 80), ts = Array.from({ length: n }, (_, i) => (i + .3) / n * m.dur); m.thumbs = [];
  try {
    const inp = new Mediabunny.Input({ source: new Mediabunny.BlobSource(m.blob), formats: Mediabunny.ALL_FORMATS }), tr = await inp.getPrimaryVideoTrack();
    if (!tr || !(await tr.canDecode())) throw 0;
    const sink = new Mediabunny.CanvasSink(tr, { height: 72 }); let i = 0;
    for await (const r of sink.canvasesAtTimestamps(ts)) { if (r) m.thumbs.push({ t: ts[i], c: r.canvas }); if (!(++i % 8)) emit('thumbs'); }
    inp.dispose(); if (!m.thumbs.length) throw 0;
  } catch {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = m.url; await once(v, 'loadeddata');
    for (const t of ts.filter((_, i) => i % Math.ceil(n / 30) === 0)) { v.currentTime = t; await Promise.race([once(v, 'seeked'), wait(1500)]); m.thumbs.push({ t, c: shrink(v, m.w, m.h) }); emit('thumbs'); }
    v.removeAttribute('src'); v.load();
  }
  emit('thumbs');
}

/* ---------- Saving: everything stays in this browser's own database ---------- */
let dbp;
const inTime = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error('storage timeout'); })]);
const idb = () => dbp ||= new Promise((r, j) => { const q = indexedDB.open('offcut', 1); q.onupgradeneeded = () => { q.result.createObjectStore('projects', { keyPath: 'id' }); q.result.createObjectStore('media', { keyPath: 'id' }); }; q.onsuccess = () => { const d = q.result; d.onclose = () => { dbp = null; }; r(d); }; q.onerror = () => j(q.error); });
/** A phone can cut a page off from its storage while another app is open. The old connection then fails, or never answers, so open a new one and try again.
    Only projects are timed: footage is big, and may honestly take a while. */
async function store(name, mode, f) {
  const once2 = async () => { const d = await inTime(idb(), 5000), p = new Promise((r, j) => { const x = d.transaction(name, mode), q = f(x.objectStore(name)); x.oncomplete = () => r(q?.result); x.onerror = x.onabort = () => j(x.error); }); return name === 'projects' ? inTime(p, 5000) : p; };
  try { return await once2(); } catch (e) { if (e?.name === 'QuotaExceededError' || e?.name === 'DataCloneError') throw e; const old = dbp; dbp = null; old?.then(d => d.close()).catch(() => { }); return once2(); }
}
let saveT, saveOk = true;
function saveSoon() { clearTimeout(saveT); emit('save', 'saving'); saveT = setTimeout(saveNow, 700); }
async function saveNow() {
  clearTimeout(saveT);
  /* Taken now, not when storage answers: another project may be open by then. */
  let thumb = ''; try { thumb = posterFrame(); } catch { } const rec = { id: S.p.id, name: S.p.name, updated: Date.now(), dur: projDur(), json: JSON.stringify(S.p), thumb };
  try { await store('projects', 'readwrite', s => s.put(rec)); try { if (S.p.id === rec.id) localStorage.offcutLast = rec.id; } catch { } saveOk = true; emit('save', 'saved'); }
  catch { saveOk = false; emit('save', 'off'); }
}
async function saveMedia(m) { try { await store('media', 'readwrite', s => s.put({ id: m.id, name: m.name, kind: m.kind, blob: m.blob, synth: m.synth, dur: m.dur, w: m.w, h: m.h, words: m.words, matte: m.matte && { ...m.matte }, stab: m.stab })); navigator.storage?.persist?.(); } catch { if (m.blob) toast('No room to store this file here. Save the project as a file before you close the tab.'); } }
async function restoreMedia(rec) {
  const m = { ...rec }; if (m.synth) return synthEntry(m.synth, m);
  await openMedia(m); media.set(m.id, m); prepare(m); return m;
}
async function loadProject(p) {
  const ids = new Set([...(p.bin || []), ...(p.fonts || []).map(f => f.id), ...p.clips.map(c => c.media).filter(Boolean)]), lost = [];
  for (const id of ids) if (!media.has(id)) { let r; try { r = await store('media', 'readonly', s => s.get(id)); } catch { } try { if (!r) throw 0; await restoreMedia(r); } catch { lost.push(id); } }
  openProject(p); if (lost.length) toast(`${lost.length} file${lost.length > 1 ? 's are' : ' is'} missing from this browser. Those clips will show black.`);
}
function openProject(p) { stop(); S.p = p; S.sel.clear(); S.t = 0; Hist.u = []; Hist.r = []; Hist.last = ''; emit('open'); commit(); emit('media'); }
const listProjects = () => store('projects', 'readonly', s => s.getAll()).then(a => a.sort((x, y) => y.updated - x.updated));

/* ---------- Project files: a plain .zip holding project.json and the footage ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return b => { let c = -1; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
async function zip(files) {
  const parts = [], dir = []; let off = 0; const enc = new TextEncoder();
  for (const [name, data] of files) {
    const n = enc.encode(name), b = new Uint8Array(data instanceof Blob ? await data.arrayBuffer() : data), crc = CRC(b);
    const hd = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const p2 = x => { v.setUint16(o, x, true); o += 2; }, p4 = x => { v.setUint32(o, x, true); o += 4; }; p4(sig); if (extra) p2(20); p2(20); p2(0x800); p2(0); p2(0); p2(0x21); p4(crc); p4(b.length); p4(b.length); p2(n.length); p2(0); if (extra) { p2(0); p2(0); p2(0); p4(0); p4(off); } return v.buffer; };
    dir.push(hd(0x02014b50, true), n); parts.push(hd(0x04034b50), n, b); off += 30 + n.length + b.length;
  }
  const ds = dir.reduce((s, x) => s + (x.byteLength ?? x.length), 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
async function unzip(blob) {
  const out = new Map(); let o = 0;
  while (o + 30 < blob.size) { const v = new DataView(await blob.slice(o, o + 30).arrayBuffer()); if (v.getUint32(0, true) !== 0x04034b50 || v.getUint16(8, true)) break; const sz = v.getUint32(18, true), nl = v.getUint16(26, true), xl = v.getUint16(28, true); const n = await blob.slice(o + 30, o + 30 + nl).text(); out.set(n, blob.slice(o + 30 + nl + xl, o + 30 + nl + xl + sz)); o += 30 + nl + xl + sz; }
  return out;
}
async function saveBundle() {
  const ids = [...new Set([...(S.p.bin || []), ...(S.p.fonts || []).map(f => f.id), ...S.p.clips.map(c => c.media).filter(Boolean)])].map(i => media.get(i)).filter(Boolean);
  const files = [['project.json', new TextEncoder().encode(JSON.stringify({ offcut: 1, project: S.p, media: ids.map(m => ({ id: m.id, name: m.name, kind: m.kind, synth: m.synth, type: m.blob?.type, words: m.words, matte: m.matte && { ...m.matte, d: 0 } })) }))]];
  for (const m of ids) { if (m.blob) files.push(['media/' + m.id, m.blob]); if (m.matte) files.push(['matte/' + m.id, m.matte.d]); }
  await saveFile(S.p.name + '.offcut.zip', await zip(files));
}
async function openBundle(f) {
  const z = await unzip(f), j = z.get('project.json'); if (!j) return toast('That zip is not an Offcut project');
  let d; try { d = JSON.parse(await j.text()); } catch { return toast('That project file is damaged'); }
  for (const r of d.media || []) if (!media.has(r.id)) { const b = z.get('media/' + r.id); const m = { ...r, blob: b && new Blob([b], { type: r.type }) }, mt = z.get('matte/' + r.id); if (m.matte) { if (mt) m.matte.d = new Uint8Array(await mt.arrayBuffer()); else delete m.matte; } try { await restoreMedia(m); saveMedia(m); } catch { } }
  openProject(d.project); toast(`Opened ${d.project.name}`);
}

/** Hand a finished file to the person: through claude.ai when hosted there, or as an ordinary download. */
const downloadsReady = (async () => { try { return self.claude?.use ? await self.claude.use('downloads') : undefined; } catch { return null; } })();
async function saveFile(name, data) {
  name = name.replace(/[\\/:*?"<>|]+/g, ' ').trim(); const blob = data instanceof Blob ? data : new Blob([data]);
  if (self.claude?.use) {
    const d = await downloadsReady; if (!d) { toast('Saving files is switched off in this view. Open the page on claude.ai in a browser.'); return false; }
    try { await d.save({ filename: name, data: blob }); toast(`Saved ${name}`); return true; } catch (e) { if (e?.code !== 'declined') toast(e?.code === 'too_large' ? 'That file is too large to save here. Try a lower resolution.' : 'The file could not be saved. Try again.'); return false; }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
