'use strict';
/* Move triggers. Each one waits for its moment, then moves, flips, spins, sizes or fades the clip from wherever it already is.
   They add up, and what a trigger has done stays done. A trigger is { id, name, t (seconds into the clip), dur, e (easing), n (times), ret (come back), back (runs in reverse), dx, dy, rot, ry, rx, s, op, shake }. */
Object.assign(EASES, { sine: k => .5 - .5 * Math.cos(Math.PI * k), expo: k => k <= 0 ? 0 : k >= 1 ? 1 : k < .5 ? 2 ** (20 * k - 10) / 2 : 1 - 2 ** (10 - 20 * k) / 2, elastic: k => k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-10 * k) * Math.sin((k * 10 - .75) * 2 * Math.PI / 3) + 1 });
Object.assign(ICONS, { trig: 'M4 5v14M4 6h9l-2 3 2 3H4M10 17h10M17 14l3 3-3 3' });
const TRIGS = {
  move: ['Move', { dx: .2, dur: .5 }], flip: ['Flip', { ry: 360, dur: .7 }], over: ['Flip over', { rx: 360, dur: .7 }], mirror: ['Mirror flip', { ry: 180, dur: .5 }], spin: ['Spin', { rot: 360, dur: .7 }], jump: ['Jump', { dy: -.2, dur: .6, ret: true, e: 'out' }],
  grow: ['Grow', { s: 1.5, dur: .4 }], shrink: ['Shrink', { s: .5, dur: .4 }], shake: ['Shake', { shake: 1, dur: .5 }], fade: ['Fade out', { op: 0, dur: .4 }],
};
const TRIG_EASE = { linear: 'None', smooth: 'Ease in and out', in: 'Ease in', out: 'Ease out', sine: 'Sine', expo: 'Exponential', elastic: 'Elastic', bounce: 'Bounce', back: 'Back' };
const TG = { id: null, aim: false, home: null, timer: 0 };
const trigLen = q => q.dur * (q.n || 1);
/** What one trigger adds to a clip x seconds in, or null before it starts. */
function trigAt(q, x) {
  const T = trigLen(q), y = q.back ? q.t + T - x : x - q.t; if (y < 0 || (y === 0 && T)) return null;
  const n = q.n || 1, ease = EASES[q.e] || EASES.smooth, u = T ? Math.min(n, y / q.dur) : n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
  const k = q.ret ? ease(f < .5 ? f * 2 : 2 - f * 2) : i + ease(f), r = { dx: (q.dx || 0) * k, dy: (q.dy || 0) * k, rot: (q.rot || 0) * k, ry: (q.ry || 0) * k, rx: (q.rx || 0) * k, s: Math.max(.001, 1 + ((q.s ?? 1) - 1) * k), op: 1 + ((q.op ?? 1) - 1) * k };
  if (q.shake && u < n) { const a = q.shake * .025 * Math.min(1, (n - u) / n * 2); r.dx += a * Math.sin(y * 71); r.dy += a * Math.sin(y * 83 + 1); r.rot += a * 60 * Math.sin(y * 59); }
  return r;
}
/** The same clip played backwards: every trigger undoes itself at the mirrored moment. */
const trigsBack = (l, dur) => l.map(q => ({ ...q, t: dur - q.t - trigLen(q), back: !q.back }));

const trigSel = () => selected().filter(c => isVisual(c) && c.type !== 'adjust');
/** The trigger being edited, on every selected clip that has it. */
const trigTwins = id => trigSel().flatMap(c => (c.trig || []).filter(q => q.id === id));
function endAim() { if (!TG.aim) return; TG.aim = false; $('#stage').classList.remove('pick'); }
/** Play just the trigger, then put the playhead back. */
function playTrig(c, q) {
  clearInterval(TG.timer); const home = TG.home ?? S.t, a = Math.max(c.start, c.start + q.t - .25), b = Math.min(cend(c), c.start + q.t + trigLen(q) + .35); if (S.playing) stop(); TG.home = home; seek(a); play();
  TG.timer = setInterval(() => { if (S.playing && S.t < b) return; clearInterval(TG.timer); const ours = S.playing; TG.home = null; if (ours) { stop(); seek(home); } }, 30);
}
/** Put triggers on every selected clip, the first one at the playhead. */
function addTrigs(list) {
  const cs = trigSel(); if (!cs.length) return toast('Select a clip first.'); endAim(); const now = TG.home ?? S.t, new2 = list.map(q => ({ e: 'smooth', dur: .5, ...clone(q), id: uid() })), len = Math.max(...new2.map(q => q.t + trigLen(q)));
  for (const c of cs) { const x = now - c.start, at = x >= 0 && x < c.dur - .05 ? x : x < 0 ? 0 : Math.max(0, c.dur - len); (c.trig ||= []).push(...new2.map(q => ({ ...q, t: +(at + q.t).toFixed(3) }))); c.trig.sort((a, b) => a.t - b.t); }
  TG.id = new2[0].id; commit(); const c = cs[0], q = c.trig.find(q => q.id === TG.id); playTrig(c, { ...q, dur: len, n: 1 });
}
function dropTrig(id) { for (const c of trigSel()) if (c.trig) { c.trig = c.trig.filter(q => q.id !== id); if (!c.trig.length) delete c.trig; } if (TG.id === id) TG.id = null; endAim(); commit(); }
/** Hold the playhead where the trigger has done its work, so a change can be seen. */
function showTrig(c, q) { clearInterval(TG.timer); TG.home = null; if (S.playing) stop(); const t = clamp(c.start + q.t + (q.ret ? q.dur / 2 : trigLen(q)), c.start, cend(c) - .02); if (Math.abs(S.t - t) > .005) seek(t); }

const myAnims = () => { try { return JSON.parse(localStorage.offcutAnims || '[]'); } catch { return []; } };
function keepAnims(l) { try { localStorage.offcutAnims = JSON.stringify(l); return true; } catch { toast('This browser would not save the animation.'); return false; } }
function saveAnim(c, name) {
  name = name.trim(); if (!name) return toast('Give your animation a name first.'); const l = [...c.trig].sort((a, b) => a.t - b.t), t0 = l[0].t;
  if (keepAnims([...myAnims().filter(a => a.name !== name), { name, trig: l.map(({ id, ...q }) => ({ ...q, t: +(q.t - t0).toFixed(3) })) }])) { toast(`Saved "${name}". Tap it on any clip to use it.`); renderInsp(); }
}
function trigEditor(c, q) {
  const all = f => trigTwins(q.id).forEach(f), sl = (k, label, min, max, def, o = {}) => slider({ id: 'tg' + k, label, min, max, def, step: (max - min) / 200, get: () => q[k] ?? def, set: v => { all(r => { if (v === def && k !== 'dur') delete r[k]; else r[k] = v; }); if (!o.still) showTrig(c, q); }, ...o }), deg = { step: 15, fmt: v => Math.round(v) + '°', parse: x => x }, sec = v => v.toFixed(2) + 's';
  return h('div', { class: 'tged' },
    btn(TG.aim ? 'Done dragging' : 'Drag it to where it should go', () => { if (TG.aim) endAim(); else { showTrig(c, q); TG.aim = true; $('#stage').classList.add('pick'); toast('Drag on the picture to set the move.'); } renderInsp(); }, TG.aim ? 'main' : '', 'track'),
    sl('dx', 'Move X', -1, 1, 0, { fmt: v => Math.round(v * S.p.w), parse: x => x / S.p.w }),
    slider({ id: 'tgdy', label: 'Move Y', min: -1, max: 1, def: 0, step: .01, get: () => -(q.dy || 0), set: v => { all(r => { if (v) r.dy = -v; else delete r.dy; }); showTrig(c, q); }, fmt: v => Math.round(v * S.p.h), parse: x => x / S.p.h }),
    slider({ id: 'tgt', label: 'Starts at', min: 0, max: c.dur, step: .01, get: () => q.t, set: v => { const d = v - q.t; all(r => r.t += d); }, fmt: sec, parse: x => x }),
    sl('dur', 'Takes', 0, 5, .5, { step: .05, fmt: sec, parse: x => x, still: true }), choice('Easing', TRIG_EASE, () => q.e, v => all(r => r.e = v), 'tge'),
    sl('ry', 'Flip', -720, 720, 0, deg), sl('rx', 'Flip over', -720, 720, 0, deg), sl('rot', 'Spin', -720, 720, 0, deg), h('p', { class: 'dim' }, '180° ends mirrored or upside down. 360° ends the right way round.'),
    sl('s', 'Size', 0, 4, 1, { hard: 50 }), sl('op', 'Opacity', 0, 1, 1, { hard: true }), sl('shake', 'Shake', 0, 3, 0, { still: true }),
    sl('n', 'Times', 1, 20, 1, { step: 1, hard: 500, fmt: v => Math.round(v), parse: x => Math.max(1, Math.round(x)), still: true }), check('Come back afterwards', () => q.ret, v => all(r => { if (v) r.ret = true; else delete r.ret; })),
    h('div', { class: 'bar wrap' }, btn('Play it', () => playTrig(c, q), 'main', 'play'), btn('Copy to playhead', () => { const { id, ...r } = q; addTrigs([{ ...r, t: 0 }]); }, '', 'dup'), btn('Delete', () => dropTrig(q.id), '', 'del')));
}
{ const before = INSP.motion; INSP.motion = (c, sel) => {
  const list = c.trig || [], mine = myAnims(), body = before(c, sel), name = h('input', { class: 'wide', id: 'tgname', placeholder: 'Name it to use it again', 'aria-label': 'Animation name', maxLength: 40 });
  const tg = group('Move triggers', h('p', { class: 'dim' }, 'Put the playhead where it should happen, then tap one. Add as many as you like.'), h('div', { class: 'chips' }, ...Object.values(TRIGS).map(([n, q]) => h('button', { onclick: () => addTrigs([{ name: n, t: 0, ...q }]) }, n))),
    ...list.map(q => h('div', { class: 'tgrow' + (q.id === TG.id ? ' on' : '') }, h('button', { 'aria-expanded': q.id === TG.id, onclick: () => { endAim(); TG.id = q.id === TG.id ? null : q.id; if (TG.id) seek(clamp(c.start + q.t, c.start, cend(c) - .02)); renderInsp(); } }, h('b', {}, q.name || 'Move'), h('small', {}, `${Math.max(0, q.t).toFixed(2)}s, takes ${trigLen(q).toFixed(2)}s`)), q.id === TG.id ? trigEditor(c, q) : '')));
  const own = group('Your animations', mine.length ? h('div', { class: 'chips' }, ...mine.map(a => h('button', { onclick: () => addTrigs(a.trig) }, a.name))) : h('p', { class: 'dim' }, 'Build one from triggers, then save it here to use on any clip.'),
    list.length ? h('div', { class: 'tgsave' }, name, btn('Save', () => saveAnim(c, name.value))) : '', mine.length ? choice('Delete one', { '': 'Choose', ...Object.fromEntries(mine.map(a => [a.name, a.name])) }, () => '', v => { if (v && keepAnims(mine.filter(a => a.name !== v))) toast(`Deleted "${v}"`, ['Undo', () => { keepAnims(mine); renderInsp(); }]); }, 'tgdel') : '');
  body.splice(1, 0, tg, own); return body;
}; }
TOOLS.trig = ['Move triggers', 'trig', () => { if (!trigSel().length) return toast('Select a clip first.'); openInsp('Move triggers', 'motion', ['Move triggers', 'Your animations']); }];
/* While aiming, a drag anywhere on the picture sets how far the trigger moves. */
$('#stage').addEventListener('pointerdown', e => {
  const c = trigSel()[0], q = TG.aim && c?.trig?.find(q => q.id === TG.id); if (!q || e.button) return; e.preventDefault(); e.stopImmediatePropagation(); showTrig(c, q);
  const st = $('#stage'), l = trigTwins(q.id), o = l.map(r => [r.dx || 0, r.dy || 0]), n = q.ret ? 1 : q.n || 1, x0 = e.clientX, y0 = e.clientY; st.setPointerCapture(e.pointerId);
  const mv = ev => { l.forEach((r, i) => { r.dx = +(o[i][0] + (ev.clientX - x0) / S.vk / S.p.w / n).toFixed(4); r.dy = +(o[i][1] + (ev.clientY - y0) / S.vk / S.p.h / n).toFixed(4); }); draw(); emit('live'); }, up = () => { for (const t of ['pointerup', 'pointercancel']) st.removeEventListener(t, up); st.removeEventListener('pointermove', mv); commit(); };
  st.addEventListener('pointermove', mv); for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, up);
}, true);
on('select', endAim);
