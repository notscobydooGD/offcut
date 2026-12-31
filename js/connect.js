'use strict';
/* Connecting to the person's own Claude. Three ways, picked in this order:
   host: Offcut is open on claude.ai, which asks Claude for us.
   key:  the person's own API key, sent only to Anthropic, straight from this device.
   app:  no key. Offcut copies the request, the person pastes it to Claude and brings the answer back. */
Object.assign(ICONS, { plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4' });
const CL = { way: '', key: '', model: '', cap: 0, models: [], sdk: null };
const clStore = (s, k, v) => { try { if (v === undefined) return s()[k] || ''; if (v) s()[k] = v; else delete s()[k]; } catch { } return ''; }, clLong = () => localStorage, clShort = () => sessionStorage;
CL.key = clStore(clLong, 'offcutKey') || clStore(clShort, 'offcutKey'); CL.model = clStore(clLong, 'offcutModel'); CL.way = CL.key ? 'key' : clStore(clLong, 'offcutWay') === 'app' ? 'app' : '';
const claudeWay = () => self.claude?.use ? 'host' : CL.way;
/** The official library, fetched only when a key is used. */
const clSdk = () => CL.sdk ||= new Promise((ok, no) => { const s = h('script', { src: 'vendor/anthropic.js' }); s.onload = () => ok(self.AnthropicSDK); s.onerror = () => { CL.sdk = null; s.remove(); no(new Error('offline')); }; document.head.append(s); });
const clClient = async key => { const A = await clSdk(); return new A({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 }); };
function clWhy(e) {
  const A = self.AnthropicSDK, m = String(e?.error?.error?.message || e?.message || ''); if (!A) return 'Offcut could not load its Claude part. Check your internet and try again.';
  if (e instanceof A.APIUserAbortError) return 'Stopped.'; if (e instanceof A.AuthenticationError) return 'Claude did not accept that key. Check it, or make a new one.'; if (/credit balance|billing/i.test(m)) return 'Your Anthropic account has no credit left. Add some, then try again.';
  if (e instanceof A.PermissionDeniedError) return 'That key is not allowed to do this.'; if (e instanceof A.NotFoundError) return 'That Claude model is not available to your key. Pick another under Connect Claude.'; if (e instanceof A.RateLimitError) return 'You have reached your limit for now. Wait a minute and try again.';
  if (e instanceof A.APIConnectionError) return 'Could not reach Claude. Check your internet.'; if (e instanceof A.APIError && e.status >= 500) return 'Claude is busy. Try again in a minute.'; return e?.plain ? m : 'Claude did not answer. Try again.';
}
/** Which models this key can use, newest first. This also checks the key, and costs nothing. */
async function clModels(key) { const c = await clClient(key), l = []; for await (const m of c.models.list({ limit: 100 })) l.push({ id: m.id, name: m.display_name || m.id, at: +new Date(m.created_at) || 0, cap: m.max_tokens || 0 }); return l.sort((a, b) => b.at - a.at); }
async function askKey(prompt, o) {
  if (!CL.model || !CL.cap) { CL.models = await clModels(CL.key); clPick(CL.models.find(m => m.id === CL.model) || CL.models.find(m => /opus/i.test(m.id)) || CL.models[0]); }
  const A = await clSdk(), c = await clClient(CL.key), base = { model: CL.model, max_tokens: Math.min(32000, CL.cap || 8000), messages: [{ role: 'user', content: prompt }] }, go = async extra => { let t = ''; const s = c.beta.messages.stream({ ...base, ...extra }, { signal: o.signal }); s.on('text', d => { t += d; o.onText?.({ text: t, delta: d }); }); return s.finalMessage(); };
  /* If the first model declines, Anthropic tries its recommended stand-in. Older models do not know that setting. */
  let r; try { r = await go({ betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }); } catch (e) { if (!(e instanceof A.BadRequestError) || !/fallback/i.test(e.message)) throw e; r = await go({}); }
  const plain = m => Object.assign(new Error(m), { plain: true }); if (r.stop_reason === 'refusal') throw plain('Claude would not do that one. Try asking another way.'); if (r.stop_reason === 'max_tokens') throw plain('That answer was too long to finish. Ask for something simpler.');
  return r.content.filter(b => b.type === 'text').map(b => b.text).join('');
}
function clPick(m) { if (!m) throw Object.assign(new Error('That key cannot use any Claude models.'), { plain: true }); CL.model = m.id; CL.cap = m.cap; clStore(clLong, 'offcutModel', m.id); }

/* ---- Through the Claude app ---- */
const JOB_AGE = 36e5;
/** Copy the request out, then bring the answer in. The job is kept, because a phone may close this page while the Claude app is open. */
function askByHand(prompt, job, back) {
  const d = clDialog(), box = h('textarea', { id: 'clans', rows: 4, placeholder: 'Paste the whole answer here', 'aria-label': 'Claude\'s answer' }), msg = h('p', { class: 'dim', role: 'status' }), full = prompt + (['ideas', 'script'].includes(job.kind) ? '\n\nReply in the chat itself, not in a file or an artifact.' : '\n\nReply in the chat itself, inside one code block. Do not make a file or an artifact, and do not run anything.');
  const done = () => { const t = box.value.trim(); if (!t) return void (msg.textContent = 'Paste the answer first.'); if (t.slice(0, 200) === full.trim().slice(0, 200)) return void (msg.textContent = 'That is the question, not the answer. Copy what Claude wrote back.'); if (job.kind === 'sticker' || job.kind === 'picture' ? !/<svg[\s\S]*<\/svg>/.test(t) : job.kind === 'edit' && !/\{[\s\S]*\}/.test(t)) return void (msg.textContent = 'Part of the answer is missing. Use the copy button under Claude\'s reply.'); clStore(clLong, 'offcutAsk', ''); d.close(); finishAsk(t, job); };
  const copy = async () => { clStore(clLong, 'offcutAsk', JSON.stringify({ at: Date.now(), pid: S.p.id, prompt, job })); saveNow(); if (await clCopy(full)) { one.replaceChildren(icon('ok', 18), 'Copied'); msg.textContent = ''; } else msg.textContent = 'Copying is blocked here. Allow it, then try again.'; }, one = btn('Copy the request', copy, back ? '' : 'main', 'dup');
  clShow(d, back ? 'Got your answer?' : 'Ask Claude', h('ol', { class: 'cl-steps' },
    h('li', {}, h('b', {}, 'Copy the request'), h('p', { class: 'dim' }, 'Offcut has written it for you.'), one),
    h('li', {}, h('b', {}, 'Paste it to Claude and send it'), h('a', { class: 'btn', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'Open Claude')),
    h('li', {}, h('b', {}, 'Copy the reply and come back'), box, h('div', { class: 'bar wrap' }, navigator.clipboard?.readText ? btn('Paste', async () => { try { box.value = await navigator.clipboard.readText(); done(); } catch { msg.textContent = 'Hold the box and tap Paste.'; } }, 'main') : '', btn('Use this answer', done, navigator.clipboard?.readText ? '' : 'main')))), msg,
    h('button', { class: 'cl-link', onclick: () => { d.close(); openConnect(true); } }, 'Do this automatically instead'));
  d.addEventListener('close', () => { if (!d.dataset.keep) clStore(clLong, 'offcutAsk', ''); }, { once: true }); if (back) one.classList.remove('main');
}
/** Clipboard writing has to start inside the tap, so nothing may be awaited first. */
async function clCopy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = h('textarea', { value: t, readOnly: true, style: { position: 'fixed', opacity: 0 } }); ($('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok; } }
/** Pick up where we left off if the page was closed while the person was in the Claude app. */
function resumeAsk() { let j; try { j = JSON.parse(clStore(clLong, 'offcutAsk') || 'null'); } catch { } if (!j) return false; if (Date.now() - j.at > JOB_AGE || j.pid !== S.p.id || typeof j.prompt !== 'string' || !j.job) { clStore(clLong, 'offcutAsk', ''); return false; } askByHand(j.prompt, j.job, true); return true; }

/* ---- The Connect screen ---- */
function clDialog() { $('#clink')?.remove(); const d = h('dialog', { id: 'clink' }); document.body.append(d); return d; }
function clShow(d, title, ...kids) { d.replaceChildren(h('header', {}, h('h2', {}, title), h('button', { class: 'mini', 'aria-label': 'Close', onclick: () => d.close() }, icon('x', 18))), h('div', { class: 'exb' }, ...kids)); if (!d.open) d.showModal(); d.scrollTop = 0; }
function openConnect(choose) {
  if (S.playing) stop(); const d = clDialog(), can = h('p', { class: 'dim' }, 'Then Claude can edit from plain words, draw stickers and pictures, and write titles and voice-overs.'), tryIt = btn('Ask for a change', () => { d.close(); openExtra('ask'); }, 'main big', 'spark'), way = claudeWay();
  if (way === 'host') return clShow(d, 'Connect Claude', h('p', {}, 'You opened Offcut on claude.ai, so it uses the Claude account you are signed in to. Claude asks for your permission the first time.'), tryIt);
  const drop = () => { CL.way = CL.key = CL.model = ''; CL.cap = 0; CL.models = []; for (const s of [clLong, clShort]) for (const k of ['offcutKey', 'offcutModel', 'offcutWay', 'offcutAsk']) clStore(s, k, ''); renderLib(); d.close(); openConnect(); };
  if (way && choose !== true) {
    const pick = h('select', { class: 'wide', 'aria-label': 'Which Claude', onchange: e => clPick(CL.models.find(m => m.id === e.target.value)) }), fill = () => pick.replaceChildren(...CL.models.map(m => h('option', { value: m.id, selected: m.id === CL.model }, m.name)));
    if (way === 'key') CL.models.length ? fill() : (pick.replaceChildren(h('option', {}, 'Loading')), clModels(CL.key).then(l => { CL.models = l; clPick(l.find(m => m.id === CL.model) || l.find(m => /opus/i.test(m.id)) || l[0]); fill(); }).catch(e => { pick.replaceWith(h('p', { class: 'dim' }, clWhy(e))); }));
    return clShow(d, 'Claude is connected', way === 'key' ? h('label', { class: 'nm2' }, h('span', { class: 'dim' }, 'Which Claude'), pick) : h('p', {}, 'Offcut copies each request for you to paste into the Claude app, then you bring the answer back.'), tryIt, way === 'key' ? h('p', { class: 'dim' }, 'Each request is charged to your Anthropic account. Disconnecting removes the key from this device.') : '', h('div', { class: 'bar wrap' }, way === 'app' ? btn('Use an API key instead', () => { d.close(); openConnect(true); }) : '', btn('Disconnect', drop)));
  }
  const key = h('input', { class: 'wide', id: 'clkey', type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'Paste your key', 'aria-label': 'API key' }), keep = h('input', { type: 'checkbox', id: 'clkeep' }), msg = h('p', { class: 'dim', role: 'status' }), go = btn('Connect with this key', async () => {
    const k = key.value.trim(); if (!k) return void (msg.textContent = 'Paste your key first.'); go.disabled = true; msg.textContent = 'Checking the key';
    try { const l = await clModels(k); CL.models = l; clPick(l.find(m => /opus/i.test(m.id)) || l[0]); CL.key = k; CL.way = 'key'; clStore(keep.checked ? clLong : clShort, 'offcutKey', k); renderLib(); if (d.open) openConnect(); } catch (e) { msg.textContent = clWhy(e); } finally { go.disabled = false; }
  });
  clShow(d, 'Connect Claude', can, h('section', { class: 'cl-way' }, h('h3', {}, 'With the Claude app'), h('p', {}, 'Free with your normal Claude account. Offcut writes each request, you paste it to Claude, then paste the answer back.'), btn('Use the Claude app', () => { CL.way = 'app'; clStore(clLong, 'offcutWay', 'app'); renderLib(); d.close(); openExtra('ask'); toast('Claude is connected. Say what you want changed.'); }, 'main')),
    h('details', { class: 'cl-way', open: choose === true }, h('summary', {}, h('b', {}, 'Automatically, with an API key'), h('small', {}, 'No copying, but each request costs money')), h('p', {}, 'This is a separate paid account from the Claude app. Make a key on ', h('a', { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener' }, 'Anthropic\'s site'), ', and set a spending limit there.'), key, h('label', { class: 'cl-keep' }, keep, h('span', {}, 'Remember it on this device')), h('p', { class: 'dim' }, 'A key works like a password that spends your money. It goes only from this device to Anthropic. Do not share it, and do not tick this on a shared device.'), go, msg));
}
TOOLS.claude = ['Connect Claude', 'plug', openConnect]; ROOT.splice(ROOT.indexOf('generate') + 1, 0, 'claude');
