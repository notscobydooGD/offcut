'use strict';
/* The tutorial: points at the real buttons one at a time. It only selects and scrolls, so it never changes a project. */
Object.assign(ICONS, { tour: 'M12 3a9 9 0 1 0 .1 0M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.1' });
const strip = k => `#strip [data-tool="${k}"]`, rail = k => `#rail button[data-tab="${k}"]`;
/* [chapter, title, words, places to point at (first one on screen wins), needs a clip selected] */
const TOUR = [
  ['The basics', 'Add your videos', 'Tap here to bring in videos and photos. They stay on your device.', ['#empty:not([hidden])', '.addmain', rail('media')]],
  ['The basics', 'The timeline', () => phone() ? 'Slide it to move through your video. Pinch to zoom, or tap Fit to see it all. Hold a clip to pick it up, and drag its ends to trim it.' : 'Click to move through your video. Drag clips to move them, and drag their ends to trim.', ['#tl']],
  ['The basics', 'The picture', 'Tap something here to select it, then drag to move it. Drag a corner to resize it, or the round handle to turn it.', ['#stage']],
  ['The basics', 'Undo', 'Made a mistake? Undo it here. You can go back a long way.', ['#undo']],
  ['Clip tools', 'Tools for one clip', 'Tap a clip and these tools appear. Slide the row sideways to see them all.', ['#strip', '#insp'], 1],
  ['Clip tools', 'Split', 'Cuts the clip in two where the line is.', [strip('split'), '#b-split'], 1],
  ['Clip tools', 'Crop', 'Crop, rotate, or give just this clip its own shape, like 9:16 or 1:1.', [strip('crop'), '#insp'], 1],
  ['Clip tools', 'Speed', 'Slow motion, fast motion, or a speed curve you draw yourself.', [strip('speed'), '#insp'], 1],
  ['Clip tools', 'Volume and voice', 'Volume and fades. Further along the row are voice effects and noise removal.', [strip('volume'), '#insp'], 1],
  ['Clip tools', 'Animation', 'Pick how a clip comes in, goes out, or keeps moving.', [strip('anim'), '#insp'], 1],
  ['Clip tools', 'Move triggers', 'Move, flip, spin or shake a clip at an exact moment. Combine a few and save them as your own animation.', [strip('trig'), '#insp'], 1],
  ['Clip tools', 'Zoom to a spot', 'Tap a place in the picture and the video zooms in on it.', [strip('zoomto'), '#insp'], 1],
  ['Clip tools', 'Remove background', 'Cuts out the person or main subject. Green screen and masks are further along.', [strip('cutout'), '#insp'], 1],
  ['Clip tools', 'Colour', 'Filters and Adjust change the look of one clip. Curves and wheels give finer control.', [strip('cadjust'), '#insp'], 1],
  ['Clip tools', 'Steady and Reframe', 'Steady smooths shaky video. Reframe keeps the action in view when the shape changes.', [strip('steady'), strip('follow'), '#insp'], 1],
  ['Clip tools', 'Reverse, freeze and more', 'Play backwards, freeze a frame, boomerang or repeat.', [strip('reverse'), '#insp'], 1],
  ['Add things', 'Auto edit', 'Makes an edit for you: cut to music, silences removed, or a long video turned into shorts.', [strip('auto'), rail('auto')]],
  ['Add things', 'Audio', 'Free music and sound effects, your own files, or a voice recording.', [strip('audio'), rail('audio')]],
  ['Add things', 'Text', 'Titles and ready-made styles. Tap the text afterwards to change its font, curve, glow or letters.', [strip('text'), rail('text')]],
  ['Add things', 'Effects', 'Drop an effect over your video, then stretch it to last as long as you want.', [strip('effects'), rail('effects')]],
  ['Add things', 'Overlay', 'Puts a second video or photo on top of the first.', [strip('overlay'), rail('media')]],
  ['Add things', 'Captions', 'Writes captions from the speech in your video, in English.', [strip('captions'), rail('captions')]],
  ['Add things', 'Stickers', 'Moving stickers, emoji, and stickers cut from your own photos.', [strip('stickers'), rail('stickers')]],
  ['Add things', 'Blur, split screen and counters', 'Hide a name or face, show videos side by side, add bars that move with the sound, or count attempts.', [strip('hide'), rail('effects')]],
  ['Add things', 'Text to speech and avatars', 'Type words and hear them read out. Avatars can speak them too.', [strip('say'), rail('smart')]],
  ['Add things', 'Connect Claude', 'Link your own Claude, then ask for edits in plain words, or have it draw stickers and write titles.', [strip('claude'), rail('smart')]],
  ['Add things', 'Transitions', 'Choose how one clip changes into the next. You can also tap the small square between two clips.', [strip('trans'), rail('trans')]],
  ['Add things', 'Shape and background', 'Set the shape of the whole video, and what shows behind clips that do not fill it.', [strip('ratio'), '#insp']],
  ['Finish', 'Search', 'Cannot find something? Type its name here. It finds every tool, effect, sticker and sound.', ['#find']],
  ['Finish', 'Your projects', 'Everything saves by itself. Tap here to open an old project or start a new one.', ['#home', '#logo']],
  ['Finish', 'Quality', 'Choose the size and frames a second. 1080p suits most phones.', ['#qual']],
  ['Finish', 'Export', () => phone() ? 'Makes your finished video with no watermark. When it is ready, tap Save to Photos.' : 'Makes your finished video with no watermark.', ['#export']],
];
let TR = null;
const CHAPS = [...new Set(TOUR.map(s => s[0]))], CHAP_IC = { 'The basics': 'play', 'Clip tools': 'cut', 'Add things': 'plus', 'Finish': 'ok' }, DW = 300, DH = 116;
const tourSeen = v => { try { if (v) localStorage.offcutTour2 = '1'; return !!localStorage.offcutTour2; } catch { return true; } };
const onScreen = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };

/* ---- Little moving pictures, one for each step. q wraps a canvas DW by DH; t runs 0 to 1 and repeats. ---- */
function brush(g) {
  const q = {
    box(x, y, w, hh, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, hh), Math.min(r, w / 2, hh / 2)); g.fill(); return q; },
    line(x, y, w, hh, r, c, lw = 2) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.roundRect(x, y, w, hh, r); g.stroke(); return q; },
    dot(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); return q; },
    say(s, x, y, z, c = '#f4f2ee', al = 'center') { g.fillStyle = c; g.font = `800 ${z}px Archivo, system-ui, sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); return q; },
    /* A tiny film: a ball bouncing over hills. k is where in the film we are. */
    film(x, y, w, hh, k, o = {}) {
      g.save(); g.beginPath(); g.roundRect(x, y, w, hh, o.r ?? 7); g.clip(); if (!o.cut) { const s = g.createLinearGradient(0, y, 0, y + hh), c = o.night ? ['#1b2050', '#5a4b9c'] : ['#ff9a5a', '#ffd9a0']; s.addColorStop(0, c[0]); s.addColorStop(1, c[1]); g.fillStyle = s; g.fillRect(x, y, w, hh); q.dot(x + w * .78, y + hh * .28, hh * .13, o.night ? '#e9ecff' : '#fff3c9'); g.fillStyle = o.night ? '#2c2f63' : '#d8574a'; g.beginPath(); g.ellipse(x + w * .3, y + hh * 1.05, w * .5, hh * .42, 0, 0, 7); g.fill(); g.fillStyle = o.night ? '#20224a' : '#9c3350'; g.beginPath(); g.ellipse(x + w * .85, y + hh * 1.1, w * .5, hh * .4, 0, 0, 7); g.fill(); }
      const f = ((k % 1) + 1) % 1; q.dot(x + w * (.16 + .62 * f), y + hh * (.72 - .34 * Math.abs(Math.sin(f * Math.PI * 3))), hh * .12, '#3fd0c9'); if (o.over) o.over(); g.restore(); return q;
    },
    turn(x, y, a, sx, sy, f) { g.save(); g.translate(x, y); g.rotate(a); g.scale(sx, sy); f(); g.restore(); return q; },
    fade(a, f) { g.save(); g.globalAlpha *= clamp(a, 0, 1); f(); g.restore(); return q; },
    finger(x, y, down = 1) { q.fade(.35 * down, () => q.dot(x, y, 15, '#fff')); return q.fade(.4 + .6 * down, () => q.dot(x, y, 8, '#fff')); },
    head(x, y0 = 8, y1 = DH - 8) { return q.box(x - 1.5, y0, 3, y1 - y0, 2, '#fff'); }, g,
  }; return q;
}
/** How far through a part of the loop we are, eased. */
const span = (t, a, b) => EASES.smooth(clamp((t - a) / (b - a), 0, 1)), OR = '#ff5436', TE = '#3fd0c9', BL = '#8fb4ff', YE = '#ffd23f', GR = '#34343a';
const wave = (q, x, y, w, hh, c, f) => { for (let i = 0; i < w / 6; i++) { const z = Math.max(2, hh * f(i, i / (w / 6))); q.box(x + i * 6, y - z / 2, 3.5, z, 2, c); } };
const mid = (q, k, o) => q.film(72, 10, 156, 96, k, o);
const DEMOS = {
  'Add your videos': (q, t) => { for (let i = 0; i < 3; i++) { const k = span(t, .08 + i * .16, .32 + i * .16); q.fade(k, () => q.film(26 + i * 84, 24 + (1 - k) * -40, 80, 62, t + i * .3, { night: i === 1 })); } q.fade(1 - span(t, 0, .12), () => q.box(130, 38, 40, 40, 10, '#fff').box(141, 56.5, 18, 3, 1, '#111').box(148.5, 49, 3, 18, 1, '#111')); },
  'The timeline': (q, t) => { const o = -120 * (.5 - .5 * Math.cos(t * 6.283)); for (let i = 0; i < 6; i++) q.film(110 + o + i * 62, 30, 60, 40, .1 + i * .15, { r: 4, night: i > 3 }); q.box(110 + o, 76, 250, 16, 4, TE); q.head(150).finger(150 + o * .5 + 60, 58); },
  'The picture': (q, t) => { const k = span(t, .1, .45), z = 1 + .5 * span(t, .55, .85); q.line(60, 8, 180, 100, 6, GR); const x = 110 + 50 * k, y = 40 + 20 * k, w = 50 * z, hh = 34 * z; q.film(x - w / 2, y - hh / 2, w, hh, .5).line(x - w / 2, y - hh / 2, w, hh, 5, '#fff'); t < .5 ? q.finger(x, y) : q.finger(x + w / 2, y + hh / 2); },
  'Undo': (q, t) => { const gone = span(t, .2, .35) - span(t, .6, .75); q.fade(1 - gone, () => q.film(98, 20, 104, 64, .4)); q.fade(gone, () => q.line(98, 20, 104, 64, 7, GR)); q.turn(150, 100, -6.283 * span(t, .55, .8), 1, 1, () => q.say('↺', 0, 0, 22, t > .5 && t < .8 ? OR : '#a3a2a8')); },
  'Tools for one clip': (q, t) => { const k = span(t, .15, .3); q.film(60, 12, 180, 40, .3).fade(k, () => q.line(60, 12, 180, 40, 7, '#fff', 3)); if (t < .3) q.finger(150, 32); for (let i = 0; i < 6; i++) { const u = span(t, .25 + i * .05, .45 + i * .05); q.fade(u, () => q.box(34 + i * 40, 72 + (1 - u) * 24, 32, 32, 8, [OR, TE, BL, YE, '#c79bff', '#ff8fb8'][i])); } },
  'Split': (q, t) => { const k = span(t, .4, .6) * 16; q.film(40 - k, 36, 110, 46, .3, { r: 5 }).film(150 + k, 36, 110, 46, .8, { r: 5, night: 1 }); q.head(150, 14 + (t < .4 ? 0 : 0), 104); },
  'Crop': (q, t) => { const k = span(t, .15, .45) - span(t, .75, .95), w = lerp(156, 54, k); q.film(72, 10, 156, 96, .45).fade(.66, () => q.box(72, 10, 78 - w / 2, 96, 0, '#000').box(150 + w / 2, 10, 78 - w / 2, 96, 0, '#000')); q.line(150 - w / 2, 10, w, 96, 2, '#fff', 3).say(k > .5 ? '9:16' : '16:9', 262, 58, 14); },
  'Speed': (q, t) => { const slow = t < .5; mid(q, slow ? t * .5 : .25 + (t - .5) * 3.5).say(slow ? '0.5x' : '3x', 262, 58, 17, slow ? BL : OR); },
  'Volume and voice': (q, t) => { const v = .25 + .75 * (.5 - .5 * Math.cos(t * 6.283)); wave(q, 30, 46, 240, 60 * v, TE, i => .25 + .75 * Math.abs(Math.sin(i * 1.7 + t * 12) * Math.cos(i * .6))); q.box(60, 95, 180, 5, 3, GR).box(60, 95, 180 * v, 5, 3, '#fff').dot(60 + 180 * v, 97.5, 8, '#fff'); },
  'Animation': (q, t) => { const a = EASES.back(clamp(t / .25, 0, 1)), b = 1 - span(t, .8, .95), z = Math.max(.01, a * b); q.turn(150, 58, (1 - b) * 1.2, z, z, () => q.film(-62, -39, 124, 78, t)); },
  'Move triggers': (q, t) => { const k = span(t, .1, .35), f = span(t, .45, .75); q.fade(.5, () => { for (let i = 0; i < 12; i++) q.dot(70 + i * 14, 84 - i * 4, 1.6, '#fff'); }); q.turn(70 + 160 * k, 78 - 44 * k, 0, Math.cos(f * 6.283) || .01, 1, () => q.film(-32, -22, 64, 44, .5)); q.box(30, 106, 240, 4, 2, GR).box(54, 105, 60, 6, 3, OR).box(138, 105, 72, 6, 3, OR).dot(30 + 240 * t, 108, 4, '#fff'); },
  'Zoom to a spot': (q, t) => { const z = 1 + 1.5 * (span(t, .25, .5) - span(t, .85, 1)), g = q.g; g.save(); g.beginPath(); g.roundRect(72, 10, 156, 96, 7); g.clip(); g.translate(194, 37); g.scale(z, z); g.translate(-194, -37); mid(q, .4, { r: 0 }); g.restore(); if (t < .3) q.finger(194, 37); },
  'Remove background': (q, t) => { const k = span(t, .2, .6), g = q.g; for (let i = 0; i < 13; i++) for (let j = 0; j < 8; j++) q.box(72 + i * 12, 10 + j * 12, 12, 12, 0, (i + j) % 2 ? '#3a3a42' : '#2a2a30'); g.save(); g.beginPath(); g.rect(72 + 156 * k, 0, 300, DH); g.clip(); mid(q, .5); g.restore(); mid(q, .5, { cut: 1 }); if (k > 0 && k < 1) q.head(72 + 156 * k); },
  'Colour': (q, t) => { const n = Math.floor(t * 4), c = [null, 'rgba(0,120,255,.38)', 'rgba(255,0,140,.32)', 'rgba(30,30,30,.6)'][n]; mid(q, t, { over: () => c && q.box(72, 10, 156, 96, 0, c) }); for (let i = 0; i < 4; i++) q.dot(262, 25 + i * 22, i === n ? 9 : 6, ['#ffb27a', '#4da0ff', '#ff62b0', '#777'][i]); },
  'Steady and Reframe': (q, t) => { const k = 1 - span(t, .4, .55), a = 7 * k; q.film(72 + a * Math.sin(t * 90), 10 + a * Math.cos(t * 77), 156, 96, t).say(k > .5 ? 'Shaky' : 'Steady', 262, 58, 13, k > .5 ? '#a3a2a8' : TE); },
  'Reverse, freeze and more': (q, t) => { const m = t < .4 ? 0 : t < .6 ? 1 : 2, k = m === 0 ? t * 2 : m === 1 ? .8 : .8 - (t - .6) * 2; mid(q, k).say(['▶', '❚❚', '◀'][m], 262, 58, 22, [TE, YE, OR][m]); },
  'Auto edit': (q, t) => { const k = span(t, .15, .5); for (let i = 0; i < 5; i++) { const r = [[-.3, 60, 20], [.25, 210, 16], [-.12, 130, 70], [.4, 40, 74], [-.35, 226, 78]][i]; q.turn(lerp(r[1], 26 + i * 50 + 24, k), lerp(r[2], 44, k), r[0] * (1 - k), 1, 1, () => q.film(-23, -16, 46, 32, i * .22, { r: 4, night: i % 2 })); } q.fade(k, () => wave(q, 28, 86, 246, 26, OR, (i) => i % 8 === 0 ? 1 : .35)); q.fade(k < 1 ? 1 : 0, () => q.say('✦', 150, 50, 26, YE)); },
  'Audio': (q, t) => { wave(q, 30, 60, 240, 74, TE, (i, u) => u < t ? .2 + .8 * Math.abs(Math.sin(i * .9) * Math.sin(i * .37 + 1)) : .12); q.head(30 + 240 * t); },
  'Text': (q, t) => { const s = 'YOUR TITLE'.slice(0, Math.ceil(clamp(t / .5, 0, 1) * 10)); q.film(50, 8, 200, 100, t, { night: 1 }); const c = t < .6 ? '#fff' : t < .8 ? YE : '#ff8fd6'; q.g.save(); q.g.shadowColor = '#000'; q.g.shadowBlur = t > .8 ? 0 : 6; q.turn(150, 56, 0, t > .6 ? 1.08 : 1, t > .6 ? 1.08 : 1, () => q.say(s, 0, 0, 26, c)); q.g.restore(); },
  'Effects': (q, t) => { const g = q.g, d = t % .25 < .1 ? 6 : 0; mid(q, t); if (d) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .55; q.box(72 - d, 24, 156, 14, 0, '#f04').box(72 + d, 62, 156, 10, 0, '#0cf'); g.restore(); } for (let i = 0; i < 9; i++) q.fade(.5 + .5 * Math.sin(t * 20 + i * 2), () => q.say('✦', 84 + (i * 53) % 140, 22 + (i * 31) % 76, 11, '#fff')); },
  'Overlay': (q, t) => { const k = span(t, .15, .4); q.film(60, 8, 180, 100, t); q.film(176, 14 - (1 - k) * 90, 58, 40, t + .4, { night: 1, r: 6 }).line(176, 14 - (1 - k) * 90, 58, 40, 6, '#fff'); },
  'Captions': (q, t) => { q.film(50, 8, 200, 100, t, { night: 1 }).box(76, 78, 148, 22, 6, 'rgba(0,0,0,.65)'); ['say', 'it,', 'see', 'it'].forEach((w, i) => q.say(w, 98 + i * 35, 89.5, 14, Math.floor(t * 4) === i ? YE : '#fff')); },
  'Stickers': (q, t) => { ['★', '♥', '✿', '☻'].forEach((s, i) => { const k = EASES.back(clamp((t - i * .13) / .2, 0, 1)), z = Math.max(.01, k); q.turn(54 + i * 64, 58, .18 * Math.sin(t * 12.57 + i), z, z, () => q.say(s, 0, 0, 46, [YE, OR, '#ff8fd6', TE][i])); }); },
  'Blur, split screen and counters': (q, t) => { q.film(30, 14, 74, 88, t).film(108, 14, 74, 88, t + .5, { night: 1 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) q.box(44 + i * 10, 26 + j * 10, 10, 10, 0, ['#e7a67c', '#c98a6a', '#f3c79e'][(i * 2 + j) % 3]); q.say(String(Math.round(100 * EASES.out(clamp(t / .7, 0, 1)))) + '%', 238, 58, 30, YE); },
  'Text to speech and avatars': (q, t) => { const o = Math.abs(Math.sin(t * 25)); q.box(20, 30, 96, 48, 10, '#f4f2ee').say('Hello!', 68, 54, 19, '#17171a'); wave(q, 128, 54, 60, 40, OR, i => .2 + .8 * Math.abs(Math.sin(i + t * 25))); q.dot(238, 58, 38, YE).dot(225, 48, 5, '#222').dot(251, 48, 5, '#222').box(226, 66 - o * 2, 24, 4 + o * 14, 9, '#7a1f0c'); },
  'Connect Claude': (q, t) => { const s = 'Make it vertical'.slice(0, Math.ceil(clamp(t / .35, 0, 1) * 16)), k = span(t, .5, .75), w = lerp(120, 50, k), hh = lerp(68, 88, k); q.box(14, 40, 140, 36, 12, '#f4f2ee').say(s, 26, 58.5, 14, '#17171a', 'left'); q.fade(span(t, .4, .5) - span(t, .7, .8), () => q.say('✦', 226, 14, 20, YE)); q.film(226 - w / 2, 62 - hh / 2, w, hh, t); },
  'Transitions': (q, t) => { const k = span(t, .3, .7), g = q.g; mid(q, .4); g.save(); g.beginPath(); g.arc(150, 58, 100 * k, 0, 7); g.clip(); mid(q, .6, { night: 1 }); g.restore(); },
  'Shape and background': (q, t) => { const k = span(t, .2, .4) - span(t, .8, 1), w = lerp(160, 58, k), hh = lerp(90, 102, k), g = q.g; g.save(); g.beginPath(); g.roundRect(150 - w / 2, 58 - hh / 2, w, hh, 7); g.clip(); q.fade(.45, () => q.film(20, -30, 260, 180, .4)); const s = Math.min(w, 160), z = s * 90 / 160; q.film(150 - s / 2, 58 - z / 2, s, z, t, { r: 0 }); g.restore(); q.line(150 - w / 2, 58 - hh / 2, w, hh, 7, '#fff'); },
  'Search': (q, t) => { const s = 'flip'.slice(0, Math.ceil(clamp((t - .1) / .4, 0, 1) * 4)); q.box(50, 14, 200, 32, 9, '#f4f2ee').say(s || ' ', 88, 30.5, 16, '#17171a', 'left').line(64, 22, 11, 11, 6, '#17171a').fade(Math.floor(t * 10) % 2, () => q.box(90 + s.length * 8, 22, 2, 16, 1, OR)); ['Mirror flip', 'Flip in'].forEach((w, i) => { const k = span(t, .5 + i * .1, .65 + i * .1); q.fade(k, () => q.box(50, 54 + i * 28, 200, 24, 7, GR).say(w, 64, 66.5 + i * 28, 13, '#f4f2ee', 'left')); }); },
  'Your projects': (q, t) => { const n = Math.floor(t * 3); for (let i = 0; i < 3; i++) { const u = i === n ? 1.12 : 1; q.turn(64 + i * 86, 58, 0, u, u, () => { q.film(-36, -26, 72, 52, t + i * .3, { night: i === 1 }); if (i === n) q.line(-36, -26, 72, 52, 7, '#fff'); }); } },
  'Quality': (q, t) => { const n = Math.floor(t * 4), z = [16, 8, 3, 0][n], g = q.g; mid(q, .45); if (z) for (let x = 72; x < 228; x += z) for (let y = 10; y < 106; y += z) { const v = (y - 10) / 96, ball = Math.hypot(x + z / 2 - 141, y + z / 2 - 48) < 13; q.box(x, y, z + .5, z + .5, 0, ball ? TE : v > .68 ? '#b8455a' : `rgb(255,${Math.round(154 + 60 * v)},${Math.round(90 + 60 * v)})`); } void g; q.say(['480p', '720p', '1080p', '4K'][n], 262, 58, 14); },
  'Export': (q, t) => { const k = clamp(t / .6, 0, 1); q.film(98, 8, 104, 66, t).box(60, 88, 180, 8, 4, GR).box(60, 88, 180 * k, 8, 4, OR); const u = EASES.back(clamp((t - .62) / .15, 0, 1)); if (t > .62) q.dot(150, 41, 22 * u, '#2fc26b').say('✓', 150, 42, 24 * Math.max(.05, u), '#fff'); },
};
const HELLO = (q, t) => { ['Split', 'Text', 'Overlay', 'Move triggers', 'Stickers'].forEach((_, i) => { const a = t * 6.283 + i * 1.257, z = .75 + .25 * Math.sin(a); q.fade(.45 + .55 * z, () => q.turn(150 + 108 * Math.cos(a), 58 + 20 * Math.sin(a), .1 * Math.cos(a * 2), z, z, () => [() => q.film(-32, -22, 64, 44, t + i * .2, { night: i % 2 }), () => q.say('Aa', 0, 0, 38, YE), () => q.film(-30, -20, 60, 40, t, { night: 1 }), () => wave(q, -28, 0, 56, 40, TE, j => .3 + .7 * Math.abs(Math.sin(j + t * 12))), () => q.say('★', 0, 0, 46, OR)][i]())); }); };
const BYE = (q, t) => { for (let i = 0; i < 44; i++) { const u = (t + (i * .37) % 1) % 1, x = (i * 71) % DW + 10 * Math.sin(u * 9 + i); q.turn(x, u * (DH + 20) - 10, u * 9 + i, 1, 1, () => q.box(-3, -5, 6, 10, 1, [OR, TE, YE, BL, '#ff8fd6'][i % 5])); } q.turn(150, 58, .06 * Math.sin(t * 12.57), 1, 1, () => q.say('Ready!', 0, 0, 40)); };
/** Keep the current step's picture moving. People who ask their phone for less motion get one still frame. */
function runDemo(cv, f) {
  cancelAnimationFrame(TR.raf); const d = Math.min(2, devicePixelRatio || 1); cv.width = DW * d; cv.height = DH * d; const g = cv.getContext('2d'), q = brush(g), t0 = performance.now(), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const go = () => { if (!TR || !cv.isConnected) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, DW, DH); f(q, still ? .55 : (performance.now() - t0) / 3400 % 1); if (!still) TR.raf = requestAnimationFrame(go); }; go();
}

function startTour() {
  if (TR) return; if (S.playing) stop(); closeSheet(); for (const d of $$('dialog[open]')) d.close();
  const hole = h('div', { class: 'tr-hole' }), card = h('div', { class: 'tr-card', 'aria-live': 'polite' }), d = h('dialog', { id: 'tour' }, hole, card); d.setAttribute('aria-label', 'Tutorial');
  TR = { d, hole, card, i: -1, sel: [...S.sel], multi: S.multi, raf: 0 }; S.multi = false;
  d.addEventListener('cancel', e => { e.preventDefault(); endTour(); });
  d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') goTour(Math.min(TOUR.length, TR.i + 1)); else if (e.key === 'ArrowLeft' && TR.i > -1) goTour(TR.i - 1); });
  /* Swipe the card to turn the page. */
  let from = null; card.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY }; }); d.addEventListener('pointerup', e => { if (!from || !TR) return; const x = e.clientX - from.x, y = e.clientY - from.y; from = null; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) x < 0 ? TR.i < TOUR.length && goTour(TR.i + 1) : TR.i > -1 && goTour(TR.i - 1); }); d.addEventListener('pointercancel', () => from = null);
  document.body.append(d); d.showModal(); addEventListener('resize', placeTour); goTour(-1);
}
/** -1 is the welcome, 0 onwards the steps, and one past the end is the goodbye. */
function goTour(i) {
  if (!TR) return; const fwd = i >= TR.i; TR.i = i; const n = TOUR.length, b = (label, f, main) => h('button', { class: 'btn' + (main ? ' main' : ''), onclick: f }, label), cv = h('canvas', { class: 'tr-demo', 'aria-hidden': 'true' }); let demo, body;
  if (i < 0 || i >= n) { S.demo = null; if (S.sel.size) select(null); renderStrip(); TR.at = null; }
  if (i < 0) { demo = HELLO; body = [h('h2', {}, 'Welcome to Offcut'), h('p', {}, 'See what every part does in a couple of minutes. Start from the top, or jump to a part.'), h('div', { class: 'tr-chaps' }, ...CHAPS.map(c => h('button', { onclick: () => goTour(TOUR.findIndex(s => s[0] === c)) }, icon(CHAP_IC[c], 18), h('b', {}, c), h('small', {}, `${TOUR.filter(s => s[0] === c).length} steps`)))), h('div', { class: 'tr-bar' }, b('Skip', () => endTour()), b('Start', () => goTour(0), true))]; }
  else if (i >= n) { demo = BYE; tourSeen(true); body = [h('h2', {}, 'You are all set'), h('p', {}, phone() ? 'To see this again, slide the bottom row to the end and tap Tutorial.' : 'To see this again, search for Tutorial.'), h('div', { class: 'tr-bar' }, b('Back', () => goTour(n - 1)), b('Start editing', () => endTour(true), true))]; }
  else {
    const [ch, title, words, where, clip] = TOUR[i];
    if (clip) { const c = selected().find(c => c.type === 'video' || c.type === 'image') || onTrack(mainTrack().id).find(c => c.type === 'video') || underHead(); if (c && !S.sel.has(c.id)) select(c.id); } else if (S.sel.size) select(null);
    /* Show a video's tools even if this project has no video yet. */
    S.demo = clip ? { type: 'video', track: mainTrack().id } : null; closeSheet(); renderStrip(); TR.at = null; for (const q of where) { const e = $$(q).find(onScreen); if (e) { TR.at = e; break; } }
    if (TR.at?.closest('#strip,#rail')) TR.at.scrollIntoView({ inline: 'center', block: 'nearest' });
    demo = DEMOS[title]; body = [h('div', { class: 'tr-segs', 'aria-hidden': 'true' }, ...CHAPS.map(c => { const l = TOUR.filter(s => s[0] === c).length, a = TOUR.findIndex(s => s[0] === c); return h('i', { style: { flex: l } }, h('b', { style: { width: clamp((i + 1 - a) / l, 0, 1) * 100 + '%' } })); })),
      h('small', {}, icon(CHAP_IC[ch], 14), `${ch}, step ${i + 1} of ${n}`), h('h2', {}, title), h('p', {}, typeof words === 'function' ? words() : words), h('div', { class: 'tr-bar' }, b('Skip', () => endTour()), b('Back', () => goTour(i - 1)), b(i + 1 < n ? 'Next' : 'Finish', () => goTour(i + 1), true))];
  }
  TR.card.replaceChildren(h('div', { class: 'tr-page ' + (fwd ? 'fwd' : 'bwd') }, cv, ...body)); runDemo(cv, demo); placeTour(); requestAnimationFrame(placeTour); TR.card.querySelector('.main').focus({ preventScroll: true });
}
/** Light up the button and put the words on whichever side has room. */
function placeTour() {
  if (!TR) return; TR.card.classList.remove('lean'); if (TR.at?.isConnected) { const r = TR.at.getBoundingClientRect(); /* No room for the picture without covering the button: leave the picture out. */ if (Math.max(innerHeight - r.bottom, r.top) < TR.card.offsetHeight + 33 && Math.max(r.left, innerWidth - r.right) < TR.card.offsetWidth + 29) TR.card.classList.add('lean'); }
  const { hole, card, at } = TR, W = innerWidth, H = innerHeight, r = at?.isConnected && at.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, put = (x, y) => { card.style.left = x + 'px'; card.style.top = clamp(y, 8, Math.max(8, H - ch - 8)) + 'px'; };
  card.classList.remove('up', 'down'); if (!r) { hole.classList.add('none'); hole.removeAttribute('style'); return put((W - cw) / 2, (H - ch) / 2); }
  hole.classList.remove('none'); hole.classList.toggle('tr-calm', r.width > 200); const x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, r.right + 5), y1 = Math.min(H - 4, r.bottom + 5); Object.assign(hole.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  const below = H - y1, need = ch + 28, x = clamp((x0 + x1) / 2 - cw / 2, 12, Math.max(12, W - cw - 12)); card.style.setProperty('--tip', clamp((x0 + x1) / 2 - x, 24, cw - 24) + 'px');
  if (below >= need) { card.classList.add('up'); put(x, y1 + 16); } else if (y0 >= need) { card.classList.add('down'); put(x, y0 - ch - 16); }
  else if (Math.max(x0, W - x1) > cw + 24) put(x0 > W - x1 ? x0 - cw - 14 : x1 + 14, (y0 + y1) / 2 - ch / 2); else put(x, below > y0 ? H - ch - 8 : 8);
}
function endTour(done) {
  if (!TR) return; const { d, sel, multi, raf } = TR; cancelAnimationFrame(raf); TR = null; S.demo = null; removeEventListener('resize', placeTour); tourSeen(true); d.close(); d.remove(); S.multi = multi; select(sel.filter(clipOf)); renderStrip(); $('#strip').scrollLeft = 0;
  if (!done) toast(phone() ? 'Skipped. Tutorial is at the end of the bottom row if you want it later.' : 'Skipped. Search for Tutorial if you want it later.');
}
TOOLS.tour = ['Tutorial', 'tour', () => startTour()]; ROOT.push('tour');
