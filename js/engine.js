'use strict';
/* Playback and the picture you edit on. Sound is the clock; the picture follows it. */
let comp, dirty = true, mix = null, clock0 = 0, t0 = 0, lastF = -1, remixT;
const vids = new Map();
function initStage() {
  startView(); addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkView, 300); }); addEventListener('pageshow', () => setTimeout(checkView, 300));
  new ResizeObserver(fitStage).observe($('#stagebox')); requestAnimationFrame(loop);
}
function startView() {
  try { comp = new Compositor($('#view')); comp.onlost = () => { for (const k of [...vids.keys()]) dropVid(k); setTimeout(checkView, 700); }; comp.onback = () => { loop.told = 0; draw(); }; $('#nogl').hidden = true; return true; } catch { comp = null; $('#nogl').hidden = false; return false; }
}
/** If the picture was shut down and has not come back by itself, start it again on a fresh canvas. */
let viewTries = 0; function checkView() {
  if (EX.running || document.hidden || (comp && !comp.gone())) { viewTries = 0; return; }
  const old = $('#view'), n = old.cloneNode(); old.replaceWith(n); comp?.close(); loop.told = 0; if (startView()) { viewTries = 0; fitStage(); } else if (++viewTries < 6) setTimeout(checkView, 800 * viewTries);
}
/** Free what the preview holds, to leave a phone room for something big. */
function restView() { if (S.playing) stop(); for (const k of [...vids.keys()]) dropVid(k); if (comp && !comp.gone()) comp.trim(); endMini(); }
function fitStage() {
  const b = $('#stagebox').getBoundingClientRect(), k = Math.min((b.width - 24) / S.p.w, (b.height - 24) / S.p.h), w = Math.max(40, S.p.w * k), H = Math.max(40, S.p.h * k), st = $('#stage'); st.style.width = w + 'px'; st.style.height = H + 'px'; S.vk = w / S.p.w;
  const q = Math.min(1, 1280 / Math.max(S.p.w, S.p.h), w * Math.min(2, devicePixelRatio || 1) / S.p.w * 1.05); comp?.size(Math.max(2, Math.round(S.p.w * q)), Math.max(2, Math.round(S.p.h * q))); draw();
}
const draw = () => { dirty = true; };
function vidFor(c, m) {
  let v = vids.get(c.id); if (v && v.m === m) { v.used = performance.now(); return v; }
  if (vids.size > (phone() ? 3 : 9)) { const o = [...vids].sort((a, b) => a[1].used - b[1].used)[0]; if (performance.now() - o[1].used > 400) dropVid(o[0]); }
  const el = document.createElement('video'); el.muted = true; el.playsInline = true; el.preload = 'auto'; el.src = m.url; v = { el, m, ver: 0, used: performance.now(), want: null, lag: .1, sought: 0, rate: 1, frames: !!el.requestVideoFrameCallback };
  /* Count real new frames, so each is sent to the graphics chip once and no more. */
  if (v.frames) { const tick = () => { v.ver++; el.requestVideoFrameCallback(tick); }; el.requestVideoFrameCallback(tick); }
  el.addEventListener('seeked', () => { v.ver++; if (v.sought) v.lag = clamp(lerp(v.lag, (performance.now() - v.sought) / 1000, .6), .03, 1.2); if (v.want != null && Math.abs(v.want - el.currentTime) > .012) { const w = v.want; v.want = null; el.currentTime = w; } draw(); }); el.addEventListener('loadeddata', () => { v.ver++; draw(); });
  vids.set(c.id, v); return v;
}
function dropVid(id) { const v = vids.get(id); if (!v) return; v.el.pause(); v.el.removeAttribute('src'); v.el.load(); vids.delete(id); }
function seekVid(v, s) { if (Math.abs(v.el.currentTime - s) < .008) return; if (v.el.seeking) v.want = s; else { v.want = null; v.el.currentTime = s; } }
/** Point every nearby video element at the right moment. */
/** Keep a playing video beside the sound. A jump freezes the picture for as long as the phone takes to find the spot (half a second on some),
    so small gaps are closed by running slightly fast or slow, and a jump is kept for when the video is truly in the wrong place. */
function keepUp(v, s, sp) {
  const el = v.el, now = performance.now(); if (el.seeking) return; const off = s - el.currentTime, far = (el.paused ? .25 : .9) * Math.max(1, sp);
  if (Math.abs(off) > far && (el.paused || now - v.sought > 1500)) { v.sought = now; el.currentTime = clamp(s + (el.paused ? 0 : v.lag * sp), 0, v.m.dur - .02); }
  const gap = off / Math.max(.2, sp), nudge = Math.abs(gap) < (v.rate === 1 ? .07 : .025) ? 1 : 1 + Math.sign(gap) * clamp(Math.ceil(Math.abs(gap) * 12) / 10, .1, .5);
  v.rate = nudge; const r = clamp(sp * nudge, .0625, 16); if (Math.abs(el.playbackRate - r) > .02 * r) el.playbackRate = r; if (el.paused) el.play().catch(() => { });
}
/** Get the pictures moving before the sound starts, so they set off together. */
async function primeVideos(t) {
  const go = []; for (const e of stackAt(t)) for (const c of [e.a, e.b]) if (c?.type === 'video' && !c.reverse) { const m = media.get(c.media); if (!m) continue; const v = vidFor(c, m), sp = (srcAt(c, t + .05) - srcAt(c, t - .05)) / .1; if (sp > 8 || sp < .07) continue; const s = clamp(srcAt(c, t), 0, m.dur - .02); if (Math.abs(v.el.currentTime - s) > .1 && !v.el.seeking) v.el.currentTime = s; v.el.playbackRate = clamp(sp, .0625, 16); go.push(v.el.play().catch(() => { })); }
  if (go.length) await Promise.race([Promise.all(go), wait(450)]);
}
function steerVideos(t) {
  const need = new Set(); for (const e of stackAt(t)) for (const c of [e.a, e.b]) if (c?.type === 'video') need.add(c);
  for (const c of S.p.clips) if (c.type === 'video' && !need.has(c)) { const s = c.start - (c.trans && prevOf(c) ? c.trans.dur / 2 : 0); if (S.playing && s > t && s < t + 1.2) { const m = media.get(c.media); if (m) { const v = vidFor(c, m), a = clamp(srcAt(c, s), 0, m.dur - .02); /* Lined up on its first frame, then set off a moment early, since a video takes a little while to get going. */ if (s - t < .1 && !c.reverse && v.el.readyState > 2 && !v.el.seeking) { if (v.el.paused) v.el.play().catch(() => { }); } else { if (!v.el.paused) v.el.pause(); seekVid(v, a); } } } else { const v = vids.get(c.id); if (v && !v.el.paused) v.el.pause(); } }
  for (const c of need) {
    const m = media.get(c.media); if (!m) continue; const v = vidFor(c, m), s = clamp(srcAt(c, t), 0, m.dur - .02), sp = (srcAt(c, t + .05) - srcAt(c, t - .05)) / .1;
    if (!S.playing || c.reverse || sp > 8 || sp < .07) { if (!v.el.paused) v.el.pause(); seekVid(v, s); continue; }
    keepUp(v, s, sp);
  }
}
function previewSource(c, t) {
  const m = media.get(c.media); if (!m) return null; if (m.kind === 'image') return { key: m.id, src: m.pic || m.img, ver: 1, w: m.w, h: m.h };
  const v = vids.get(c.id), key = 'v' + c.id + m.id; if (v && v.el.readyState >= 2 && !(v.el.seeking && !S.playing)) return { key, src: v.el, ver: S.playing && !v.frames ? undefined : v.ver, w: m.w, h: m.h };
  if (comp.tx.has(key)) return { key, src: null, w: m.w, h: m.h }; const s = srcAt(c, t), th = (m.thumbs || []).reduce((b, x) => !b || Math.abs(x.t - s) < Math.abs(b.t - s) ? x : b, null); return th && { key: 'th' + m.id, src: th.c, ver: th.t, w: m.w, h: m.h };
}
function loop() {
  requestAnimationFrame(loop);
  if (S.playing) {
    S.t = Math.max(t0, t0 + AC.currentTime - clock0); const d = projDur();
    if (S.t >= d) { if (S.loop && d > .1) { seek(0); startMix(); } else { stop(); S.t = d; emit('time'); } }
    const f = Math.floor(S.t * S.p.fps + 1e-6); if (f !== lastF) { lastF = f; dirty = true; emit('time'); } else if (TL.c) placeHead();
    drawMeter();
  }
  if (dirty && comp && !S.priming && !EX.running && !comp.gone() && S.p) { dirty = false; const t = Math.min(S.t, Math.max(0, projDur() - 1e-3)); steerVideos(S.playing ? S.t : t); try { comp.frame(S.playing ? Math.floor(S.t * S.p.fps + 1e-6) / S.p.fps : t, previewSource); } catch (e) { if (!loop.told) { loop.told = 1; console.error(e); toast('The picture could not be drawn: ' + e.message.slice(0, 120)); } } if (!S.playing) drawHandles(); }
}
function startMix() { stopMix(); if (!AC) return; clock0 = AC.currentTime + .05; t0 = S.t; const r = scheduleMix(AC, master, S.t, clock0, true); mix = r.nodes; if (r.busy) emit('busy', true); }
function stopMix() { for (const n of mix || []) try { n.stop(); } catch { } mix = null; }
async function play() { if (S.playing || S.priming || !S.p.clips.length) return; audioCtx(); if (S.t >= projDur() - .03) S.t = 0; S.priming = true; try { await Promise.all([AC.resume(), primeVideos(S.t)]); } finally { S.priming = false; } S.playing = true; startMix(); emit('play'); }
function stop() { if (!S.playing) return; S.playing = false; stopMix(); for (const v of vids.values()) v.el.pause(); emit('play'); draw(); drawMeter(true); }
const toggle = () => S.playing ? stop() : play();
function seek(t) { S.t = clamp(t, 0, Math.max(projDur(), 0)); if (S.playing) startMix(); draw(); emit('time'); }
const step = n => { stop(); seek(Math.round(S.t * S.p.fps + n) / S.p.fps); };
const remix = () => { clearTimeout(remixT); if (S.playing) remixT = setTimeout(() => S.playing && startMix(), 90); };
on('cooked', () => { emit('busy', false); remix(); }); on('redraw', draw); on('thumbs', draw);
on('change', () => { remix(); draw(); for (const id of vids.keys()) if (!clipOf(id)) dropVid(id); for (const id of rasters.keys()) if (!clipOf(id)) rasters.delete(id); }); on('select', () => drawHandles()); on('open', () => { rasters.clear(); for (const k of [...vids.keys()]) dropVid(k); fitStage(); });
let mbuf; function drawMeter(off) { const m = $('#meter i'); if (!m) return; if (off || !meter) { m.style.transform = 'scaleX(0)'; return; } mbuf ||= new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(mbuf); let p = 0; for (const v of mbuf) p = Math.max(p, Math.abs(v)); m.style.transform = `scaleX(${Math.min(1, p)})`; }
function posterFrame() { try { const c = document.createElement('canvas'), k = 90 / S.p.h; c.height = 90; c.width = Math.round(S.p.w * k); c.getContext('2d').drawImage($('#view'), 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .7); } catch { return ''; } }

/* ---- Handles on the picture ---- */
function natural(c, t) { if (c.type === 'text' || c.type === 'shape') { const r = rasters.get(c.id) || rasterClip(c, t, .5); return [r.w, r.h, true]; } if (c.type === 'video' || c.type === 'image') { const m = media.get(c.media); return m ? [m.w, m.h] : null; } return [S.p.w, S.p.h]; }
/** An effect kept to one area is moved by its area; everything else by its own place and size. */
const areaFx = c => !!(c.fx && c.mask), placeKeys = c => areaFx(c) ? { x: 'mx', y: 'my', s: 'msize' } : { x: 'x', y: 'y', s: 'scale' };
const boxOf = (c, t = S.t) => { if (areaFx(c)) { const s = val(c, 'msize', t) * 2 * S.p.h * (c.mask.kind === 'split' ? .5 : 1); return { x: val(c, 'mx', t) * S.p.w, y: val(c, 'my', t) * S.p.h, w: s * (c.mask.kind === 'rectangle' ? c.mask.aspect || 1.4 : 1), h: s, rot: 0, op: 1 }; } const n = natural(c, t); return n && geom(c, t, ...n); };
const activeSel = () => selected().filter(c => isVisual(c) && (c.type !== 'adjust' || areaFx(c)) && S.t >= c.start - 1e-3 && S.t <= cend(c) + 1e-3 && !trackOf(c.track)?.hidden);
function drawHandles() {
  const b = $('#box'), c = activeSel()[0]; if (!c || S.playing || trackOf(c.track)?.locked) { b.hidden = true; return; } const g = boxOf(c); if (!g) { b.hidden = true; return; }
  const k = S.vk; b.hidden = false; b.style.width = Math.abs(g.w) * k + 'px'; b.style.height = Math.abs(g.h) * k + 'px'; b.style.transform = `translate(-50%,-50%) translate(${g.x * k}px,${g.y * k}px) rotate(${g.rot}deg)`;
}
function hitTest(px, py) { const t = Math.min(S.t, projDur() - 1e-3); for (const e of stackAt(t).reverse()) { const c = e.b || e.a; if (e.tr.locked || c.type === 'adjust' && !(areaFx(c) && S.sel.has(c.id))) continue; const g = boxOf(c, t); if (!g) continue; const a = -g.rot * Math.PI / 180, dx = px - g.x, dy = py - g.y, x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(x) <= Math.max(g.w / 2, 12 / S.vk) && Math.abs(y) <= Math.max(g.h / 2, 12 / S.vk)) return c; } return null; }
function initHandles() {
  const st = $('#stage'), gv = $('#gv'), gh = $('#gh'); let picking = null;
  S.pick = f => { picking = f; st.classList.toggle('pick', !!f); };
  st.addEventListener('pointerdown', e => {
    if (e.button) return; if (pen.c && drawStroke(e, st)) return; const r = st.getBoundingClientRect(), X = ev => (ev.clientX - r.left - r.width / 2) / S.vk, Y = ev => (ev.clientY - r.top - r.height / 2) / S.vk;
    if (S.spot) { const f = S.spot; S.spot = null; st.classList.remove('pick'); e.preventDefault(); f(X(e), Y(e)); return; }
    if (picking) { const g = comp.g, px = new Uint8Array(4); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(clamp(Math.floor((e.clientX - r.left) / r.width * comp.W), 0, comp.W - 1), clamp(Math.floor((1 - (e.clientY - r.top) / r.height) * comp.H), 0, comp.H - 1), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); picking('#' + [...px].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')); S.pick(null); return; }
    const role = e.target.dataset?.h; let c = role ? activeSel()[0] : hitTest(X(e), Y(e)); if (!c) { select(null); return; } if (!S.sel.has(c.id)) select(c.id, e.shiftKey); if (S.playing) stop(); e.preventDefault(); st.setPointerCapture(e.pointerId);
    const x0 = X(e), y0 = Y(e), g = boxOf(c), K = placeKeys(c), o = { x: val(c, K.x, S.t), y: val(c, K.y, S.t), s: val(c, K.s, S.t), r: val(c, 'rot', S.t) }, d0 = Math.hypot(x0 - g.x, y0 - g.y), a0 = Math.atan2(y0 - g.y, x0 - g.x); let moved = false;
    const mv = ev => {
      const x = X(ev), y = Y(ev); if (!moved && Math.hypot(x - x0, y - y0) * S.vk < 3) return; moved = true; let sv = false, sh = false;
      if (role === 'rot') { let a = o.r + (Math.atan2(y - g.y, x - g.x) - a0) * 180 / Math.PI; a = ((a + 540) % 360) - 180; for (const n of [0, 90, -90, 180, 45, -45]) if (Math.abs(a - n) < 3) a = n; editVal(c, 'rot', +a.toFixed(1)); }
      else if (role) editVal(c, K.s, +clamp(o.s * Math.hypot(x - g.x, y - g.y) / (d0 || 1), .005, 500).toFixed(4));
      else { let nx = o.x + (x - x0) / S.p.w, ny = o.y + (y - y0) / S.p.h; const sx = 7 / S.vk / S.p.w, sy = 7 / S.vk / S.p.h; if (S.snap && !ev.altKey) { if (Math.abs(nx) < sx) { nx = 0; sv = true; } if (Math.abs(ny) < sy) { ny = 0; sh = true; } } editVal(c, K.x, +nx.toFixed(4)); editVal(c, K.y, +ny.toFixed(4)); }
      gv.hidden = !sv; gh.hidden = !sh; draw(); emit('live');
    }, up = () => { st.removeEventListener('pointermove', mv); st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', up); gv.hidden = gh.hidden = true; if (moved) commit(); };
    st.addEventListener('pointermove', mv); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  });
  st.addEventListener('dblclick', () => { const c = selected()[0]; if (c?.type === 'text') { emit('edittext'); } });
  st.addEventListener('wheel', e => { const c = activeSel()[0]; if (!c || !e.altKey) return; e.preventDefault(); editVal(c, placeKeys(c).s, clamp(val(c, placeKeys(c).s, S.t) * (e.deltaY < 0 ? 1.04 : .96), .005, 500)); draw(); emit('live'); clearTimeout(initHandles.w); initHandles.w = setTimeout(commit, 400); }, { passive: false });
}
