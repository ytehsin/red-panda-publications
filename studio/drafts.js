/* Red Panda Studio — Save draft, and coming back to a saved book.
 *
 * Nothing is kept until the author says yes: this page asks once a file has been read, and Save
 * draft asks again. From then on it saves by itself a moment after every change, and the same
 * access code opens the book again on any device: the file, the pictures, and every choice made
 * on these screens. Until then, closing or refreshing the page brings up the browser's warning.
 *
 * The engine keeps the draft (POST /api/sessions/{id}/draft) and only stores what this file
 * hands it: capture() reads the screens, restore() puts them back. A paragraph's id and a
 * finding's id are the same each time the same file is read, so edits and decisions still fit.
 *
 * Uses the globals of app.html, and window.RWStudio from its engine-wiring block.
 */
(function () {
  var Studio = window.RWStudio;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); };

  var kept = false;       // the author said yes, and this page's book is the saved one
  var info = null;        // the last GET /api/draft: what is saved, and when the code ends
  var savedAt = null;
  var last = '';          // the snapshot that was last saved
  var seen = '';          // the snapshot at the last look, to wait for a pause in the changes
  var saving = null;      // a save on its way
  var holdUntil = 0;      // after a failed save, when to try again
  var troubled = false;   // the author has been told that saving fails
  var opening = false;    // a saved book is being put back: don't save half of it
  var offered = false;    // the author has been asked once, after an upload
  var inHand = '';        // the choices in the book the author last downloaded
  var going = false;      // this page is reloading itself on purpose

  var FIELDS = ['fieldPaper', 'fieldKdpPaper', 'fieldTitle', 'fieldAuthor', 'fieldSubtitle', 'fieldISBN', 'fieldPrice',
    'fieldEbookISBN', 'fieldChapterStart', 'fieldBlurb', 'fieldPublisher', 'fieldEdition', 'fieldPublicDomain',
    'fieldCity', 'fieldAddress', 'fieldPrinter', 'fieldEmail'].concat(
    ['dedication', 'epigraph', 'foreword', 'preface', 'acknowledgements', 'about'].map(function (k) { return 'matter-text-' + k; }));
  // The last is the receipt of the author's signed declaration: they don't sign again on each device.
  var LOCAL = ['rp_type', 'rp_subtype', 'rp_language', 'rp_title', 'rp_author', 'rp_author_agreement'];
  var who = RPAccess.label();  // the sign-in this page's book is saved under
  var KEEPALIVE_MAX = 60000;   // browsers refuse a bigger request from a page that is closing

  // ── what the author has chosen ────────────────────────────────────────
  function capture() {
    var fields = {}, edits = {};
    FIELDS.forEach(function (id) { if ($(id)) fields[id] = $(id).value; });
    Object.keys(pvEdits).forEach(function (i) { if (pvMeta[i] && pvMeta[i].id) edits[pvMeta[i].id] = pvEdits[i]; });
    return {
      v: 1,
      typeset: typeset,
      details: pubDetails,
      fields: fields,
      publisherSeen: !!$('fieldPublisher').dataset.filled,
      fiction: $('fieldFiction').checked,
      cover: {
        layout: coverState.layout, colour: coverState.colour, imgMode: coverState.imgMode,
        imgFile: coverState.imgFile, stockPhotoId: coverState.stockPhotoId,
        stockPhotoThumb: coverState.stockPhotoThumb, name: $('coverImgFilename').textContent,
        art: RWPaintings.get()
      },
      artAt: coverState.artAt || 0,    // changes once the engine really has the picture
      proof: { ran: qaState.ran, choices: qaChoices, spelling: qaSpelling, ignored: qaIgnored },
      edits: edits,
      titles: Studio.titles(),
      format: window.RWFormat ? RWFormat.get() : null,
      index: Studio.index(),
      pictures: RWPictures.get()
    };
  }
  function local() {
    var out = {};
    LOCAL.forEach(function (k) { try { var v = RPKeep.get(k); if (v) out[k] = v.slice(0, 2000); } catch (e) {} });
    return out;
  }
  function payload(more) {
    var s = Studio.session();
    var c = capture();
    return Object.assign({
      choices: c, local: local(), step: currentStep,
      title: String(pubDetails.title || (s && s.title) || '').slice(0, 200)
    }, more || {});
  }
  function snapshot() { return JSON.stringify(payload()); }

  // ── putting it back ───────────────────────────────────────────────────
  function pick(sel, value) {   // the card whose click would choose this value
    each(sel, function (el) { el.classList.toggle('selected', (el.getAttribute('onclick') || '').indexOf("'" + value + "')") >= 0); });
  }
  function toggle(sw, on) {
    sw.classList.toggle('on', on);
    sw.querySelector('.toggle-knob').style.left = on ? '23px' : '3px';
  }
  function restoreScreens(c) {
    // Drafts from before "Even lines" keep the pages they had.
    Object.assign(typeset, { lines: 'classic' }, c.typeset);
    pick('#linesCards .sel-card', typeset.lines);
    pick('#pageSizeCards .sel-card', typeset.pageSize);
    pick('#densityCards .sel-card', typeset.density);
    pick('#digitsCards .sel-card', typeset.digits || 'latin');
    pick('#fontList .font-row', typeset.font);
    $('sherVal').textContent = typeset.sher;

    pubDetails = Object.assign({ title: '', author: '', isbn: '', price: '' }, c.details);
    pubDetails.matter = Object.assign({}, (c.details || {}).matter);
    FIELDS.forEach(function (id) { if ($(id) && c.fields && c.fields[id] !== undefined) $(id).value = c.fields[id]; });
    if (c.publisherSeen) $('fieldPublisher').dataset.filled = '1';
    $('fieldFiction').checked = !!c.fiction;
    fillFromFile(Studio.session(), ['title', 'author']);   // drafts from before the boxes were filled
    validateISBN();
    each('.toggle-switch[onclick^="toggleMatter"]', function (sw) {
      var args = sw.getAttribute('onclick').match(/toggleMatter\(this,'([^']+)'(?:,'([^']+)')?/);
      var on = pubDetails.matter[args[1]];
      if (on === undefined) return;    // never touched: as the page starts
      toggle(sw, !!on);
      if (args[2] && $(args[2])) $(args[2]).classList.toggle('visible', !!on);
    });
    Studio.setIndex(c.index);
    Studio.setTitles(c.titles);

    each('#coverLayoutGrid .cover-layout-card', function (el) { el.classList.toggle('selected', el.dataset.layout === c.cover.layout); });
    each('#coverColourRow .cover-colour-swatch', function (el) { el.classList.toggle('selected', el.dataset.colour === c.cover.colour); });
    coverState.layout = c.cover.layout;
    coverState.colour = c.cover.colour;
  }
  async function restoreCover(c, hasArt) {
    var pic = null;
    if (hasArt) {
      var r = await Studio.call('/api/sessions/' + Studio.session().id + '/art').catch(function () { return null; });
      pic = r && r.ok ? await r.blob() : null;
    }
    RWPaintings.restore(c.cover.art);
    if (!hasArt) { RWPaintings.removed(); selectCoverImg('none'); return; }
    // The engine has the picture even if this page could not fetch a copy to show.
    selectCoverImg(coverState.painting ? 'painting' : c.cover.stockPhotoId ? 'generate' : 'upload');
    coverState.imgFile = c.cover.imgFile;
    coverState.stockPhotoId = c.cover.stockPhotoId;
    coverState.stockPhotoThumb = c.cover.stockPhotoThumb;
    coverState.artAt = c.artAt;
    var shown = c.cover.stockPhotoThumb;
    if (pic && !shown) {
      coverState.imgBlob = pic;
      shown = coverState.imgDataUrl = await new Promise(function (done) {
        var f = new FileReader();
        f.onload = function () { done(f.result); };
        f.onerror = function () { done(''); };
        f.readAsDataURL(pic);
      });
    }
    $('coverImgPreviewWrap').style.display = 'block';
    $('coverImgFilename').textContent = c.cover.name || c.cover.imgFile || 'Your picture';
    var t = $('coverImgThumb');
    t.textContent = '';
    t.style.backgroundImage = shown ? 'url("' + shown + '")' : '';
    t.style.backgroundSize = 'cover';
    t.style.backgroundPosition = 'center';
  }
  var checkAgain = false;   // some choices in the Proof step no longer fit
  async function restoreText(c) {
    var edits = c.edits || {}, any = Object.keys(edits).length;
    if (!any && !c.proof.ran) return;
    var ok = await pvLoadText() || await pvLoadText();
    // Without the text the edits have nowhere to go, and the next save would drop them.
    if (!ok && any) throw new Error('the text did not load');
    pvMeta.forEach(function (m, i) { if (m.id && edits[m.id] !== undefined) pvEdits[i] = edits[m.id]; });
    qaIgnored = Array.isArray(c.proof.ignored) ? c.proof.ignored.slice() : [];
    if (!c.proof.ran) return;
    if (c.proof.spelling === 'uk' || c.proof.spelling === 'us') {
      if (await qaFetchSpelling(c.proof.spelling) || await qaFetchSpelling(c.proof.spelling)) qaSpelling = c.proof.spelling;
      else if (any || Object.keys(c.proof.choices || {}).length) throw new Error('the spelling report did not load');
    }
    renderQAResults();      // starts with no decisions, so they go in after it
    // Only choices whose finding still exists. Better checks can leave an older draft with choices
    // that no longer point at anything; the author hears about it instead of losing them silently.
    checkAgain = qaPutBack(c.proof.choices || {}) > 0;
  }

  async function openSaved() {
    opening = true;
    cover('Opening your book…', 'Getting your file and your choices back. If the Studio was asleep this can take a minute.');
    try {
      var r = await Studio.call('/api/draft/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (r.status === 401 || r.status === 403) { location.replace('index.html'); return; }
      if (r.status === 404) {
        history.replaceState(history.state, '', location.pathname);
        opening = false; uncover();
        showToast('No saved book', 'There is no saved book for ' + who + '. You can upload one here.');
        return;
      }
      if (!r.ok) {
        var why = (await r.json().catch(function () { return {}; })).detail;
        throw new Error(typeof why === 'string' ? why : '');
      }
      var d = await r.json(), c = d.draft.choices || {};
      Studio.adopt(d, d.draft.file_name);
      if (window.RWFormat && c.format) RWFormat.set(c.format);
      if (c.v) {
        restoreScreens(c);
        RWPictures.restore(c.pictures);
        await restoreText(c);
        await restoreCover(c, d.draft.art);
      }
      kept = true; savedAt = d.draft.saved_at;
      showStep(Math.min(7, Math.max(1, d.draft.step || 1)));
      last = seen = snapshot();
      opening = false;
      uncover(); paint(); about();
      setTimeout(function () {
        if (checkAgain) showToast('Welcome back', 'Our checks have improved since you saved, so please look at the Proof step again. The rest is as you left it.');
        else showToast('Welcome back', 'Your book is as you left it, and is saved as you work.');
      }, 600);
    } catch (e) {
      // Nothing is lost: the saved copy is untouched, and this page saves nothing.
      cover('Your book did not open', ((e && e.message !== 'the text did not load' && !(e instanceof TypeError) && e.message)
        || 'The Studio did not answer.') + ' Your saved copy is safe.', [
        ['Try again', function () { location.reload(); }, true],
        ['Back to the start', function () { location.href = 'index.html'; }]]);
    }
  }

  // ── saving ────────────────────────────────────────────────────────────
  function send(more) {
    var s = Studio.session();
    var body = JSON.stringify(payload(more));
    return Studio.call('/api/sessions/' + s.id + '/draft', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body
    });
  }
  // Resolves true once the engine has this page's book.
  function save(take) {
    if (saving) return saving.then(function () { return save(take); });
    saving = doSave(take).then(function (ok) { saving = null; paint(); return ok; },
      function (e) { saving = null; paint(); console.error(e); return false; });
    paint();
    return saving;
  }
  async function doSave(take) {
    if (!Studio.session()) return false;
    var now = snapshot(), r = null;
    for (var i = 0; i < 2; i++) {
      r = await send(take ? { take: true } : {}).catch(function () { return null; });
      if (!r || r.status !== 404) break;
      if (!(await Studio.revive())) { if (!kept && !take) return false; r = null; break; }   // the engine restarted: put the book back
      if (!Studio.session()) return false;
    }
    if (r && r.ok) {
      savedAt = (await r.json()).saved_at;
      last = now; kept = true; holdUntil = 0;
      if (troubled) { troubled = false; showToast('Saved', 'Your latest changes are saved again.'); }
      if (location.hash !== '#draft') history.replaceState(history.state, '', '#draft');   // a refresh opens it again
      return true;
    }
    if (r && r.status === 409) { elsewhere(); return false; }
    if (r && r.status === 410) { forget(); showToast('Your saved copy was deleted', 'This page is no longer saving. Press Save draft to keep it again.'); return false; }
    if (r && (r.status === 401 || r.status === 403)) { forget(); showToast('Not saved', await reason(r, 'Your access code has ended.')); return false; }
    holdUntil = Date.now() + 20000;
    var text = r ? await reason(r, 'The Studio could not save just now.') : 'The Studio did not answer.';
    if (!troubled || take) showToast('Not saved yet', text + (kept ? ' Trying again by itself; keep this page open.' : ' Try again in a minute.'));
    troubled = kept;
    return false;
  }
  function reason(r, fallback) {
    return r.json().then(function (d) { return typeof d.detail === 'string' ? d.detail : fallback; }, function () { return fallback; });
  }
  function forget() {
    kept = false; savedAt = null; troubled = false;
    if (location.hash === '#draft') history.replaceState(history.state, '', location.pathname);
    paint();
  }

  // One look every so often is enough to catch every kind of change, wherever it was made.
  setInterval(function () {
    if (!kept || opening || saving || !Studio.session()) return;
    var now = snapshot();
    if (now === last) { seen = now; return; }
    if (now !== seen) { seen = now; paint(); return; }    // still changing
    if (Date.now() >= holdUntil) save();
  }, 1200);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && kept && !opening && !saving && Studio.session() && snapshot() !== last) save();
  });

  // The page is closing: save in the same request that gives the engine its place back.
  // False means there is nothing to save and the session can simply be ended.
  function leave(session, api, pass) {
    if (!kept || opening) return false;
    var body = JSON.stringify(payload({ end: true }));
    if (snapshot() === last || new Blob([body]).size > KEEPALIVE_MAX) return false;
    try {
      fetch(api + '/api/sessions/' + session.id + '/draft', {
        method: 'POST', keepalive: true, body: body,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pass }
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  }
  // Would closing the page now lose work? Not if it is saved, or already downloaded as it stands.
  function work() { return JSON.stringify(capture()); }
  function unsaved() {
    if (going || opening || !Studio.session()) return false;
    if (!kept) return work() !== inHand;
    return snapshot() !== last && (troubled || new Blob([JSON.stringify(payload({ end: true }))]).size > KEEPALIVE_MAX);
  }
  window.addEventListener('beforeunload', function (e) {
    if (unsaved()) { e.preventDefault(); e.returnValue = ''; }
  });
  // Back button to a page the browser kept in memory: its session was ended on the way out.
  window.addEventListener('pageshow', function (e) { if (e.persisted && kept) location.reload(); });

  // ── a new file on this page ───────────────────────────────────────────
  // Called once a newly chosen file has been read. If one is saved, it is still the old one.
  function newFile(name) {
    if (!kept) { offer(); return; }
    kept = false; paint();
    ask({
      title: 'Save this file in place of the old one?',
      text: 'Your saved book was made from the earlier file. Saving “' + name + '” replaces it.',
      actions: [['Yes, replace it', function () { save(true); }, true], ['Not now', null]]
    });
  }

  // Ask once, as soon as there is a book to lose. Save draft stays there for a later yes.
  async function offer() {
    if (offered) return;
    var s = Studio.session(), d = await about();
    if (!d || !d.available || offered || kept || saving || box.open || !s || Studio.session() !== s) return;
    offered = true;
    consent(d, true);
  }

  // ── what the author sees ──────────────────────────────────────────────
  function day(unix) { return new Date(unix * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function clock(iso) {
    var d = new Date(iso);
    var t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? 'at ' + t
      : 'on ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }) + ' at ' + t;
  }
  function until() { return info && info.code && info.code.ends ? 'until ' + day(info.code.ends) : ''; }

  function paint() {
    var b = $('btnSaveDraft');
    b.textContent = saving ? 'Saving…' : !kept ? 'Save draft' : troubled ? 'Not saved yet' : 'Saved';
    b.title = kept && savedAt ? 'Saved ' + clock(savedAt) : 'Keep this book so you can come back to it';
  }
  function about() {
    return Studio.call('/api/draft').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { info = d || info; return d; }, function () { return null; });
  }

  async function press() {
    if (opening) return;
    if (!Studio.session()) {
      showToast('Nothing to save yet', uploadState === 'reading' ? 'Your file is still being read. Try again in a moment.' : 'Upload your manuscript first.');
      return;
    }
    if (kept) { await save(); if (kept && !troubled) savedCard(); return; }
    var b = $('btnSaveDraft');
    b.disabled = true;
    var d = await about();
    b.disabled = false;
    if (!d) { showToast('Not saved', 'The Studio did not answer. Try again in a minute.'); return; }
    if (!d.available) { showToast('Saving is not available just now', 'Please finish and download your book before you leave this page.'); return; }
    offered = true;
    consent(d, false);
  }
  // `first`: the page is asking, not the author, so an older saved book is not one tap from being replaced.
  function consent(d, first) {
    var yes = [d.draft ? 'Yes, replace it' : 'Yes, keep my book', async function () {
      if (await save(true)) showToast('Your book is saved', 'It is saved as you work from now on.');
    }, !(first && d.draft)];
    ask({
      title: 'Keep my book on Red Panda’s server so I can come back?',
      text: 'Your file, pictures and choices are kept, and saved as you work. '
        + (RPAccess.owner() ? 'They are kept under your owner login: only that opens them, on any device. An access code does not. '
          : 'On any device, enter ' + who + ' to open them' + (until() ? ', ' + until() : '') + '. ')
        + 'You can delete them at any time.'
        + (first ? ' If you choose Not now, this book is lost when you close or refresh this page. You can still press Save draft later.' : ''),
      warn: d.draft ? 'This replaces the book you saved before: “' + (d.draft.title || d.draft.file_name) + '”, saved ' + clock(d.draft.saved_at) + '.' : '',
      actions: first && d.draft ? [['Not now', null, true], yes] : [yes, ['Not now', null]]
    });
  }
  function savedCard() {
    ask({
      title: 'Your book is saved',
      text: 'Saved ' + clock(savedAt) + ', and again after every change. To come back on any device, '
        + (RPAccess.owner() ? 'log in to your admin panel and press Open the Studio. An access code does not open this book.'
          : 'open the Studio and enter ' + who + (until() ? ' (it works ' + until() + ')' : '') + '.'),
      actions: [['Carry on', null, true], ['Delete my draft', confirmDelete]]
    });
  }
  function confirmDelete() {
    ask({
      title: 'Delete your saved book?',
      text: 'The copy on Red Panda’s server is deleted for good. The book stays open on this page until you leave it.',
      actions: [['Delete it', async function () {
        kept = false;    // first, so nothing saves it again meanwhile
        if (saving) await saving;
        kept = false;
        var r = await Studio.call('/api/draft', { method: 'DELETE' }).catch(function () { return null; });
        if (r && r.ok) { forget(); showToast('Draft deleted', 'The saved copy is gone from our server.'); return; }
        kept = true; paint();
        showToast('Not deleted', 'The Studio did not answer. Try again in a minute.');
      }], ['Keep it', null, true]]
    });
  }
  function elsewhere() {
    kept = false; paint();
    ask({
      title: 'This book is open somewhere else',
      text: 'It was opened on another page or device after this one, so this page has stopped saving.',
      actions: [
        ['Open the newest copy here', function () { going = true; location.hash = 'draft'; location.reload(); }, true],
        ['Save this page’s copy instead', function () { save(true); }]]
    });
  }

  // ── one small dialog, and the "opening" cover ─────────────────────────
  var box = document.createElement('dialog');
  box.className = 'rd-box';
  box.setAttribute('aria-labelledby', 'rdTitle');
  document.body.appendChild(box);
  function fill(o) {
    box.innerHTML = '<h2 id="rdTitle"></h2><p class="rd-text"></p><p class="rd-warn"></p><div class="rd-acts"></div>';
    box.querySelector('h2').textContent = o.title;
    box.querySelector('.rd-text').textContent = o.text;
    var w = box.querySelector('.rd-warn');
    if (o.warn) w.textContent = o.warn; else w.remove();
    (o.actions || []).forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = a[0];
      b.className = a[2] ? 'btn-primary' : 'btn-ghost';
      b.addEventListener('click', function () { box.close(); if (a[1]) a[1](); });
      box.querySelector('.rd-acts').appendChild(b);
    });
    if (!box.open) box.showModal();
  }
  function ask(o) { box.dataset.stay = ''; fill(o); }
  function cover(title, text, actions) { box.dataset.stay = '1'; fill({ title: title, text: text, actions: actions }); }
  function uncover() { box.dataset.stay = ''; box.close(); }
  box.addEventListener('cancel', function (e) { if (box.dataset.stay) e.preventDefault(); });

  $('btnSaveDraft').addEventListener('click', press);
  $('whoAmI').textContent = who.replace(/^(the|your) /, '').replace(/^./, function (c) { return c.toUpperCase(); });

  window.RWDrafts = {
    kept: function () { return kept; },
    elsewhere: elsewhere,
    leave: leave,
    newFile: newFile,
    work: work,
    downloaded: function (of) { inHand = of; },   // the finished book is on the author's computer
    ask: ask
  };
  if (location.hash === '#draft') openSaved();
})();
