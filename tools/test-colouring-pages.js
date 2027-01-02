// Tests every control on the colouring book's Pages screen (studio/colouring.html), in every
// book kind, against a local engine. After each action it checks the screen (spreads, page
// numbers, count line, chosen page, thumbnails, buttons) and the pages the Make button would
// send; then it makes one real book per kind and checks the engine's page count.
//
// Needs a local engine (ytehsin/redword, apps/studio-api) and this repository served:
//   RW_ACCESS_SECRET=<16+ chars> RW_ADMIN_PASSWORD=<pw> RW_RATE_LIMIT=0 \
//     python -m uvicorn redworm.server.app:app --port 8077
//   python3 -m http.server 8078
// Then: RW_ADMIN_PASSWORD=<pw> node tools/test-colouring-pages.js [--quick] [--shots=DIR]
// --quick makes no books; --only=kinds,switch,limits,removes,free,reload,make runs only those parts. Uses the Playwright already installed (require('playwright')).

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const API = process.env.RW_API || 'http://localhost:8077';
const SITE = process.env.SITE || 'http://localhost:8078';
const PW = process.env.RW_ADMIN_PASSWORD;
const QUICK = process.argv.includes('--quick');
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || '').split(',').filter(Boolean);
const part = (name) => !ONLY.length || ONLY.includes(name);
const SHOTS = (process.argv.find(a => a.startsWith('--shots=')) || '').slice(8) || null;
if (!PW) { console.error('Set RW_ADMIN_PASSWORD.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const KINDS = ['both', 'guide', 'pictures', 'numbers', 'dots', 'trace', 'mirror', 'borders'];
const MODE_OF = { both: 'outline', guide: 'outline', pictures: 'outline', numbers: 'numbers', dots: 'dots', trace: 'trace', mirror: 'mirror', borders: 'outline' };
const PAINTABLE = ['object', 'letter', 'abc', 'hindi', 'count', 'words'];

// ── The engine's page plan (redworm/colouring/book.py: plan), written again here ──
function plan(n, one, facing) {
  const out = ['title', 'copy', 'mine'];
  out.push(...(one ? ['blank', 'test', 'blank'] : ['test']));
  if (facing) {
    if (!one) out.push('blank');
    for (let k = 0; k < n; k += 2) { const pair = [['draw', k + 1], ['draw', k]]; out.push(...(one ? ['blank', ...pair, 'blank'] : pair)); }
  } else for (let k = 0; k < n; k++) out.push(...(one ? [['draw', k], 'blank'] : [['draw', k]]));
  out.push('thanks');
  out.push(...(out.length % 2 ? ['blank'] : ['blank', 'blank']));
  return out;
}
const pageOf = (slots, k) => slots.findIndex(s => Array.isArray(s) && s[1] === k) + 1;

let failures = 0, checks = 0, shotN = 0;
const fails = [];
function ok(cond, what) { checks++; if (!cond) { failures++; fails.push(what); console.log('  FAIL ' + what); } return cond; }
const cut = (t) => String(t).length > 240 ? String(t).slice(0, 240) + '…' : t;
function eq(a, b, what) { const A = JSON.stringify(a), B = JSON.stringify(b); return ok(A === B, `${what}: got ${cut(A)}, want ${cut(B)}`); }

async function main() {
  // A pass for the owner, as the admin page gets one.
  const r = await fetch(API + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: PW }) });
  if (!r.ok) throw new Error('Admin sign-in failed: ' + r.status);
  const PASS = (await r.json()).pass;

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  await ctx.route('**/studio/config.js', (rt) => rt.fulfill({ contentType: 'application/javascript', body: `window.RW_API=${JSON.stringify(API)};` }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (rt) => rt.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  // Failed requests are listed by address below; the free-picture search may be offline (Openverse),
  // and the cover step cancels a preview when a newer one replaces it.
  page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('response', (res) => { if (res.status() >= 400 && !/\/free\?/.test(res.url())) errors.push(`${res.status()} ${res.url()}`); });
  page.on('requestfailed', (rq) => { if (!/fonts\.g/.test(rq.url()) && !(/\/cover-preview/.test(rq.url()) && rq.failure().errorText === 'net::ERR_ABORTED')) errors.push(`failed ${rq.url()} ${rq.failure().errorText}`); });
  page.on('dialog', (d) => d.accept());

  await page.goto(SITE + '/studio/index.html');
  await page.evaluate((p) => { localStorage.clear(); localStorage.setItem('rw_owner', p); sessionStorage.setItem('rp_owner', '1'); sessionStorage.setItem('rp_colouring_from_studio', '1'); }, PASS);
  const open = async () => {
    await page.goto(SITE + '/studio/colouring.html?from=admin');
    await page.waitForFunction(() => document.querySelector('#v1.on, #v2.on'), null, { timeout: 90000 })
      .catch(async (e) => { console.log('Page did not open:', await page.locator('#v0').innerText().catch(() => ''), errors, await page.evaluate(() => localStorage.getItem('rw_colouring2')).then(t => t && t.slice(0, 400))); throw e; });
  };
  await open();

  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${String(++shotN).padStart(2, '0')}-${name}.png`) }); };
  const CAT = await page.evaluate(() => CAT);
  const catOf = (p) => {
    if (p.kind === 'object') return CAT.categories.find(c => c.kind === 'object' && c.items.some(i => i.book === p.book && i.item === p.item));
    if (p.kind === 'hindi') return CAT.categories.find(c => c.kind === 'hindi' && c.items.some(i => i.seed === p.seed));
    return CAT.categories.find(c => c.kind === p.kind);
  };
  const isMirror = (p) => p.kind === 'object' && CAT.categories.some(c => c.items.some(i => i.book === p.book && i.item === p.item && i.mirror));
  const modesOf = (p) => {
    if (!PAINTABLE.includes(p.kind) || (p.kind === 'object' && p.book === 'islamic_art')) return [];
    if (p.kind === 'words') return ['painted', 'trace'];
    const c = catOf(p); return (c ? c.modes : ['painted', 'trace']).concat(isMirror(p) ? ['mirror'] : []);
  };
  const fits = (kind, p) => kind === 'guide' ? modesOf(p).includes('painted') : kind === 'mirror' ? isMirror(p) : kind === 'borders' ? p.kind === 'frame' : true;

  // ── Reading the screen ──────────────────────────────────────────────────────
  const read = () => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('.hidden') && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
    return {
      layout: st.layout, tool: st.tool, age: st.age, trim: st.trim, at, side, stage,
      list: list().map(p => Object.assign({}, p)), pages: pages.map(p => Object.assign({}, p)), aside: aside.map(p => Object.assign({}, p)), borders: borders.map(p => Object.assign({}, p)),
      body: bookBody(),
      leaves: [...document.querySelectorAll('#book .leaf')].map(l => ({ num: +l.querySelector('.num').textContent, pick: l.classList.contains('pick'), note: l.classList.contains('fixed'), src: (l.querySelector('img') || {}).src || null, text: l.textContent.trim() })),
      thumbs: [...document.querySelectorAll('#thumbs button')].map(b => ({ on: b.classList.contains('on'), drag: b.getAttribute('draggable') === 'true', label: b.getAttribute('aria-label') })),
      count: document.getElementById('countLine').textContent,
      prev: document.getElementById('prev').disabled, next: document.getElementById('next').disabled,
      actions: [...document.querySelectorAll('#actions button')].filter(vis).map(b => b.dataset.a),
      styleLabel: document.querySelector('#actions [data-a="style"]').textContent,
      hint: document.getElementById('hint').textContent, toast: vis(document.getElementById('toast')),
      sub: [...document.querySelectorAll('#sub option')].map(o => o.value), subValue: document.getElementById('sub').value,
      pics: document.querySelectorAll('#pics [data-p]').length,
    };
  });
  // What the open book should show, worked out from the engine's plan.
  function expectSpreads(s) {
    const n = s.list.length, one = s.tool === 'pens' || s.tool === 'watercolour', facing = s.layout === 'both' || s.layout === 'guide';
    if (!n) return [[{ num: 4, i: null }, { num: 5, i: null }]];
    const slots = plan(facing ? 2 * n : n, one, facing), out = [];
    if (facing) for (let i = 0; i < n; i++) out.push([{ num: pageOf(slots, 2 * i + 1), i, partner: true }, { num: pageOf(slots, 2 * i), i }]);
    else if (one) for (let i = 0; i < n; i++) out.push([{ num: pageOf(slots, i) - 1, i: null }, { num: pageOf(slots, i), i }]);
    else {
      out.push([{ num: 4, i: null }, { num: pageOf(slots, 0), i: 0 }]);
      for (let i = 1; i < n; i += 2) out.push([{ num: pageOf(slots, i), i }, i + 1 < n ? { num: pageOf(slots, i + 1), i: i + 1 } : { num: pageOf(slots, i) + 1, i: null }]);
    }
    return out;
  }
  const par = (u) => { const q = new URL(u).searchParams; return Object.fromEntries(q.entries()); };
  function srcMatches(p, u, mode) {
    if (!u) return false;
    const q = par(u);
    if (p.kind === 'mandala' || p.kind === 'geometric') return u.includes('/pattern?') && q.kind === p.kind && +q.seed === p.seed;
    if (q.kind !== p.kind) return false;
    if (p.kind === 'object' && (q.book !== p.book || q.item !== p.item)) return false;
    if (p.kind === 'frame' && q.item !== p.item) return false;
    if (p.kind === 'scene' && (q.theme !== p.theme || +q.seed !== p.seed)) return false;
    if (p.kind === 'words' && q.text !== p.text) return false;
    if (['letter', 'abc', 'hindi', 'count'].includes(p.kind) && +q.seed !== p.seed) return false;
    return (q.mode || 'outline') === (mode || 'outline');
  }
  const wantBody = (s) => {
    const page = (p, mode) => {
      if (p.kind === 'photo') return { kind: 'photo', photo: p.photo };
      if (p.kind === 'scene') return { kind: 'scene', theme: p.theme, seed: p.seed };
      if (p.kind === 'frame') return { kind: 'frame', item: p.item };
      const m = mode ? { mode } : {};
      if (p.kind === 'object') return Object.assign({ kind: 'object', book: p.book, item: p.item, seed: p.seed || 0 }, m);
      if (p.kind === 'words') return Object.assign({ kind: 'words', text: p.text }, m);
      if (PAINTABLE.includes(p.kind)) return Object.assign({ kind: p.kind, seed: p.seed }, m);
      return { kind: p.kind, seed: p.seed };
    };
    if (s.layout === 'guide') return s.list.flatMap(p => [page(p, 'outline'), page(p, 'painted')]);
    if (s.layout === 'both') return s.list.flatMap(p => [page(p, p.mode), { kind: 'frame', item: p.frame }]);
    return s.list.map(p => page(p, p.mode));
  };

  // Everything that must hold whatever was just done.
  async function check(label) {
    const s = await read();
    const before = failures;
    const S = expectSpreads(s), n = s.list.length, facing = s.layout === 'both' || s.layout === 'guide';
    ok(s.at >= 0 && s.at < S.length, `${label}: spread ${s.at} of ${S.length}`);
    const e = S[s.at] || S[0];
    eq(s.leaves.map(l => l.num), e.map(x => x.num), `${label}: page numbers`);
    ok(s.leaves[0].num % 2 === 0 && s.leaves[1].num % 2 === 1, `${label}: left pages even, right odd (${s.leaves[0].num}, ${s.leaves[1].num})`);
    eq(s.leaves.map(l => l.note), e.map(x => x.i === null), `${label}: which leaves are notes`);
    // a note on a leaf says what the engine prints on that page
    if (n) {
      const slots = plan(facing ? 2 * n : n, s.tool === 'pens' || s.tool === 'watercolour', facing);
      s.leaves.forEach(l => {
        if (!l.note) return;
        const slot = slots[l.num - 1];
        if (/Test your colours/.test(l.text)) eq(slot, 'test', `${label}: page ${l.num} shown as the colour test`);
        else if (/Thank you/.test(l.text)) eq(slot, 'thanks', `${label}: page ${l.num} shown as the thank-you page`);
        else eq(slot, 'blank', `${label}: page ${l.num} shown blank ("${l.text}")`);
      });
    }
    // the pictures on the leaves are the pages of the book
    e.forEach((x, k) => {
      if (x.i === null) return;
      const p = s.list[x.i];
      if (p.kind === 'photo') return;
      if (x.partner && s.layout === 'both') ok(srcMatches({ kind: 'frame', item: p.frame }, s.leaves[k].src, 'outline'), `${label}: left leaf is the border of picture ${x.i} (${s.leaves[k].src})`);
      else if (x.partner) ok(srcMatches(p, s.leaves[k].src, 'painted'), `${label}: left leaf is the coloured copy of picture ${x.i}`);
      else ok(srcMatches(p, s.leaves[k].src, s.layout === 'guide' ? 'outline' : p.mode), `${label}: leaf ${k} shows picture ${x.i} (${p.kind} ${p.item || p.seed} ${p.mode}) got ${s.leaves[k].src && s.leaves[k].src.split('?')[1]}`);
    });
    // chosen page
    const picks = s.leaves.filter(l => l.pick).length, chosen = e[s.side];
    ok(s.side === 0 || s.side === 1, `${label}: side ${s.side}`);
    if (n) { eq(picks, 1, `${label}: one chosen page`); ok(!s.leaves[s.side].note, `${label}: chosen page is not a note`); }
    else eq(picks, 0, `${label}: no chosen page when empty`);
    // thumbnails, arrows
    eq(s.thumbs.length, n ? S.length : 0, `${label}: thumbnails`);
    if (n) eq(s.thumbs.findIndex(t => t.on), s.at, `${label}: thumbnail on`);
    eq([s.prev, s.next], [s.at === 0, s.at === S.length - 1], `${label}: prev/next disabled`);
    // count line
    const what = s.layout === 'borders' ? 'border' : 'picture', printed = plan(facing ? 2 * n : n, s.tool === 'pens' || s.tool === 'watercolour', facing).length;
    if (n) ok(s.count.startsWith(`${n} ${what}${n > 1 ? 's' : ''} · ${printed} pages · `), `${label}: count line "${s.count}" (want ${n} ${what}s · ${printed} pages)`);
    else eq(s.count, '', `${label}: count line empty`);
    if (n) ok(printed >= 24 ? s.count.includes('enough for Amazon') : /add \d+ more/.test(s.count), `${label}: count line Amazon part "${s.count}"`);
    // buttons for the chosen page
    if (n && chosen.i !== null) {
      const p = s.list[chosen.i], frame = (chosen.partner && s.layout === 'both') || p.kind === 'frame';
      const want = [];
      if (!frame && !['photo', 'words'].includes(p.kind)) want.push('swap');
      if (frame) want.push('border');
      if (!frame && !chosen.partner && s.layout !== 'guide' && modesOf(p).length) want.push('style');
      want.push('remove');
      eq(s.actions.slice().sort(), want.sort(), `${label}: buttons`);
    } else eq(s.actions, [], `${label}: no buttons`);
    // the pages fit the kind of book, and none is lost
    s.list.forEach((p, i) => ok(fits(s.layout, p), `${label}: page ${i} (${p.kind} ${p.item || p.seed}) fits a ${s.layout} book`));
    if (s.layout !== 'borders' && / switched|switch to/.test(label)) s.aside.forEach((p, i) => ok(!fits(s.layout, p) || s.pages.length === (facing ? 30 : 60), `${label}: aside ${i} (${p.kind} ${p.item || p.seed}) really can't be used`));
    const uids = s.pages.concat(s.aside).map(p => p.uid);
    eq(new Set(uids).size, uids.length, `${label}: no page twice`);
    s.list.forEach((p, i) => ok((p.mode || 'outline') === 'outline' || modesOf(p).includes(p.mode), `${label}: page ${i} style ${p.mode} is one it has`));
    // what Make would send
    const b = s.body;
    eq(b.pages, wantBody(s), `${label}: Make pages`);
    ok(b.pages.length <= 60, `${label}: at most 60 pages sent (${b.pages.length})`);
    eq(b.facing, facing, `${label}: facing`);
    eq(b.one_sided, s.tool === 'pens' || s.tool === 'watercolour', `${label}: one_sided`);
    eq(b.lines, s.tool, `${label}: lines`); eq(b.trim, s.trim, `${label}: trim`);
    if (n) ok(b.cover_page < b.pages.length && b.cover_page % (facing ? 2 : 1) === 0, `${label}: cover page ${b.cover_page} is a picture`);
    if (failures > before) await shot('fail-' + label.replace(/[^a-z0-9]+/gi, '-').slice(0, 60));
    return s;
  }

  // ── Controls ────────────────────────────────────────────────────────────────
  const settings = async (name, value) => {
    if (!(await page.locator('#drawer.on').count())) await page.click('#btnSettings');
    await page.waitForTimeout(400);
    await page.locator(`#drawer input[name=${name}][value="${value}"]`).check();
    await page.click('#drawerDone');
  };
  const leaf = (k) => page.click(`#book .leaf:nth-child(${k + 1})`, { position: { x: 60, y: 60 } });
  const act = (a) => page.click(`#actions [data-a="${a}"]`);
  const addFrom = async (srcKey, k = 0) => {
    await page.selectOption('#sub', srcKey);
    const b = page.locator('#pics [data-p]').nth(k);
    const p = JSON.parse(await b.getAttribute('data-p'));
    await b.click();
    return p;
  };
  const chosenItem = (s) => { const e = expectSpreads(s)[s.at][s.side]; return e && e.i !== null ? s.list[e.i] : null; };

  // ── 1. The start questions, then the Pages screen ───────────────────────────
  console.log('Start screen');
  await page.click('#ask .choice[data-v="animals"]'); await page.click('#ask [data-q="1"]');
  await page.click('#ask .choice[data-v="1"]'); await page.click('#ask [data-q="1"]');
  await page.click('#ask .choice[data-v="pencils"]'); await page.click('#ask [data-q="1"]');
  await page.click('#ask .choice[data-v="pictures"]'); await page.click('#ask [data-q="1"]');
  await page.waitForSelector('#v2.on');
  let s = await check('after start');
  eq(s.list.length, 12, 'start fills 12 pages');
  await shot('start-pictures');

  // ── 2. Every kind, both sides of the paper ──────────────────────────────────
  async function exercise(kind, tool) {
    const L = `${kind}/${tool}`;
    console.log('Kind ' + L);
    await settings('tool', tool);
    await settings('layout', kind);
    s = await check(`${L} switched`);
    // every page takes the kind's style where it can
    s.list.forEach((p, i) => { const m = MODE_OF[kind]; eq(p.mode || 'outline', modesOf(p).includes(m) || m === 'outline' ? m : 'outline', `${L}: page ${i} style after switching`); });
    // the picture list offers only what the kind can use
    for (const v of s.sub) {
      await page.selectOption('#sub', v);
      const r2 = await read();
      if (['words', 'photos', 'free'].includes(v)) {
        ok(!(kind === 'mirror' || kind === 'borders' || (kind === 'guide' && v !== 'words')), `${L}: source ${v} offered although this kind can't use it`);
      } else ok(r2.pics > 0, `${L}: source ${v} is empty`);
    }
    // turning pages: buttons, keys, thumbnails
    const S = expectSpreads(s);
    for (let k = 0; k < Math.min(S.length - 1, 4); k++) { await page.click('#next'); await check(`${L} next ${k}`); }
    await page.click('#prev'); await check(`${L} prev`);
    await page.locator('body').click({ position: { x: 700, y: 5 } }).catch(() => {});
    await page.keyboard.press('ArrowRight'); s = await check(`${L} arrow right`);
    await page.keyboard.press('ArrowLeft'); s = await check(`${L} arrow left`);
    await page.click(`#thumbs button:last-child`); s = await check(`${L} last thumbnail`);
    ok(s.next, `${L}: next disabled at the end`);
    await page.click('#next', { force: true }).catch(() => {}); await check(`${L} next at end`);
    await page.click('#thumbs button:first-child'); s = await check(`${L} first thumbnail`);
    // choosing leaves
    for (const k of [0, 1]) { await leaf(k); s = await check(`${L} leaf ${k}`); }
    await page.click('#thumbs button:nth-child(2)'); await leaf(1); s = await check(`${L} spread 2 right`);

    // adding pictures after the chosen page
    const sources = kind === 'borders' ? ['borders'] : kind === 'mirror' ? ['c:bugs', 'c:shapes'] : kind === 'guide' ? ['c:fruits', 'c:english', 'c:hindi_vowels'] : ['c:fruits', 'scenes', 'mandalas', 'c:numbers', 'c:arabic'];
    for (const v of sources) {
      const was = await read(), c = chosenItem(was), pos = c ? was.list.indexOf(was.list.find(x => x.uid === c.uid)) + 1 : was.list.length;
      const p = await addFrom(v, 1);
      s = await check(`${L} add from ${v}`);
      if (was.list.length >= (kind === 'both' || kind === 'guide' ? 30 : 60)) { eq(s.list.length, was.list.length, `${L}: full book refuses ${v}`); ok(/up to/.test(s.hint), `${L}: full book says why`); continue; }
      eq(s.list.length, was.list.length + 1, `${L}: added from ${v}`);
      const got = s.list[pos];
      ok(got && got.kind === p.kind && (p.kind === 'scene' || got.item === p.item) && (got.seed === p.seed || p.kind === 'scene'), `${L}: ${v} picture went after the chosen page (at ${pos})`);
      ok(chosenItem(s) && chosenItem(s).uid === (got || {}).uid, `${L}: the new page is chosen`);
    }
    // a border clicked in "both" goes opposite the chosen picture
    if (kind === 'both') {
      const was = await read(), c = chosenItem(was);
      const p = await addFrom('borders', 2);
      s = await check(`${L} border here`);
      eq(s.list.length, was.list.length, `${L}: a border adds no page`);
      eq(s.list.find(x => x.uid === c.uid).frame, p.item, `${L}: border used opposite the chosen picture`);
    }
    // words
    if (!['borders', 'mirror'].includes(kind)) {
      await page.selectOption('#sub', 'words');
      await page.fill('#wordsIn', 'Eid Mubarak');
      await page.click('#wordsAdd');
      s = await check(`${L} words`);
      ok(s.list.some(p => p.kind === 'words' && p.text === 'Eid Mubarak'), `${L}: words page added`);
      await page.fill('#wordsIn', 'नमस्ते'); await page.click('#wordsAdd');
      s = await check(`${L} bad words`);
      ok(/English letters/.test(s.hint), `${L}: bad words refused with a message`);
    }

    // the chosen page's buttons
    await page.click('#thumbs button:nth-child(2)'); await leaf(1);
    s = await check(`${L} before buttons`);
    let c = chosenItem(s);
    if (s.actions.includes('swap')) {
      const was = JSON.stringify([c.item, c.seed, c.book]);
      await act('swap'); s = await check(`${L} another picture`);
      const c2 = s.list.find(x => x.uid === c.uid);
      ok(JSON.stringify([c2.item, c2.seed, c2.book]) !== was, `${L}: another picture changed it (${was})`);
    }
    if (s.actions.includes('style')) {
      const c0 = s.list.find(x => x.uid === c.uid), all = ['outline'].concat(modesOf(c0)), seen = [];
      for (let k = 0; k < all.length; k++) {
        await act('style'); s = await check(`${L} style ${k}`);
        seen.push(s.list.find(x => x.uid === c.uid).mode);
      }
      eq(seen.slice().sort(), all.slice().sort(), `${L}: page style goes through every style`);
    }
    if (kind === 'both' || kind === 'borders') {
      if (kind === 'both') await leaf(0);
      s = await check(`${L} before border`);
      const c0 = chosenItem(s), was = kind === 'both' ? c0.frame : c0.item;
      await act('border'); s = await check(`${L} change border`);
      const c1 = s.list.find(x => x.uid === c0.uid);
      ok((kind === 'both' ? c1.frame : c1.item) !== was, `${L}: border changed`);
    }
    // remove and undo
    s = await read(); c = chosenItem(s);
    const before = s.list.map(p => p.uid);
    await act('remove'); s = await check(`${L} remove`);
    eq(s.list.length, before.length - 1, `${L}: removed one`); ok(s.toast, `${L}: undo toast shown`);
    await page.click('#toast-undo', { timeout: 3000 }).catch(() => ok(false, `${L}: Undo can be clicked`)); s = await check(`${L} undo`);
    eq(s.list.map(p => p.uid), before, `${L}: undo puts it back in its place`);
    ok(!s.toast, `${L}: toast hidden after undo`);
    ok(chosenItem(s) && chosenItem(s).uid === c.uid, `${L}: the page put back is shown`);

    // drag a thumbnail to reorder (only where a spread is one picture)
    s = await read();
    if (s.thumbs[0].drag && s.thumbs.length > 3) {
      const order = s.list.map(p => p.uid);
      await page.locator('#thumbs button').nth(0).dragTo(page.locator('#thumbs button').nth(2));
      s = await check(`${L} drag`);
      const want = order.slice(1, 3).concat(order[0], order.slice(3));
      eq(s.list.map(p => p.uid), want, `${L}: drag moved the first spread to third`);
      eq(s.at, 2, `${L}: the moved spread is shown`);
    }
    // change settings partway: the same page stays chosen
    await page.click('#thumbs button:nth-child(3)'); await leaf(1);
    s = await read(); c = chosenItem(s);
    const other = tool === 'pens' ? 'pencils' : 'pens';
    await settings('tool', other); s = await check(`${L} tool → ${other}`);
    ok(chosenItem(s) && c && chosenItem(s).uid === c.uid, `${L}: same page chosen after changing the tool`);
    await settings('tool', tool); s = await check(`${L} tool back`);
    ok(chosenItem(s) && c && chosenItem(s).uid === c.uid, `${L}: same page chosen after changing the tool back`);
    await settings('age', '3'); s = await check(`${L} age`);
    eq(s.body.age, 'adult', `${L}: age sent`);
    await settings('age', '1');
    await settings('trim', 'a4'); s = await check(`${L} trim`);
    await settings('trim', '8.5x11');
    await shot(L.replace('/', '-'));
  }

  if (part('kinds')) for (const kind of KINDS) await exercise(kind, kind === 'dots' || kind === 'mirror' ? 'pencils' : 'pens');
  if (part('kinds')) for (const kind of ['both', 'pictures']) await exercise(kind, 'pencils');

  // ── 3. Switching kinds keeps every page ─────────────────────────────────────
  if (part('switch')) {
  console.log('Switching kinds');
  await settings('layout', 'pictures');
  s = await read();
  const all = s.pages.concat(s.aside).map(p => p.uid).sort();
  for (const kind of ['guide', 'mirror', 'borders', 'numbers', 'both', 'pictures']) {
    await settings('layout', kind);
    s = await check(`switch to ${kind}`);
    eq(s.pages.concat(s.aside).map(p => p.uid).sort(), all, `switch to ${kind}: no page lost`);
  }
  // the kind chosen again on the start screen, after adding pages in another kind
  console.log('Kind from the start screen');
  await settings('layout', 'pictures');
  await addFrom('c:fruits', 3);
  all.push((await read()).list.map(p => p.uid).find(u => !all.includes(u))); all.sort();
  await page.click('#stage [data-go="1"]');
  for (let k = 0; k < 3; k++) await page.click('#ask [data-q="1"]');
  await page.click('#ask .choice[data-v="both"]');
  await page.click('#ask [data-q="1"]');
  await page.waitForSelector('#v2.on');
  s = await check('both from the start screen');
  eq(s.pages.concat(s.aside).map(p => p.uid).sort(), all, 'start screen: no page lost');
  s.list.forEach((p, i) => ok(!!p.frame, `start screen: picture ${i} has a border`));
  // a guide book where nothing fits, then back
  console.log('Everything aside');
  await page.evaluate(() => { pages = [11, 22, 33].map(seed => mk({ kind: 'mandala', seed, frame: frameIds()[0] })); aside = []; render(); });
  await settings('layout', 'guide'); s = await check('guide with only mandalas');
  eq(s.aside.length, 3, 'mandalas kept aside in a guide book');
  await settings('layout', 'pictures'); s = await check('back to pictures');
  eq(s.list.map(p => p.seed), [11, 22, 33], 'the mandalas come back, not a new book');

  }
  // many pages, then a facing kind (30 pictures at most)
  if (part('limits')) {
  console.log('Too many for facing pages');
  await page.evaluate(() => { pages = []; aside = []; for (let k = 0; k < 46; k++) pages.push(mk({ kind: 'hindi', seed: k, mode: 'outline', frame: frameIds()[0] })); at = 0; render(); });
  s = await check('46 hindi pictures');
  await settings('layout', 'both'); s = await check('46 pictures in a both book');
  ok(s.list.length <= 30, `a both book keeps at most 30 pictures (has ${s.list.length})`);
  await settings('layout', 'pictures'); s = await check('46 back in pictures');
  eq(s.list.length, 46, 'all 46 back in a pictures book');
  await page.selectOption('#sub', 'c:fruits');
  await page.locator('#pics [data-p]').first().click();
  s = await check('47th');
  // the 60-page limit
  await page.evaluate(() => { for (let k = 0; k < 13; k++) pages.push(mk({ kind: 'count', seed: 1 + k % 10, mode: 'outline', frame: frameIds()[0] })); render(); });
  await page.locator('#pics [data-p]').first().click();
  s = await check('61st refused');
  ok(s.list.length === 60 && /up to 60/.test(s.hint), `at most 60 pages (${s.list.length}, "${s.hint}")`);

  }
  // ── 4. Two removes in a row: the second can still be undone ────────────────
  if (part('removes')) {
  console.log('Two removes');
  await page.evaluate(() => { pages = pages.slice(0, 14); render(); });
  await page.click('#thumbs button:nth-child(2)'); await leaf(0);
  await act('remove'); await page.waitForTimeout(4000);
  s = await read(); const gone = chosenItem(s);
  await act('remove'); await page.waitForTimeout(4000);
  s = await read();
  ok(s.toast, 'the toast for the second remove is still shown');
  await page.click('#toast-undo', { timeout: 3000 }).catch(() => ok(false, 'Undo can be clicked after two removes'));
  s = await check('undo second remove');
  ok(s.list.some(p => p.uid === gone.uid), 'the second removed page came back');

  }
  // ── 5. Free pictures: the search answers, or says why not ────────────────────
  if (part('free')) {
  console.log('Free pictures');
  await page.selectOption('#sub', 'free');
  await page.fill('#freeQ', 'owl'); await page.click('#freeGo');
  await page.waitForFunction(() => !freeQ.busy, null, { timeout: 30000 });
  s = await read();
  const nFree = await page.locator('#pics [data-free]').count();
  ok(nFree > 0 || /Nothing found|could not|wrong|Openverse|search/i.test(s.hint + await page.locator('#pics').textContent()), `free search shows results or a message (${nFree}, "${s.hint}")`);

  }
  // ── 6. Reload: the book comes back as it was ────────────────────────────────
  if (part('reload')) {
  console.log('Reload');
  await settings('layout', 'pictures');
  await addFrom('c:fruits', 1); await addFrom('c:english', 2); await addFrom('mandalas', 0);
  await settings('layout', 'guide');
  await page.click('#thumbs button:nth-child(2)'); await act('swap'); await act('remove');
  s = await read();
  const saved = { layout: s.layout, tool: s.tool, age: s.age, trim: s.trim, pages: s.pages, aside: s.aside, borders: s.borders };
  await open();
  s = await check('after reload');
  eq({ layout: s.layout, tool: s.tool, age: s.age, trim: s.trim, pages: s.pages, aside: s.aside, borders: s.borders }, saved, 'reload restores the book');
  ok(s.stage === 2, 'reload opens the Pages screen');
  await page.evaluate(() => localStorage.setItem('rw_colouring2', JSON.stringify({ v: 1, st: { layout: 'nope', tool: 'brush', age: 9, trim: 'x', filled: 'animals' }, pages: [{ kind: 'object', book: 'animals', item: 'owl' }, null, 5] })));
  await open();
  s = await check('after reload of a damaged save');

  }
  // ── 7. One real book per kind ───────────────────────────────────────────────
  if (!QUICK && part('make')) {
    for (const [kind, tool] of [['both', 'pens'], ['guide', 'pencils'], ['pictures', 'crayons'], ['numbers', 'pens'], ['dots', 'pencils'], ['trace', 'watercolour'], ['mirror', 'pencils'], ['borders', 'pens']]) {
      console.log(`Making a ${kind} book (${tool})`);
      await settings('tool', tool); await settings('layout', kind);
      s = await read();
      const sources = kind === 'mirror' ? ['c:bugs', 'c:shapes', 'c:home'] : kind === 'borders' ? ['borders'] : ['c:fruits', 'c:english'];
      for (let k = 0; (await read()).count.includes('add ') && k < 40; k++) await addFrom(sources[k % sources.length], k % 4);
      s = await check(`${kind} ready to make`);
      const want = plan(s.body.facing ? s.body.pages.length : s.body.pages.length, s.body.one_sided, s.body.facing).length;
      await page.click('#btnNext');
      await page.fill('#title', `Test ${kind}`); await page.fill('#author', 'Tester');
      await page.click('#make');
      await page.waitForFunction(() => !document.getElementById('done').classList.contains('hidden') || document.getElementById('make-msg').classList.contains('bad'), null, { timeout: 600000 });
      const msg = await page.locator('#make-msg').textContent();
      ok(!(await page.locator('#make-msg.bad').count()), `${kind} book made (${msg})`);
      const sum = await page.locator('#done-sum').textContent();
      ok(sum.startsWith(`${want} pages`), `${kind}: engine made ${sum} (screen said ${want})`);
      if (kind === 'both') await shot('made-both');
      await page.click('#stage [data-go="2"]');
    }
  }

  eq(errors, [], 'no errors in the console');
  await browser.close();
  console.log(`\n${checks} checks, ${failures} failed`);
  if (failures) { console.log([...new Set(fails.map(f => f.replace(/: got.*/, '')))].slice(0, 80).join('\n')); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
