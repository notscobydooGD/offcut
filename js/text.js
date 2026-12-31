'use strict';
/* Titles, captions and shapes, drawn with canvas 2D at the size they will be seen. */
const FONTS = ['Archivo', 'Archivo Black', 'Anton', 'Bebas Neue', 'Poppins', 'Montserrat', 'Oswald', 'Playfair Display', 'DM Serif Display', 'Abril Fatface', 'Lora', 'Space Mono', 'Permanent Marker', 'Caveat', 'Pacifico', 'Bangers', 'Rubik Mono One', 'Righteous', 'Shrikhand', 'Special Elite', 'Press Start 2P', 'Pixelify Sans', 'VT323', 'Orbitron', 'Audiowide', 'Russo One', 'Black Ops One', 'Bungee', 'Luckiest Guy', 'Lilita One', 'Titan One', 'Fredoka', 'Passion One', 'Creepster', 'Monoton', 'Cinzel', 'Satisfy', 'Dancing Script'];
const fontWait = {};
/** Ask the browser for a face before drawing with it; redraw once it lands. */
function needFont(f, w) { const k = w + f; if (k in fontWait) return; fontWait[k] = document.fonts.load(`${w} 40px "${f}"`, 'Ag').then(() => { rasters.clear(); emit('redraw'); clearTimeout(fontWait.t); fontWait.t = setTimeout(() => emit('fonts'), 250); }, () => { }); }
const allFonts = () => Promise.all(S.p.clips.filter(c => c.text).map(c => document.fonts.load(`${c.text.italic ? 'italic ' : ''}${c.text.weight || 700} 40px "${c.text.font}"`, 'Ag').catch(() => { })));
const TEXT0 = { s: 'Your title', font: 'Archivo', size: 96, weight: 700, color: '#ffffff', align: 'center', lh: 1.1, ls: 0, wrap: .84, stroke: 0, strokeColor: '#000000', shadow: 0, shadowColor: '#000000', bg: '', pad: .3, round: .25 };
const TXT_IN = { none: 'None', type: 'Typewriter', words: 'Word by word', rise: 'Letters rise', drop: 'Letters drop', scatter: 'Scatter in' };
const TXT_HL = { none: 'None', color: 'Colour', box: 'Box', grow: 'Grow', reveal: 'Reveal', dim: 'Dim others' };
const TEXT_STYLES = [
  ['Plain', { font: 'Archivo', weight: 700, size: 96 }], ['Headline', { font: 'Anton', weight: 400, size: 170, upper: true, lh: 1 }], ['Quiet serif', { font: 'Playfair Display', weight: 600, size: 110 }], ['Marker', { font: 'Permanent Marker', weight: 400, size: 116, color: '#ffe14d' }],
  ['Label', { font: 'Archivo', weight: 700, size: 58, color: '#1f1e1d', bg: '#ffffff', pad: .42, round: .12 }], ['Sticker', { font: 'Rubik Mono One', weight: 400, size: 88, color: '#ff5436', stroke: .2, strokeColor: '#ffffff', shadow: .1 }], ['Comic', { font: 'Bangers', weight: 400, size: 150, color: '#ffd23f', stroke: .11, strokeColor: '#1f1e1d', ls: .03 }], ['Poster', { font: 'Abril Fatface', weight: 400, size: 150, color: '#ffb3a1' }],
  ['Script', { font: 'Pacifico', weight: 400, size: 128 }], ['Typed', { font: 'Special Elite', weight: 400, size: 76, color: '#f6f1e4' }], ['Fade fill', { font: 'Archivo Black', weight: 400, size: 140, color: '#fff3d6', color2: '#ff5436' }], ['Outline', { font: 'Archivo Black', weight: 400, size: 150, color: '#00000000', stroke: .035, strokeColor: '#ffffff', upper: true }],
];
const CAP_STYLES = [
  ['Clean', { font: 'Archivo', weight: 700, size: 62, color: '#ffffff', shadow: .16, wrap: .8, hl: 'none' }], ['Highlighter', { font: 'Archivo Black', weight: 400, size: 68, color: '#ffffff', stroke: .13, strokeColor: '#161514', wrap: .8, hl: 'color', hlColor: '#ffd23f' }], ['Block', { font: 'Poppins', weight: 700, size: 60, color: '#ffffff', shadow: .12, wrap: .8, hl: 'box', hlColor: '#ff5436' }],
  ['Big beat', { font: 'Anton', weight: 400, size: 112, color: '#ffffff', stroke: .09, strokeColor: '#161514', upper: true, wrap: .8, hl: 'grow', hlColor: '#8fd0ff' }], ['Build', { font: 'Montserrat', weight: 800, size: 64, color: '#ffffff', shadow: .2, wrap: .8, hl: 'reveal' }], ['Subtitle bar', { font: 'Archivo', weight: 600, size: 50, color: '#ffffff', bg: '#161514cc', pad: .34, round: .12, wrap: .84, hl: 'none' }],
];
const SHAPES = { rect: 'Rectangle', round: 'Rounded', circle: 'Circle', tri: 'Triangle', star: 'Star', heart: 'Heart', arrow: 'Arrow', line: 'Line', bubble: 'Speech bubble', burst: 'Burst', ring: 'Ring', brush: 'Marker swipe', frame: 'Frame', progress: 'Progress bar', count: 'Countdown', timer: 'Timer' };
const rasters = new Map(), mctx = document.createElement('canvas').getContext('2d');
let rver = 0;

/** Break text into lines of words with their measured boxes, in project pixels. */
function layoutText(x, u) {
  const px = x.size * u, ctx = mctx; ctx.font = `${x.italic ? 'italic ' : ''}${x.weight} ${px}px "${x.font}", Archivo, sans-serif`; const ls = (x.ls || 0) * px, W = t => ctx.measureText(t).width + ls * [...t].length, sp = W(' '), max = x.wrap * S.p.w, lines = [];
  let i = 0; for (const para of (x.upper ? x.s.toUpperCase() : x.s).split('\n')) { let l = { w: 0, words: [] }; lines.push(l); for (const w of para.split(/\s+/)) { if (!w) continue; const ww = W(w); if (l.words.length && l.w + sp + ww > max) { l = { w: 0, words: [] }; lines.push(l); } const at = l.words.length ? l.w + sp : 0; l.words.push({ t: w, x: at, w: ww, i: i++ }); l.w = at + ww; } }
  return { px, ls, lines, w: Math.max(1, ...lines.map(l => l.w)), lh: px * x.lh, h: lines.length * px * x.lh, n: i };
}
function drawText(c, t, q) {
  const x = { ...TEXT0, ...c.text }, u = Math.min(S.p.w, S.p.h) / 1080, lt = t - c.start; needFont(x.font, x.weight); if (x.count) x.s = countText(x, lt, c.dur);
  const L = layoutText(x, u), hl = x.hl || 'none', timed = x.words?.length && hl !== 'none', act = timed ? x.words.findIndex((w, i) => lt >= w.s - .02 && lt < (x.words[i + 1]?.s ?? 1e9)) : -1;
  const ti = c.tanim?.type && c.tanim.type !== 'none' && lt < c.tanim.dur + .05 && !atRest(c, lt) ? c.tanim : null, live = timed || ti, sc = clamp(q * Math.min(3, Math.max(.2, val(c, 'scale', t))), .1, 6), key = JSON.stringify(x) + sc.toFixed(2) + S.p.w + (live ? '|' + (ti ? lt.toFixed(3) : '') + '|' + act + (timed && act >= 0 ? clamp((lt - x.words[act].s) / .14, 0, 1).toFixed(2) : '') : '');
  const old = rasters.get(c.id); if (old?.key === key) return old;
  const pad = L.px * (.35 + x.stroke + x.shadow * 1.5 + (x.bg ? x.pad : 0) + (x.glow || 0) * 1.1 + (x.depth || 0)) + 4, w = L.w + pad * 2, H = L.h + pad * 2, cv = old?.flat || old?.cv || document.createElement('canvas'), k = Math.min(sc, 4096 / w, 4096 / H);
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(H * k); const g = cv.getContext('2d'); g.scale(k, k); g.font = `${x.italic ? 'italic ' : ''}${x.weight} ${L.px}px "${x.font}", Archivo, sans-serif`; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if ('letterSpacing' in g) g.letterSpacing = L.ls + 'px';
  const m = g.measureText('Hg'), asc = m.fontBoundingBoxAscent || L.px * .9, des = m.fontBoundingBoxDescent || L.px * .25, base = (L.lh - asc - des) / 2 + asc, off = l => x.align === 'left' ? 0 : x.align === 'right' ? L.w - l.w : (L.w - l.w) / 2;
  if (x.bg) { g.fillStyle = x.bg; const p = x.pad * L.px * .6; g.beginPath(); L.lines.forEach((l, i) => { if (l.w) g.roundRect(pad + off(l) - p, pad + i * L.lh - p * .35, l.w + p * 2, L.lh + p * .7, x.round * L.px); }); g.fill(); }
  let fill = x.color; if (x.color2) { fill = g.createLinearGradient(0, pad, 0, pad + L.h); fill.addColorStop(.1, x.color); fill.addColorStop(.95, x.color2); }
  const put = (s, X, Y, col) => {
    if (x.depth) { const d = x.depth * L.px, n = clamp(Math.ceil(d * k / 1.5), 2, 90); g.fillStyle = g.strokeStyle = x.depthColor || '#7a1f0c'; g.lineWidth = x.stroke * L.px * 2; for (let i = n; i > 0; i--) { const o = d * i / n; if (x.stroke) g.strokeText(s, X + o * .55, Y + o); g.fillText(s, X + o * .55, Y + o); } }
    if (x.glow) { g.save(); g.shadowColor = x.glowColor || '#ff2ec4'; g.fillStyle = x.stroke ? x.strokeColor : col; for (const b of [.25, .6, 1]) { g.shadowBlur = x.glow * L.px * b * k; g.fillText(s, X, Y); } g.restore(); }
    if (x.shadow) { g.save(); g.shadowColor = x.shadowColor; g.shadowBlur = x.shadow * L.px * .5 * k; g.shadowOffsetY = x.shadow * L.px * .32 * k; g.fillStyle = x.stroke ? x.strokeColor : (typeof col === 'string' && col.length === 9 ? x.shadowColor : col); g.fillText(s, X, Y); g.restore(); }
    if (x.stroke) { g.lineWidth = x.stroke * L.px * 2; g.strokeStyle = x.strokeColor; if (x.color.length === 9 && x.color.endsWith('00')) { g.lineWidth /= 2; g.strokeText(s, X, Y); return; } g.strokeText(s, X, Y); }
    g.fillStyle = col; g.fillText(s, X, Y);
  };
  const chars = L.lines.reduce((s, l) => s + l.words.reduce((a, b) => a + [...b.t].length, 0), 0); let ci = 0;
  L.lines.forEach((l, li) => l.words.forEach(wd => {
    const X = pad + off(l) + wd.x, Y = pad + li * L.lh + base; let col = fill; g.save();
    const on = timed && wd.i === act, past = timed && wd.i <= act, kk = on ? clamp((lt - x.words[act].s) / .14, 0, 1) : 1;
    if (timed) {
      if (hl === 'color' && on) col = x.hlColor || '#ffd23f'; if (hl === 'dim' && !on) g.globalAlpha = .42; if (hl === 'reveal') g.globalAlpha = past ? kk : 0;
      if (hl === 'box' && on) { g.fillStyle = x.hlColor || '#ff5436'; g.beginPath(); g.roundRect(X - L.px * .16, pad + li * L.lh + (L.lh - L.px * 1.16) / 2, wd.w + L.px * .32, L.px * 1.16, L.px * .16); g.fill(); }
      if (hl === 'grow' && on) { col = x.hlColor || '#8fd0ff'; const z = 1 + .16 * EASES.back(kk); g.translate(X + wd.w / 2, Y - L.px * .35); g.scale(z, z); g.translate(-X - wd.w / 2, -Y + L.px * .35); }
    }
    if (!ti) put(wd.t, X, Y, col);
    else if (ti.type === 'words') { const r = clamp((lt / ti.dur * (L.n + 1.5) - wd.i) / 1.5, 0, 1), z = .5 + .5 * EASES.back(r); if (r > 0) { g.globalAlpha = Math.min(1, r * 3); g.translate(X + wd.w / 2, Y - L.px * .3); g.scale(z, z); g.translate(-X - wd.w / 2, -Y + L.px * .3); put(wd.t, X, Y, col); } }
    else { let pre = ''; for (const ch of wd.t) { const spread = ti.type === 'type' ? .01 : 5, r = clamp((lt / ti.dur * (chars + spread) - ci) / spread, 0, 1), e = EASES.out(r); if (r > 0) { g.save(); g.globalAlpha = ti.type === 'type' ? 1 : Math.min(1, r * 2); const cx = X + (pre ? g.measureText(pre).width : 0); if (ti.type === 'rise') g.translate(0, (1 - e) * L.px * .8); if (ti.type === 'drop') g.translate(0, -(1 - EASES.bounce(r)) * L.px * .9); if (ti.type === 'scatter') { const a = ci * 2.4; g.translate(Math.cos(a) * (1 - e) * L.px * 2, Math.sin(a * 1.7) * (1 - e) * L.px * 1.6); } put(ch, cx, Y, col); g.restore(); } pre += ch; ci++; } }
    g.restore();
  }));
  const r = { cv, key, ver: ++rver, w, h: H }; if (x.curve) { const b = bendText(cv, k, w, H, x.curve, old?.flat && old.cv); Object.assign(r, { cv: b.cv, flat: cv, w: b.w, h: b.h }); } rasters.set(c.id, r); return r;
}
/** Text that counts: # in the title is swapped for the number at this moment. */
function countText(x, lt, dur) { const n = x.count, f = clamp(lt / Math.max(.05, Math.min(n.over || dur * .8, dur)), 0, 1), v = lerp(n.from, n.to, n.ease ? EASES.out(f) : f), s = v.toFixed(n.dp || 0).replace(/\B(?=(\d{3})+(?!\d))/g, n.dp ? '' : n.commas ? ',' : ''); return x.s.includes('#') ? x.s.replace(/#/g, () => s) : s; }
/** Wrap finished text round a circle, a narrow slice at a time: above 0 arches up, below 0 sags down, 1 closes the ring. */
function bendText(src, k, w, H, amt, out) {
  const A0 = clamp(Math.abs(amt), .02, 1) * Math.PI * 2, R = Math.max(w / A0, H * .55), A = w / R, up = amt > 0, Ro = R + H / 2, h2 = A / 2, bx = h2 >= Math.PI / 2 ? Ro : Ro * Math.sin(h2) + H * .1, cosA = Math.cos(h2), low = cosA > 0 ? -(R - H / 2) * cosA : -Ro * cosA, W2 = bx * 2, H2 = low + Ro, cv = out || document.createElement('canvas'), z = Math.min(k, 4096 / W2, 4096 / H2);
  cv.width = Math.ceil(W2 * z); cv.height = Math.ceil(H2 * z); const g = cv.getContext('2d'); g.scale(z, z); g.translate(bx, up ? Ro : low); const st = 2, n = Math.ceil(src.width / st), dx = w / n, wide = dx * Ro / R + .6;
  for (let i = 0; i < n; i++) { const a = ((i + .5) * dx - w / 2) / R; g.save(); g.rotate(up ? a : -a); g.drawImage(src, i * st, 0, Math.min(st, src.width - i * st), src.height, -wide / 2, up ? -R - H / 2 : R - H / 2, wide, H); g.restore(); }
  return { cv, w: W2, h: H2 };
}
function drawShape(c, t, q) {
  if (c.shape.kind.startsWith('viz:')) return drawViz(c, t, q); if (c.shape.kind.includes(':')) return drawLive(c, t, q);
  const s = c.shape, u = Math.min(S.p.w, S.p.h) / 1080, w = (s.w || 360) * u, H = (s.h || 360) * u, lt = t - c.start, f = clamp(lt / c.dur, 0, 1), live = ['progress', 'count', 'timer'].includes(s.kind) ? (s.kind === 'progress' ? f.toFixed(4) : s.kind === 'count' ? lt.toFixed(2) : lt.toFixed(1)) : '', sc = clamp(q * Math.min(4, val(c, 'scale', t)), .1, 6);
  const key = JSON.stringify(s) + sc.toFixed(2) + live + S.p.w, old = rasters.get(c.id); if (old?.key === key) return old;
  const sw = (s.stroke || 0) * u, pad = sw + 6, cv = old?.cv || document.createElement('canvas'), k = Math.min(sc, 4096 / (w + pad * 2), 4096 / (H + pad * 2)); cv.width = Math.ceil((w + pad * 2) * k); cv.height = Math.ceil((H + pad * 2) * k);
  const g = cv.getContext('2d'); g.scale(k, k); g.translate(pad, pad); g.fillStyle = s.fill; g.strokeStyle = s.strokeColor || '#ffffff'; g.lineWidth = sw; g.lineJoin = 'round'; g.lineCap = 'round'; const cx = w / 2, cy = H / 2, r = Math.min(w, H) / 2; g.beginPath(); let line = false;
  const poly = p => p.forEach(([a, b], i) => i ? g.lineTo(a * w, b * H) : g.moveTo(a * w, b * H));
  switch (s.kind) {
    case 'rect': g.rect(0, 0, w, H); break; case 'round': g.roundRect(0, 0, w, H, r * .4); break; case 'circle': g.ellipse(cx, cy, cx, cy, 0, 0, 7); break; case 'tri': poly([[.5, 0], [1, 1], [0, 1]]); g.closePath(); break;
    case 'star': case 'burst': { const n = s.kind === 'star' ? 5 : 16, i = s.kind === 'star' ? .42 : .74; for (let a = 0; a < n * 2; a++) { const R = a % 2 ? i : 1, A = a * Math.PI / n - Math.PI / 2; g.lineTo(cx + Math.cos(A) * cx * R, cy + Math.sin(A) * cy * R); } g.closePath(); break; }
    case 'heart': g.moveTo(cx, H * .96); g.bezierCurveTo(-w * .3, H * .5, w * .12, -H * .18, cx, H * .24); g.bezierCurveTo(w * .88, -H * .18, w * 1.3, H * .5, cx, H * .96); break;
    case 'arrow': poly([[0, .36], [.58, .36], [.58, .06], [1, .5], [.58, .94], [.58, .64], [0, .64]]); g.closePath(); break; case 'line': g.roundRect(0, 0, w, H, H / 2); break;
    case 'bubble': g.roundRect(0, 0, w, H * .8, r * .36); g.moveTo(w * .2, H * .78); g.lineTo(w * .16, H); g.lineTo(w * .42, H * .78); break;
    case 'ring': g.ellipse(cx, cy, cx * .92, cy * .92, 0, 0, 7); line = r * .16; break; case 'frame': g.rect(0, 0, w, H); line = (s.thick || 14) * u; break;
    case 'brush': for (let i = 0; i <= 20; i++) g.lineTo(i / 20 * w, H * (.12 + .1 * Math.sin(i * 1.7))); for (let i = 20; i >= 0; i--) g.lineTo(i / 20 * w + (i % 2 ? 5 : -5) * u, H * (.88 + .1 * Math.sin(i * 2.3))); g.closePath(); break;
    case 'progress': g.globalAlpha = .28; g.roundRect(0, 0, w, H, H / 2); g.fill(); g.globalAlpha = 1; g.beginPath(); g.roundRect(0, 0, Math.max(H, w * f), H, H / 2); break;
    case 'count': case 'timer': { const left = Math.max(0, c.dur - lt), n = s.kind === 'count' ? Math.ceil(left) : 0, tx = s.kind === 'count' ? String(n) : fmt(lt) + '.' + Math.floor(lt * 10 % 10), p = s.kind === 'count' ? 1 - (left - Math.floor(left - 1e-6)) : 0; needFont('Archivo Black', 400); if (s.kind === 'count') { g.lineWidth = r * .1; g.strokeStyle = s.fill; g.globalAlpha = .25; g.arc(cx, cy, r * .9, 0, 7); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(cx, cy, r * .9, -Math.PI / 2, -Math.PI / 2 + (1 - p) * Math.PI * 2); g.stroke(); } g.font = `400 ${s.kind === 'count' ? r * 1.05 : H * .8}px "Archivo Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx, cx, cy + r * .06); g.beginPath(); break; }
  }
  if (line) { g.lineWidth = line; g.strokeStyle = s.fill; g.stroke(); } else { g.fill(); if (sw) g.stroke(); }
  const o = { cv, key, ver: ++rver, w: w + pad * 2, h: H + pad * 2 }; rasters.set(c.id, o); return o;
}
const rasterClip = (c, t, q) => c.type === 'text' ? drawText(c, t, q) : drawShape(c, t, q);

/* Subtitles in and out */
const tcode = (t, s) => { const ms = Math.round(t * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 36e5))}:${p(Math.floor(ms / 6e4) % 60)}:${p(Math.floor(ms / 1000) % 60)}${s}${p(ms % 1000, 3)}`; };
const captionClips = () => S.p.clips.filter(c => c.text?.cap).sort((a, b) => a.start - b.start);
const toSrt = () => captionClips().map((c, i) => `${i + 1}\n${tcode(c.start, ',')} --> ${tcode(cend(c), ',')}\n${c.text.s}\n`).join('\n');
function parseSubs(s) { const T = x => { const p = x.replace(',', '.').split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); }; return s.replace(/\r/g, '').split(/\n{2,}/).map(b => { const m = b.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n([\s\S]+)/); return m && { s: T(m[1]), e: T(m[2]), text: m[3].replace(/<[^>]+>/g, '').trim() }; }).filter(Boolean); }
/** Put timed lines on a caption track, in one of the caption styles. */
function addCaptions(lines, style = S.capStyle || 1, replace = true) {
  if (replace) S.p.clips = S.p.clips.filter(c => !c.text?.cap); const st = CAP_STYLES[style][1]; if (!lines.length) return; const tr = newTrack('v'); tr.name = 'Captions'; let end = 0;
  for (const l of lines) { const start = Math.max(l.s, end), dur = Math.max(.25, l.e - start); end = start + dur; const words = (l.words || spread(l.text, l.e - l.s)).map(w => ({ w: w.w, s: +(w.s - (l.words ? start : 0)).toFixed(3), e: +(w.e - (l.words ? start : 0)).toFixed(3) })); S.p.clips.push({ id: uid(), track: tr.id, type: 'text', start, dur, in: 0, speed: 1, p: { y: S.p.h > S.p.w ? .22 : .36 }, text: { ...TEXT0, ...st, s: l.text, words, cap: true } }); }
  commit();
}
/** Share a duration between words by length when no real timing exists. */
function spread(text, d) { const w = text.split(/\s+/).filter(Boolean), L = w.map(x => x.length + 2), T = L.reduce((a, b) => a + b, 0); let t = 0; return w.map((x, i) => { const s = t; t += L[i] / T * d; return { w: x, s, e: t }; }); }
function importSubs(s) { const l = parseSubs(s); if (!l.length) return toast('No subtitle lines found in that file'); addCaptions(l); toast(`Added ${l.length} captions`); }
/** Group timed words into short readable lines. */
function groupWords(ws, maxChars, maxGap = .6) { const out = []; let l = null; for (const w of ws) { if (!l || w.s - l.e > maxGap || l.text.length + w.w.length + 1 > maxChars || (/[.!?]$/.test(l.text) && l.text.length > 8)) out.push(l = { s: w.s, e: w.e, text: w.w, words: [w] }); else { l.text += ' ' + w.w; l.e = w.e; l.words.push(w); } } out.forEach((a, i) => { const n = out[i + 1]; a.e = Math.min(a.e + .25, n ? n.s : a.e + .25); }); return out; }

/* Colour lookup tables (.cube) */
async function loadLut(f) {
  const s = await f.text(), n = +(s.match(/LUT_3D_SIZE\s+(\d+)/) || [])[1]; if (!n || n > 65) return toast('That is not a 3D .cube colour table'); const v = s.split('\n').map(l => l.trim()).filter(l => /^[-\d.]/.test(l)).slice(0, n * n * n); if (v.length < n * n * n) return toast('That .cube file is incomplete');
  const step = n > 33 ? (n - 1) / 32 : 1, N = n > 33 ? 33 : n, d = new Uint8Array(N * N * N * 3); let o = 0; for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { const l = v[Math.round(r * step) + Math.round(g * step) * n + Math.round(b * step) * n * n].split(/\s+/); for (let i = 0; i < 3; i++) d[o++] = clamp(Math.round(+l[i] * 255), 0, 255); }
  let b = ''; for (let i = 0; i < d.length; i += 8192) b += String.fromCharCode(...d.subarray(i, i + 8192)); const id = uid(); (S.p.luts ||= {})[id] = { name: f.name.replace(/\.cube$/i, ''), n: N, d: btoa(b) }; const t = selected().filter(isVisual); t.forEach(c => c.lut = id); commit(); toast(t.length ? 'Colour table applied' : 'Colour table added. Pick it under Colour.');
}
