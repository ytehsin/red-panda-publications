/* Red Panda Studio — pictures inside the book (step 2, Typeset).
 *
 * The engine reads the pictures out of a Word file and says where each one stood; the author
 * can add more, move them, size them and write captions. This file keeps that list, and hands
 * it to Make and Review (body) and to Save draft (get). The picture files stay on the engine.
 *
 * Where a picture goes: `after` is the paragraph it follows, or a chapter it opens. Several
 * after the same paragraph print in the order of the list.
 *
 * Uses the globals of app.html, and window.RWStudio from its engine-wiring block.
 */
(function () {
  'use strict';
  var Studio = window.RWStudio;
  var $ = function (id) { return document.getElementById(id); };
  var pics = [];        // {id, after, frame, width, caption, w, h, credit, own, stock}
  var files = {};       // id -> the author's own file, to send again if the engine restarts
  var places = null;    // the start of every paragraph, once fetched
  var asked = null;     // the book the places were asked for
  var max = 40;
  var busy = false;

  // The text's width and height on each page size, in mm (redword render/figures.py).
  var TEXT = { '5x8': [92, 159.2], '5.5x8.5': [104.7, 171.9], '6x9': [117.4, 184.6] };
  var FRAMES = [['inline', 'In the text'], ['top', 'At the top of a page'], ['full', 'On a page of its own'], ['full_rotated', 'On its own page, turned sideways']];
  var sizable = function (p) { return p.frame === 'inline' || p.frame === 'top'; };
  var sid = function () { var s = Studio.session(); return s && s.id; };
  var find = function (id) { return pics.find(function (p) { return p.id === id; }); };
  var src = function (id) { return RWSession.api() + '/api/sessions/' + sid() + '/pictures/' + id; };
  var json = function (body) { return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }; };

  // ── how wide it prints ────────────────────────────────────────────────
  function printed(p) {
    var box = TEXT[typeset.pageSize] || TEXT['5.5x8.5'], w = p.w, h = p.h;
    if (p.frame === 'full_rotated') { w = p.h; h = p.w; }
    var cap = p.caption ? 9 : 0;
    var room = sizable(p) ? [box[0] * p.width / 100, box[1] * .85 - cap] : [box[0], box[1] - cap];
    var fits = Math.min(room[0], room[1] * w / h), sharp = w / 302 * 25.4;
    return { mm: Math.round(Math.min(fits, sharp)), small: sharp < fits - 1 };
  }
  function sizeText(p) {
    var x = printed(p);
    return 'Prints about ' + x.mm + ' mm wide.' + (x.small
      ? ' That is as large as this picture prints sharply (' + p.w + ' × ' + p.h + ' pixels). Use a larger copy to go wider.' : '');
  }

  // ── where it stands ───────────────────────────────────────────────────
  async function loadPlaces() {
    var id = sid();
    if (!id) return false;
    if (places && asked === id) return true;
    var r = await Studio.call('/api/sessions/' + id + '/places').catch(function () { return null; });
    if (!r || !r.ok || sid() !== id) return false;
    places = (await r.json()).sections; asked = id;
    return true;
  }
  function spot(after) {   // [chapter number, paragraph number], -1 for the chapter's start
    for (var i = 0; i < (places || []).length; i++) {
      if (places[i].id === after) return [i, -1];
      var k = places[i].blocks.findIndex(function (b) { return b.id === after; });
      if (k >= 0) return [i, k];
    }
    return null;
  }
  function edited(b) {     // the paragraph as the author has changed it in the full book
    var i = pvMeta.findIndex(function (m) { return m.id === b.id; });
    var t = i >= 0 && pvEdits[i] !== undefined ? pvEdits[i].replace(/\s+/g, ' ') : b.text;
    return t.length > 180 ? t.slice(0, 180) + '…' : t;
  }
  function chapter(i) { return places[i].title || (places.length === 1 ? 'Your book' : i === 0 ? 'Opening pages' : 'Part ' + (i + 1)); }
  function whereText(p) {
    if (!places) return '';
    var s = spot(p.after);
    if (!s) return '';
    if (s[1] < 0) return 'At the start of “' + chapter(s[0]) + '”';
    var t = edited(places[s[0]].blocks[s[1]]);
    return chapter(s[0]) + ', after “' + (t.length > 64 ? t.slice(0, 64).replace(/\s+\S*$/, '') + '…' : t) + '”';
  }
  function inBookOrder() {
    if (!places) return;
    var key = new Map(pics.map(function (p, i) { return [p, (spot(p.after) || [1e6, 0]).concat(i)]; }));
    pics.sort(function (a, b) {
      a = key.get(a); b = key.get(b);
      return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    });
  }

  // ── the list ──────────────────────────────────────────────────────────
  function render() {
    if (window.RWPages) RWPages.ask();
    var s = Studio.session();
    $('picCount').textContent = pics.length ? pics.length + (pics.length === 1 ? ' picture' : ' pictures') + '. Black and white in the printed book, colour in the ebook.'
      : s ? 'No pictures yet. They print in black and white, and stay in colour in the ebook.' : 'Upload your manuscript first. Pictures in a Word file come in with it.';
    $('picNote').textContent = (s && s.pictures_note) || '';
    $('picNote').hidden = !(s && s.pictures_note);
    $('picAdd').disabled = $('picFind').disabled = !s || busy;
    $('picAdd').textContent = busy ? 'Adding…' : 'Add a picture';
    $('picList').innerHTML = pics.map(function (p, i) {
      var n = i + 1;
      return '<li class="pic" data-id="' + p.id + '">'
        + '<img src="' + esc(src(p.id)) + '" alt="' + esc(p.caption || 'Picture ' + n) + '" loading="lazy">'
        + '<div class="pic-main"><p class="pic-where">' + esc(whereText(p)) + '</p>'
        + '<label class="vh" for="cap-' + p.id + '">Caption for picture ' + n + '</label>'
        + '<input class="field-input" id="cap-' + p.id + '" data-f="caption" maxlength="300" placeholder="Caption (optional)" value="' + esc(p.caption) + '">'
        + '<div class="pic-look"><label class="vh" for="fr-' + p.id + '">Where picture ' + n + ' sits on the page</label>'
        + '<select class="field-input" id="fr-' + p.id + '" data-f="frame">' + FRAMES.map(function (f) {
          return '<option value="' + f[0] + '"' + (f[0] === p.frame ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select>'
        + '<label class="pic-size"' + (sizable(p) ? '' : ' hidden') + '><span>Size</span><input type="range" min="20" max="100" step="5" value="' + p.width + '" data-f="width" aria-label="Size of picture ' + n + '"></label></div>'
        + '<p class="pic-mm" role="status">' + esc(sizeText(p)) + '</p>'
        + (p.credit ? '<p class="pic-mm">' + esc(p.credit) + '</p>' : '')
        + '<div class="pic-acts"><button type="button" class="lnk-inline" data-do="move">Move</button>'
        + '<button type="button" class="lnk-inline" data-do="remove">Remove</button></div></div></li>';
    }).join('');
  }
  async function show() {   // the Typeset step is open, or its book has changed
    render();
    if (!pics.length) return;
    if (await loadPlaces()) { inBookOrder(); render(); }
  }
  $('picList').addEventListener('input', function (e) {
    var li = e.target.closest('.pic'), f = e.target.dataset.f, p = li && find(li.dataset.id);
    if (!p || !f) return;
    p[f] = f === 'width' ? +e.target.value : e.target.value;
    if (f === 'frame') li.querySelector('.pic-size').hidden = !sizable(p);
    li.querySelector('.pic-mm').textContent = sizeText(p);
  });
  $('picList').addEventListener('click', function (e) {
    var act = e.target.dataset.do, li = e.target.closest('.pic'), p = li && find(li.dataset.id);
    if (!p || !act) return;
    if (act === 'move') { choosePlace(p, false); return; }
    var i = pics.indexOf(p);
    pics.splice(i, 1);
    delete files[p.id];
    Studio.call('/api/sessions/' + sid() + '/pictures/' + p.id, { method: 'DELETE' }).catch(function () {});
    render();
    var next = $('picList').querySelectorAll('[data-do="remove"]')[Math.min(i, pics.length - 1)];
    (next || $('picAdd')).focus();
    showToast('Picture removed', 'It will not be in your book.');
  });

  // ── adding ────────────────────────────────────────────────────────────
  async function send(make) {   // once more if the engine had restarted and the book is put back
    var r = await make();
    if (r.status === 404 && await Studio.revive()) r = await make();
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'The Studio could not use that picture.');
    return d;
  }
  function upload(file) {
    return send(function () {
      var fd = new FormData();
      fd.append('file', file);
      return Studio.call('/api/sessions/' + sid() + '/pictures', { method: 'POST', body: fd });
    });
  }
  function pickStock(id) {
    return send(function () { return Studio.call('/api/sessions/' + sid() + '/pictures/stock', json({ id: id })); });
  }
  async function add(get, more, file) {
    if (busy) return;
    if (pics.length >= max) { showToast('That is ' + max + ' pictures', 'A book can hold up to ' + max + '. Remove one to add another.'); return; }
    busy = true; render();
    var book = Studio.session();
    try {
      var d = await get();
      if (file) files[d.id] = file;
      var p = Object.assign({ id: d.id, after: '', frame: 'inline', width: 100, caption: '', w: d.w, h: d.h, credit: d.credit || '', own: true }, more);
      if (!(await loadPlaces())) throw new Error('Your book’s text did not load. Please try again.');
      busy = false; render();
      choosePlace(p, true);
    } catch (e) {
      busy = false; render();
      if (Studio.session() && book) showToast('Could not add that picture', e instanceof TypeError ? 'The Studio did not answer. Try again in a minute.' : e.message);
    }
  }
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png';
  input.hidden = true;
  input.id = 'picFile';
  document.body.appendChild(input);
  input.addEventListener('change', function () {
    var f = input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { showToast('That picture is too big', 'Use one under 15 MB.'); return; }
    add(function () { return upload(f); }, {}, f);
  });
  $('picAdd').addEventListener('click', function () { input.click(); });

  $('picFind').addEventListener('click', function () {
    var open = $('picSearch').hidden;
    $('picSearch').hidden = !open;
    this.setAttribute('aria-expanded', String(open));
    if (open) $('picQ').focus();
  });
  async function search() {
    var q = $('picQ').value.trim(), grid = $('picGrid');
    if (!q) { $('picQ').focus(); return; }
    grid.innerHTML = '<span>Searching…</span>';
    try {
      var d = await send(function () { return Studio.call('/api/sessions/' + sid() + '/stock?q=' + encodeURIComponent(q)); });
      grid.innerHTML = d.photos.length ? d.photos.map(function (p) {
        return '<button type="button" class="pic-photo" data-id="' + esc(p.id) + '" title="' + esc((p.alt || 'Photo') + ', by ' + p.author) + '"><img src="' + esc(p.thumb) + '" alt="' + esc(p.alt || 'Photo by ' + p.author) + '" loading="lazy"></button>';
      }).join('') : '<span>No photos found. Try different words.</span>';
      $('picAttrib').hidden = !d.photos.length;
    } catch (e) {
      grid.innerHTML = '<span></span>';
      grid.firstChild.textContent = e instanceof TypeError ? 'Photo search did not answer. Try again in a minute.' : e.message;
    }
  }
  $('picGo').addEventListener('click', search);
  $('picQ').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } });
  $('picGrid').addEventListener('click', function (e) {
    var b = e.target.closest('.pic-photo');
    if (b) add(function () { return pickStock(b.dataset.id); }, { stock: b.dataset.id });
  });

  // ── choosing the place: one chapter of the book, with a gap to press after every paragraph ──
  var box = document.createElement('dialog');
  box.className = 'rd-box pp';
  box.setAttribute('aria-labelledby', 'ppTitle');
  box.innerHTML = '<div class="pp-top"><h2 id="ppTitle">Where should it go?</h2>'
    + '<label class="vh" for="ppChapter">Chapter</label><select class="field-input" id="ppChapter"></select></div>'
    + '<div class="pp-text" id="ppText" tabindex="-1"></div><div class="rd-acts"><button type="button" class="btn-ghost" id="ppCancel"></button></div>';
  document.body.appendChild(box);
  var moving = null, isNew = false;

  async function choosePlace(p, fresh) {
    if (!(await loadPlaces())) { showToast('Your book did not load', 'The Studio did not answer. Try again in a minute.'); return; }
    moving = p; isNew = fresh;
    $('ppCancel').textContent = fresh ? 'Don’t add it' : 'Leave it where it is';
    $('ppChapter').innerHTML = places.map(function (x, i) { return '<option value="' + i + '">' + esc(chapter(i)) + '</option>'; }).join('');
    var s = spot(p.after);
    $('ppChapter').value = s ? s[0] : Math.max(0, places.findIndex(function (x) { return x.title; }));
    box.showModal();
    drawChapter();
    var now = box.querySelector('.pp-now');
    if (now) now.scrollIntoView({ block: 'center' });
  }
  function drawChapter() {
    var x = places[+$('ppChapter').value], html = '';
    var gap = function (after, n) { return '<button type="button" class="pp-gap" data-after="' + esc(after) + '" data-n="' + n + '">Put it here</button>'; };
    var here = function (after) {
      var out = moving.after === after ? '' : gap(after, 0), n = 0;
      pics.filter(function (p) { return p.after === after; }).forEach(function (p) {
        if (p === moving) { out += '<div class="pp-now"><img src="' + esc(src(p.id)) + '" alt=""><b>It is here now</b></div>'; return; }
        if (!n && moving.after === after) out = gap(after, 0) + out;
        n++;
        out += '<div class="pp-pic"><img src="' + esc(src(p.id)) + '" alt=""><span>' + esc(p.caption || 'Another picture') + '</span></div>' + gap(after, n);
      });
      return out;
    };
    html += (x.title ? '<h3>' + esc(x.title) + '</h3>' : '') + here(x.id);
    x.blocks.forEach(function (b) {
      var t = edited(b);
      html += '<p dir="auto" class="' + b.kind + '">' + esc(t) + '</p>' + here(b.id);
    });
    $('ppText').innerHTML = html;
    $('ppText').scrollTop = 0;
  }
  $('ppChapter').addEventListener('change', drawChapter);
  $('ppText').addEventListener('click', function (e) {
    var g = e.target.closest('.pp-gap');
    if (!g) return;
    var p = moving, after = g.dataset.after, n = +g.dataset.n;
    if (!isNew) pics.splice(pics.indexOf(p), 1);
    p.after = after;
    var same = pics.filter(function (q) { return q.after === after; });
    pics.splice(n < same.length ? pics.indexOf(same[n]) : pics.length, 0, p);
    inBookOrder();
    var was = isNew;
    isNew = false;
    box.close();
    render();
    var li = $('picList').querySelector('[data-id="' + p.id + '"]');
    li.scrollIntoView({ block: 'center' });
    li.querySelector(was ? '[data-f="caption"]' : '[data-do="move"]').focus({ preventScroll: true });
    showToast(was ? 'Picture added' : 'Picture moved', 'See it on its page in Review, step 6.');
  });
  $('ppCancel').addEventListener('click', function () { box.close(); });
  box.addEventListener('close', function () {
    if (isNew && moving) {   // not added after all: give its place back
      delete files[moving.id];
      Studio.call('/api/sessions/' + sid() + '/pictures/' + moving.id, { method: 'DELETE' }).catch(function () {});
    }
    moving = null; isNew = false;
  });

  // ── the book is new, reopened, or put back ────────────────────────────
  var fromFile = function (p) { return Object.assign({ frame: 'inline', own: false }, p); };
  function reset(s) {
    if (box.open) { isNew = false; box.close(); }
    places = asked = null; files = {};
    pics = ((s && s.pictures) || []).map(fromFile);
    max = (s && s.max_pictures) || 40;
    if (currentStep === 2) show(); else render();
  }
  function onEngine() {
    var s = Studio.session() || {}, out = {};
    (s.pictures || []).concat((s.draft && s.draft.pictures) || []).forEach(function (p) { out[p.id] = p; });
    return out;
  }
  function tidy(known) {   // pictures the author had taken out come back with the file: take them out again
    Object.keys(known).forEach(function (id) {
      if (!find(id)) Studio.call('/api/sessions/' + sid() + '/pictures/' + id, { method: 'DELETE' }).catch(function () {});
    });
  }
  function restore(saved) {
    if (saved) {            // a draft from before the Studio had pictures keeps the file's own
      var known = onEngine();
      pics = saved.filter(function (p) { return known[p.id]; });
      tidy(known);
    }
    if (currentStep === 2) show(); else render();
  }
  // The engine restarted and read the manuscript again. Its own pictures are back with the same
  // ids; those added here are sent again and get new ones.
  async function putBack() {
    var known = onEngine(), lost = 0;
    places = null;
    tidy(known);
    for (var i = pics.length - 1; i >= 0; i--) {
      var p = pics[i], d = null;
      if (known[p.id]) continue;
      try {
        var r = files[p.id] ? await again(files[p.id]) : p.stock ? await Studio.call('/api/sessions/' + sid() + '/pictures/stock', json({ id: p.stock })) : null;
        d = r && r.ok ? await r.json() : null;
      } catch (e) { d = null; }
      if (!d) { pics.splice(i, 1); lost++; continue; }
      if (files[p.id]) { files[d.id] = files[p.id]; delete files[p.id]; }
      p.id = d.id;
    }
    render();
    if (lost) showToast(lost === 1 ? 'A picture needs adding again' : lost + ' pictures need adding again', 'The Studio restarted and could not keep them. Add them again in step 2.');
  }
  function again(file) {
    var fd = new FormData();
    fd.append('file', file);
    return Studio.call('/api/sessions/' + sid() + '/pictures', { method: 'POST', body: fd });
  }

  window.RWPictures = {
    show: show,
    reset: reset,
    restore: restore,
    putBack: putBack,
    count: function () { return pics.length; },
    get: function () { return pics; },
    body: function () {
      return pics.map(function (p) {
        return { id: p.id, after: p.after, frame: p.frame, width: sizable(p) ? p.width : undefined, caption: p.caption };
      });
    }
  };
  render();
})();
