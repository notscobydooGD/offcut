'use strict';
/* The tutorial: points at the real buttons one at a time. It only selects and scrolls, so it never changes a project. */
Object.assign(ICONS, { tour: 'M12 3a9 9 0 1 0 .1 0M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.1' });
const strip = k => `#strip [data-tool="${k}"]`, rail = k => `#rail button[data-tab="${k}"]`;
/* [chapter, title, words, places to point at (first one on screen wins), needs a clip selected] */
const TOUR = [
  ['The basics', 'Add your videos', 'Tap here to bring in videos and photos. They stay on your device.', ['#empty:not([hidden])', '.addmain', rail('media')]],
  ['The basics', 'The timeline', () => phone() ? 'Slide it to move through your video. Pinch to zoom. Hold a clip to pick it up, and drag its ends to trim it.' : 'Click to move through your video. Drag clips to move them, and drag their ends to trim.', ['#tl']],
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
  ['Add things', 'Transitions', 'Choose how one clip changes into the next. You can also tap the small square between two clips.', [strip('trans'), rail('trans')]],
  ['Add things', 'Shape and background', 'Set the shape of the whole video, and what shows behind clips that do not fill it.', [strip('ratio'), '#insp']],
  ['Finish', 'Search', 'Cannot find something? Type its name here. It finds every tool, effect, sticker and sound.', ['#find']],
  ['Finish', 'Your projects', 'Everything saves by itself. Tap here to open an old project or start a new one.', ['#home', '#logo']],
  ['Finish', 'Quality', 'Choose the size and frames a second. 1080p suits most phones.', ['#qual']],
  ['Finish', 'Export', () => phone() ? 'Makes your finished video with no watermark. When it is ready, tap Save to Photos.' : 'Makes your finished video with no watermark.', ['#export']],
];
let TR = null;
const tourSeen = v => { try { if (v) localStorage.offcutTour = '1'; return !!localStorage.offcutTour; } catch { return true; } };
const onScreen = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
function startTour() {
  if (TR) return; if (S.playing) stop(); closeSheet(); for (const d of $$('dialog[open]')) d.close();
  const hole = h('div', { class: 'thole' }), card = h('div', { class: 'tcard', 'aria-live': 'polite' }), d = h('dialog', { id: 'tour' }, hole, card); d.setAttribute('aria-label', 'Tutorial');
  TR = { d, hole, card, i: -1, sel: [...S.sel], multi: S.multi }; S.multi = false;
  d.addEventListener('cancel', e => { e.preventDefault(); endTour(); });
  d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') goTour(TR.i + 1); else if (e.key === 'ArrowLeft' && TR.i > 0) goTour(TR.i - 1); });
  document.body.append(d); d.showModal(); addEventListener('resize', placeTour); goTour(-1);
}
function goTour(i) {
  if (!TR) return; if (i >= TOUR.length) return endTour(true); TR.i = i; const b = (label, f, main) => h('button', { class: 'btn' + (main ? ' main' : ''), onclick: f }, label);
  if (i < 0) { TR.at = null; TR.card.replaceChildren(h('h2', {}, 'Welcome to Offcut'), h('p', {}, `A quick tour of what Offcut can do, in ${TOUR.length} short steps. You can skip it at any point.`), h('div', { class: 'tbar' }, b('Skip', () => endTour()), b('Start', () => goTour(0), true))); placeTour(); TR.card.querySelector('.main').focus(); return; }
  const [ch, title, words, where, clip] = TOUR[i];
  if (clip) { const c = selected().find(c => c.type === 'video' || c.type === 'image') || onTrack(mainTrack().id).find(c => c.type === 'video') || underHead(); if (c && !S.sel.has(c.id)) select(c.id); } else if (S.sel.size) select(null);
  /* Show a video's tools even if this project has no video yet. */
  S.demo = clip ? { type: 'video', track: mainTrack().id } : null; closeSheet(); renderStrip(); TR.at = null; for (const q of where) { const e = $$(q).find(onScreen); if (e) { TR.at = e; break; } }
  if (TR.at?.closest('#strip,#rail')) TR.at.scrollIntoView({ inline: 'center', block: 'nearest' });
  TR.card.replaceChildren(h('small', {}, `${ch}, ${i + 1} of ${TOUR.length}`), h('h2', {}, title), h('p', {}, typeof words === 'function' ? words() : words), h('i', { class: 'tprog' }, h('b', { style: { width: (i + 1) / TOUR.length * 100 + '%' } })),
    h('div', { class: 'tbar' }, i + 1 < TOUR.length ? b('Skip', () => endTour()) : '', i ? b('Back', () => goTour(i - 1)) : '', b(i + 1 < TOUR.length ? 'Next' : 'Start editing', () => goTour(i + 1), true)));
  placeTour(); requestAnimationFrame(placeTour); TR.card.querySelector('.main').focus({ preventScroll: true });
}
/** Light up the button and put the words on whichever side has room. */
function placeTour() {
  if (!TR) return; const { hole, card, at } = TR, W = innerWidth, H = innerHeight, r = at?.isConnected && at.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
  if (!r) { Object.assign(hole.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: 0, height: 0 }); hole.classList.add('none'); card.style.left = (W - cw) / 2 + 'px'; card.style.top = (H - ch) / 2 + 'px'; return; }
  hole.classList.remove('none'); const x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, r.right + 5), y1 = Math.min(H - 4, r.bottom + 5); Object.assign(hole.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
  const below = H - y1, side = Math.max(below, y0) < ch + 24; let x = clamp((x0 + x1) / 2 - cw / 2, 12, W - cw - 12), y = below >= ch + 24 ? y1 + 12 : y0 - ch - 12;
  if (side) { x = x0 > W - x1 ? Math.max(12, x0 - cw - 12) : Math.min(W - cw - 12, x1 + 12); y = clamp((y0 + y1) / 2 - ch / 2, 12, H - ch - 12); }
  card.style.left = x + 'px'; card.style.top = Math.max(12, y) + 'px';
}
function endTour(done) {
  if (!TR) return; const { d, sel, multi } = TR; TR = null; S.demo = null; removeEventListener('resize', placeTour); tourSeen(true); d.close(); d.remove(); S.multi = multi; select(sel.filter(clipOf)); renderStrip(); $('#strip').scrollLeft = 0;
  toast(done ? 'That is everything. Have fun!' : phone() ? 'Skipped. Tutorial is at the end of the bottom row if you want it later.' : 'Skipped. Search for Tutorial if you want it later.');
}
TOOLS.tour = ['Tutorial', 'tour', () => startTour()]; ROOT.push('tour');
