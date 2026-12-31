'use strict';
/* Resize: a full-screen crop for one clip, with frame shapes and straightening. The project's own frame is left alone. */
const CROP_RATIOS = [['Custom', 0], ['9:16', 9 / 16], ['16:9', 16 / 9], ['1:1', 1], ['4:3', 4 / 3], ['2:1', 2], ['3:4', 3 / 4], ['4:5', 4 / 5], ['21:9', 21 / 9], ['2.35:1', 2.35]];
let RZ = null;
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function openResize() {
  if (RZ) return;
  const pic = x => x && (x.type === 'video' || x.type === 'image'), c = selected().find(pic) || (!selected().length ? underHead() : null), m = pic(c) ? media.get(c.media) : null;
  if (!m?.w) return toast('Select a video or photo first.');
  stop(); closeSheet();
  const at = S.t >= c.start && S.t < cend(c) ? S.t : c.start, v = k => val(c, k, at), fx = c.flipH ? -1 : 1, fy = c.flipV ? -1 : 1;
  /* The screen shows the picture the way the clip does, so a flipped clip has its sides swapped here. */
  const l = v(fx < 0 ? 'cr' : 'cl'), r = v(fx < 0 ? 'cl' : 'cr'), t = v(fy < 0 ? 'cb' : 'ct'), b = v(fy < 0 ? 'ct' : 'cb');
  const box = { x: l, y: t, w: Math.max(.02, 1 - l - r), h: Math.max(.02, 1 - t - b) }, ang = v('str') * fx * fy, shape = box.w * m.w / (box.h * m.h);
  const ratio = box.w > .999 && box.h > .999 ? 0 : CROP_RATIOS.find(([, q]) => q && Math.abs(shape / q - 1) < .008)?.[1] || 0;
  RZ = { id: c.id, m, nw: m.w, nh: m.h, fx, fy, box, ang, ratio, pos: at - c.start, start: { box: { ...box }, ang } };

  const cv = RZ.cv = h('canvas', { 'aria-label': 'Crop area. Drag the corners, the edges or the middle.' }), stage = h('div', { class: 'rzstage' }, cv), dial = RZ.dial = h('canvas', { class: 'rzdial' });
  for (const [k, x] of [['role', 'slider'], ['tabindex', '0'], ['aria-label', 'Rotate'], ['aria-valuemin', '-45'], ['aria-valuemax', '45']]) dial.setAttribute(k, x);
  RZ.now = h('span', {}, mmss(RZ.pos)); RZ.deg = h('span', { class: 'rzdeg' });
  const scrub = h('input', { type: 'range', 'aria-label': 'Preview position', oninput: () => { RZ.pos = +scrub.value; scrub.style.setProperty('--f', RZ.pos / c.dur * 100 + '%'); seekResize(); } }); scrub.min = 0; scrub.max = c.dur; scrub.step = .01; scrub.value = RZ.pos; scrub.style.setProperty('--f', RZ.pos / c.dur * 100 + '%');
  RZ.chips = h('div', { class: 'rzratios' }, ...CROP_RATIOS.map(([n, q]) => h('button', { onclick: () => pickShape(q) }, h('i', {}, q ? h('b', { style: { width: (q >= 1 ? 30 : 30 * q) + 'px', height: (q >= 1 ? 30 / q : 30) + 'px' } }) : icon('crop', 24)), h('span', {}, n))));
  const d = RZ.d = h('dialog', { id: 'rz' },
    h('header', {}, h('button', { class: 'mini', 'aria-label': 'Cancel', onclick: closeResize }, icon('x', 22)), h('h2', {}, 'Resize'), h('button', { class: 'mini', 'aria-label': 'Done', onclick: applyResize }, icon('ok', 24))),
    stage, m.kind === 'video' ? h('div', { class: 'rzscrub' }, RZ.now, scrub, h('span', {}, mmss(Math.round(c.dur)))) : '',
    h('div', { class: 'rzbody' }, h('h3', {}, 'Rotate', RZ.deg), dial, h('h3', {}, 'Aspect ratio'), RZ.chips, btn('Reset', resetResize, '', 'reset')));
  d.setAttribute('aria-label', 'Resize'); d.addEventListener('cancel', e => { e.preventDefault(); closeResize(); });
  document.body.append(d); d.showModal(); bindCrop(cv); bindDial(dial);
  loadCropFrame(); markShape(); RZ.watch = new ResizeObserver(layoutResize); RZ.watch.observe(stage); layoutResize();
}
/** The frame being cropped. A thumbnail stands in until the video has found the exact moment. */
function loadCropFrame() {
  const { m, nw, nh } = RZ, s = Math.min(1, 1280 / Math.max(nw, nh)), f = RZ.frame = document.createElement('canvas'); f.width = Math.max(1, Math.round(nw * s)); f.height = Math.max(1, Math.round(nh * s)); const g = f.getContext('2d');
  if (m.kind === 'image') return void g.drawImage(m.pic || m.img, 0, 0, f.width, f.height);
  const th = (m.thumbs || []).reduce((a, x) => !a || Math.abs(x.t - RZ.pos) < Math.abs(a.t - RZ.pos) ? x : a, null); if (th) g.drawImage(th.c, 0, 0, f.width, f.height);
  const v = RZ.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
  const take = () => { if (RZ?.video !== v || v.readyState < 2) return; g.drawImage(v, 0, 0, f.width, f.height); drawCrop(); if (RZ.want != null) { const w = RZ.want; RZ.want = null; v.currentTime = w; } };
  v.addEventListener('seeked', take); v.addEventListener('loadeddata', take);
  /* iPhones only hand over frames once a video has started. */
  v.addEventListener('loadedmetadata', () => { const go = () => { v.pause(); if (RZ?.video === v) seekResize(); }; v.play().then(go, go); }, { once: true });
  v.src = m.url; v.load();
}
function seekResize() {
  RZ.now.textContent = mmss(RZ.pos); const v = RZ.video, c = clipOf(RZ.id); if (!v || !c || v.readyState < 1) return;
  const s = clamp(srcAt(c, c.start + Math.min(RZ.pos, c.dur - 1e-3)), 0, Math.max(0, RZ.m.dur - .05)); if (v.seeking) RZ.want = s; else v.currentTime = s;
}
function layoutResize() {
  if (!RZ) return; const r = RZ.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), pad = 20; if (!r.width || !r.height) return;
  RZ.cv.width = Math.round(r.width * dpr); RZ.cv.height = Math.round(r.height * dpr);
  const k = Math.max(.001, Math.min((r.width - pad * 2) / RZ.nw, (r.height - pad * 2) / RZ.nh)); RZ.view = { W: r.width, H: r.height, dpr, k, ox: (r.width - RZ.nw * k) / 2, oy: (r.height - RZ.nh * k) / 2 }; drawCrop(); drawDial();
}
const cropBox = () => { const { k, ox, oy } = RZ.view, b = RZ.box; return { x: ox + b.x * RZ.nw * k, y: oy + b.y * RZ.nh * k, w: b.w * RZ.nw * k, h: b.h * RZ.nh * k }; };
function drawCrop() {
  if (!RZ?.view) return; const { W, H, dpr, k, ox, oy } = RZ.view, g = RZ.cv.getContext('2d'), b = cropBox(), B = RZ.box, z = straightZoom(B.x, B.y, 1 - B.x - B.w, 1 - B.y - B.h, RZ.nw, RZ.nh, RZ.ang), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.save(); g.translate(cx, cy); g.rotate(RZ.ang * Math.PI / 180); g.scale(z, z); g.translate(-cx, -cy); g.translate(ox + (RZ.fx < 0 ? RZ.nw * k : 0), oy + (RZ.fy < 0 ? RZ.nh * k : 0)); g.scale(RZ.fx, RZ.fy); g.drawImage(RZ.frame, 0, 0, RZ.nw * k, RZ.nh * k); g.restore();
  g.fillStyle = 'rgba(0,0,0,.66)'; g.beginPath(); g.rect(0, 0, W, H); g.rect(b.x, b.y, b.w, b.h); g.fill('evenodd');
  g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); for (let i = 1; i < 3; i++) { g.moveTo(b.x + b.w * i / 3, b.y); g.lineTo(b.x + b.w * i / 3, b.y + b.h); g.moveTo(b.x, b.y + b.h * i / 3); g.lineTo(b.x + b.w, b.y + b.h * i / 3); } g.stroke(); g.strokeStyle = '#fff'; g.strokeRect(b.x, b.y, b.w, b.h);
  const n = Math.min(22, b.w / 3, b.h / 3), x1 = b.x - 2, x2 = b.x + b.w + 2, y1 = b.y - 2, y2 = b.y + b.h + 2; g.lineWidth = 4; g.beginPath();
  for (const [x, y, sx, sy] of [[x1, y1, 1, 1], [x2, y1, -1, 1], [x1, y2, 1, -1], [x2, y2, -1, -1]]) { g.moveTo(x, y + sy * n); g.lineTo(x, y); g.lineTo(x + sx * n, y); }
  for (const y of [y1, y2]) { g.moveTo(cx - n / 2, y); g.lineTo(cx + n / 2, y); } for (const x of [x1, x2]) { g.moveTo(x, cy - n / 2); g.lineTo(x, cy + n / 2); } g.stroke();
}
/** What a finger landed on: a corner, an edge, or the middle of the box. */
function cropHit(p) {
  const b = cropBox(), R = 28, near = (v, a, z) => { const da = Math.abs(v - a), dz = Math.abs(v - z); return Math.min(da, dz) > R ? 0 : da < dz ? -1 : 1; };
  const hx = p.y > b.y - R && p.y < b.y + b.h + R ? near(p.x, b.x, b.x + b.w) : 0, hy = p.x > b.x - R && p.x < b.x + b.w + R ? near(p.y, b.y, b.y + b.h) : 0;
  return hx || hy ? { hx, hy } : p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h ? { move: true } : null;
}
/** Move or resize the box from where the drag began, keeping the chosen shape and staying on the picture. Sizes are in picture pixels. */
function dragCrop(hit, from, dx, dy) {
  const { nw, nh, ratio: q } = RZ, min = Math.min(nw, nh) * .08; let x = from.x * nw, y = from.y * nh, w = from.w * nw, hh = from.h * nh;
  const { hx, hy } = hit;
  if (hit.move) { x = clamp(x + dx, 0, nw - w); y = clamp(y + dy, 0, nh - hh); }
  else if (!q) {
    let x2 = x + w, y2 = y + hh; if (hx < 0) x = clamp(x + dx, 0, x2 - min); if (hx > 0) x2 = clamp(x2 + dx, x + min, nw); if (hy < 0) y = clamp(y + dy, 0, y2 - min); if (hy > 0) y2 = clamp(y2 + dy, y + min, nh); w = x2 - x; hh = y2 - y;
  } else {
    const ax = hx < 0 ? x + w : x, ay = hy < 0 ? y + hh : y, mx = x + w / 2, my = y + hh / 2, roomW = hx < 0 ? ax : hx > 0 ? nw - ax : nw, roomH = hy < 0 ? ay : hy > 0 ? nh - ay : nh, max = Math.min(roomW, roomH * q);
    const want = Math.max(hx ? w + dx * hx : 0, hy ? (hh + dy * hy) * q : 0); w = clamp(want, Math.min(min * Math.max(1, q), max), max); hh = w / q;
    x = hx < 0 ? ax - w : hx > 0 ? ax : clamp(mx - w / 2, 0, nw - w); y = hy < 0 ? ay - hh : hy > 0 ? ay : clamp(my - hh / 2, 0, nh - hh);
  }
  RZ.box = { x: x / nw, y: y / nh, w: w / nw, h: hh / nh }; drawCrop();
}
function bindCrop(cv) {
  const fingers = new Map(), at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }; let drag = null;
  cv.addEventListener('pointerdown', e => { if (!RZ.view) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = at(e); fingers.set(e.pointerId, p); drag = fingers.size === 2 ? { pinch: apart(), box: { ...RZ.box } } : fingers.size === 1 ? { hit: cropHit(p), p, box: { ...RZ.box } } : null; });
  cv.addEventListener('pointermove', e => {
    if (!RZ || !fingers.has(e.pointerId)) return; const p = at(e); fingers.set(e.pointerId, p); if (!drag) return;
    if (drag.pinch && fingers.size === 2) { const { nw, nh } = RZ, B = drag.box, w0 = B.w * nw, h0 = B.h * nh, k = clamp(drag.pinch / apart(), Math.min(nw, nh) * .08 / Math.min(w0, h0), Math.min(nw / w0, nh / h0)), w = w0 * k, hh = h0 * k, x = clamp((B.x + B.w / 2) * nw - w / 2, 0, nw - w), y = clamp((B.y + B.h / 2) * nh - hh / 2, 0, nh - hh); RZ.box = { x: x / nw, y: y / nh, w: w / nw, h: hh / nh }; drawCrop(); }
    else if (drag.hit) dragCrop(drag.hit, drag.box, (p.x - drag.p.x) / RZ.view.k, (p.y - drag.p.y) / RZ.view.k);
  });
  const up = e => { fingers.delete(e.pointerId); drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function pickShape(q) {
  RZ.ratio = q;
  if (q) { const { nw, nh, box: B } = RZ, w = Math.min(nw, nh * q), hh = w / q, x = clamp((B.x + B.w / 2) * nw - w / 2, 0, nw - w), y = clamp((B.y + B.h / 2) * nh - hh / 2, 0, nh - hh); RZ.box = { x: x / nw, y: y / nh, w: w / nw, h: hh / nh }; }
  markShape(); drawCrop();
}
const markShape = () => [...RZ.chips.children].forEach((b, i) => { const on = CROP_RATIOS[i][1] === RZ.ratio; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
/** The rotate ruler: one tick a degree, with the reading under the middle line. */
function drawDial() {
  if (!RZ) return; const cv = RZ.dial, r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), mid = r.width / 2; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const g = cv.getContext('2d'); g.scale(dpr, dpr); g.textAlign = 'center'; g.font = '11px Archivo, system-ui, sans-serif';
  for (let d = -45; d <= 45; d++) { const x = mid + (d - RZ.ang) * 10; if (x < 0 || x > r.width) continue; const big = d % 10 === 0; g.globalAlpha = Math.max(0, 1 - Math.pow(Math.abs(x - mid) / mid, 3)); g.fillStyle = big ? '#f4f2ee' : '#6c6b73'; g.fillRect(x - 1, 9, 2, 18); if (big) { g.fillStyle = '#a3a2a8'; g.fillText(d + '°', x, 45); } }
  g.globalAlpha = 1; g.fillStyle = '#ff5436'; g.fillRect(mid - 1.5, 3, 3, 26);
  RZ.deg.textContent = RZ.ang ? `${+RZ.ang.toFixed(1)}°` : ''; cv.setAttribute('aria-valuenow', +RZ.ang.toFixed(1));
}
function turnTo(a) { a = clamp(a, -45, 45); RZ.ang = Math.abs(a) < .5 ? 0 : Math.round(a * 10) / 10; drawDial(); drawCrop(); }
function bindDial(cv) {
  let from = null;
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); from = { x: e.clientX, a: RZ.ang }; });
  cv.addEventListener('pointermove', e => { if (from && RZ) turnTo(from.a - (e.clientX - from.x) / 10); });
  const up = () => from = null; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('dblclick', () => turnTo(0));
  cv.addEventListener('keydown', e => { const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (step) turnTo(RZ.ang + step * (e.shiftKey ? 5 : 1)); else if (e.key === 'Home') turnTo(0); else return; e.preventDefault(); });
}
function resetResize() { RZ.box = { x: 0, y: 0, w: 1, h: 1 }; RZ.ratio = 0; markShape(); turnTo(0); }
function applyResize() {
  if (!RZ) return; const c = clipOf(RZ.id), { box: B, ang, fx, fy, start } = RZ; if (!c) return closeResize();
  const l = B.x, t = B.y, r = Math.max(0, 1 - B.x - B.w), b = Math.max(0, 1 - B.y - B.h), cropped = ['x', 'y', 'w', 'h'].some(k => Math.abs(B[k] - start.box[k]) > 1e-4), turned = Math.abs(ang - start.ang) > .01;
  closeResize(); if (!cropped && !turned) return;
  const set = (k, v) => { if (c.kf) delete c.kf[k]; setP(c, k, Math.abs(v) < 5e-4 ? 0 : +v.toFixed(5)); };
  if (cropped) { set('cl', fx < 0 ? r : l); set('cr', fx < 0 ? l : r); set('ct', fy < 0 ? b : t); set('cb', fy < 0 ? t : b); }
  if (turned) set('str', ang * fx * fy);
  /* A clip set to fill the frame would cut the chosen shape again, so show all of it. */
  if (cropped && c.fit === 'fill') { c.fit = 'fit'; set('x', 0); set('y', 0); }
  commit(); toast('Resized', ['Undo', undo]);
}
function closeResize() {
  if (!RZ) return; const z = RZ; RZ = null; z.watch?.disconnect(); if (z.video) { z.video.pause(); z.video.removeAttribute('src'); z.video.load(); } z.d.close(); z.d.remove(); draw();
}
