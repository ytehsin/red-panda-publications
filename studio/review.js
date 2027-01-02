/* The formatting toolbar (beside the full book) and the Review step's real pages.
   Uses the globals of app.html. The engine's defaults are the house style: a choice is only
   sent once the author makes one, so a book nobody formats comes out as it always has.      */

/* ── FORMAT: alignment, bold, size, border… ─────────────────────────────── */
(function () {
  var blank = function () { return { book: {}, poems: {}, couplets: {}, border: 'none', heading_align: 'left', heading_numbers: 'as_written' }; };
  var F = blank(), scope = 'book', sel = null, tab = 'format', root = null;

  var ALIGN = [
    ['std', 'Standard', 'Each couplet centred, its lines starting together. This is the normal look.'],
    ['left', 'Left', 'Every couplet starts at the left margin.'],
    ['center', 'Centre', 'Each line centred on the page.'],
    ['right', 'Right', 'Every line ends at the right margin.'],
    ['justify', 'Equal', 'Both lines of a couplet stretched to the same width.'],
    ['block', 'Block', 'The poem centred, with every line starting at the same place.']
  ];
  var SIDES = ['sides', 'Side by side', 'The two lines of a couplet on one line, as Urdu ghazals are printed. A poem with lines too long for this keeps them one under the other.'];
  var urdu = function () { return (qaSession() || {}).language === 'ur'; };
  function aligns() {       // Urdu reads from the right
    if (!urdu()) return ALIGN;
    return [ALIGN[0], SIDES, ['right', 'Right', 'Every line starts at the right margin.'], ALIGN[2], ['left', 'Left', 'Every line ends at the left margin.'], ALIGN[4], ALIGN[5]];
  }
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  var isPoetry = function () { var s = qaSession(); return !!(s && s.form === 'poetry'); };

  // The closest choice wins: couplet, then poem, then the whole book (the engine's rule).
  function style(sec, id) { return Object.assign({}, F.book, F.poems[sec], F.couplets[id]); }
  function changed() { return JSON.stringify(F) !== JSON.stringify(blank()); }
  function remember() {
    pvUndoStack.push({ cardIds: [], edits: copy(pvEdits), fmt: copy(F) });
    var b = document.getElementById('pv-undo-btn'); if (b) b.style.display = '';
  }
  function setStyle(key, value) {
    if (scope !== 'book' && !sel) return;
    remember();
    var sameBook = function (x) { if (x) delete x[key]; };
    if (scope === 'book') {
      F.book[key] = value;
      [F.poems, F.couplets].forEach(function (m) { Object.keys(m).forEach(function (k) { sameBook(m[k]); }); });
    } else if (scope === 'poem') {
      (F.poems[sel.sec] = F.poems[sel.sec] || {})[key] = value;
      pvMeta.forEach(function (m) { if (m.sec === sel.sec && m.id) sameBook(F.couplets[m.id]); });
    } else {
      (F.couplets[sel.id] = F.couplets[sel.id] || {})[key] = value;
    }
    [F.poems, F.couplets].forEach(function (m) { Object.keys(m).forEach(function (k) { if (!Object.keys(m[k]).length) delete m[k]; }); });
    refresh();
  }
  function setBook(key, value) { remember(); F[key] = value; refresh(); }
  function refresh() { panel(); paint(); }

  // The style the buttons show: of what is selected, at the level being changed.
  function current() {
    if (scope === 'book' || !sel) return Object.assign({}, F.book);
    return scope === 'poem' ? Object.assign({}, F.book, F.poems[sel.sec]) : style(sel.sec, sel.id);
  }

  function btn(act, val, label, html, on, off) {
    return '<button type="button" class="rf-b' + (on ? ' on' : '') + '" data-rf="' + act + '" data-v="' + val + '" aria-label="' + escH(label) + '" title="' + escH(label) + '"'
      + (on === undefined ? '' : ' aria-pressed="' + !!on + '"') + (off ? ' disabled' : '') + '>' + html + '</button>';
  }
  function group(label, inner, hint) {
    return '<div class="rf-g"><div class="rf-l">' + label + '</div><div class="rf-r">' + inner + '</div>' + (hint ? '<div class="rf-h">' + hint + '</div>' : '') + '</div>';
  }
  function choices(act, list, now) { return list.map(function (x) { return btn(act, x[0], x[1], x[1], x[0] === now); }).join(''); }

  function poems() { return pvMeta.filter(function (m) { return m.kind === 'title' && m.poem; }).map(function (m) { return m.sec; }); }

  function panel() {
    var box = document.getElementById('pv-format');
    if (!box) return;
    var poetry = isPoetry();
    var open = document.activeElement && document.activeElement.dataset || {};
    var keep = open.rf ? '[data-rf="' + open.rf + '"][data-v="' + open.v + '"]' : null;
    var side = box.closest('.pv-side');
    side.classList.toggle('rf-on', poetry && tab === 'format');
    if (!poetry) { box.innerHTML = ''; return; }
    var c = current(), size = c.size || 1, ind = c.indent_mm || 0, al = c.align || 'std';
    var list = poems(), at = sel ? list.indexOf(sel.sec) : -1;
    var need = scope !== 'book' && !sel;
    var tiro = typeset.font === 'Tiro Devanagari Hindi';
    var hi = (qaSession() || {}).language === 'hi';
    var html = '<div class="rf-tabs" role="tablist">'
      + '<button type="button" role="tab" data-rf="tab" data-v="format" aria-selected="' + (tab === 'format') + '">Format</button>'
      + '<button type="button" role="tab" data-rf="tab" data-v="checks" aria-selected="' + (tab === 'checks') + '">Checks</button></div>';
    if (tab === 'format') {
      html += '<div class="rf-body">'
        + group('Change', choices('scope', [['couplet', 'One couplet'], ['poem', 'One poem'], ['book', 'Whole book']], scope),
            need ? '<strong>Click a couplet in the book first.</strong>'
              : scope === 'book' ? 'Replaces choices made for single poems.' : 'Poem ' + (at + 1) + ' of ' + list.length + '.')
        + group('Text position', aligns().map(function (a) { return btn('align', a[0], a[1], a[1], a[0] === al, need); }).join(''), (aligns().filter(function (a) { return a[0] === al; })[0] || ALIGN[0])[2])
        + group('Text style', btn('bold', 1, 'Bold', '<b>B</b>', !!c.bold, need) + btn('italic', 1, 'Italic', '<i>I</i>', !!c.italic, need)
            + btn('size', -0.05, 'Smaller text', 'A−', undefined, need || size <= 0.8) + '<span class="rf-v">' + Math.round(size * 100) + '%</span>' + btn('size', 0.05, 'Larger text', 'A+', undefined, need || size >= 1.4),
            hi && c.bold && tiro ? 'Tiro has no bold, so bold text prints in Noto Serif Devanagari.' : '')
        + group('Move sideways', btn('indent', -1, 'Move left', '←', undefined, need || ind <= -10) + '<span class="rf-v">' + (ind > 0 ? '+' : '') + ind + ' mm</span>' + btn('indent', 1, 'Move right', '→', undefined, need || ind >= 10))
        + '<div class="rf-sep">For the whole book</div>'
        + group('Page border', choices('border', [['none', 'None'], ['thin', 'Thin'], ['double', 'Double'], ['lines', 'Top and bottom']], F.border), F.border !== 'none' ? 'See it on your pages in step 6, Review.' : '')
        + group('Poem titles', choices('heading_align', urdu() ? [['left', 'Right'], ['center', 'Centre'], ['right', 'Left']] : [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], F.heading_align))
        + group('Numbers in poem titles', choices('heading_numbers', [['as_written', 'As in my file'], ['latin', '1 2 3'], urdu() ? ['urdu', '۱ ۲ ۳'] : ['devanagari', '१ २ ३'], ['hidden', 'Hide']], F.heading_numbers))
        + '<div class="rf-g">' + btn('reset', 1, 'Back to the normal look', 'Back to the normal look', undefined, !changed()) + '</div>'
        + '</div>';
    }
    box.innerHTML = html;
    if (keep) { var el = box.querySelector(keep); if (el && !el.disabled) el.focus(); }
  }

  var DEV = '०१२३४५६७८९', URD = '۰۱۲۳۴۵۶۷۸۹';
  function titleText(t) {   // mirrors poem_title() in the engine
    var mode = F.heading_numbers, lead = /^(\d{1,4}|[०-९]{1,4}|[۰-۹]{1,4})\s*[.):\-–—]\s*(?=\S)/;
    if (mode === 'as_written') return t;
    var label = t.length <= 30 && /^\S+\s*(?:[-–—:#.]\s*)?(\d{1,4}|[०-९]{1,4}|[۰-۹]{1,4})\s*[.:।۔]?$/.exec(t);
    if (mode === 'hidden') return label ? t.replace(label[1], '').replace(/[\s.:।\-–—#]+$/, '') : t.replace(lead, '');
    if (!label && !lead.test(t)) return t;
    if (mode === 'devanagari') return t.replace(/\d/g, function (d) { return DEV[d]; });
    t = t.replace(/[०-९]/g, function (d) { return DEV.indexOf(d); }).replace(/[۰-۹]/g, function (d) { return URD.indexOf(d); });
    return mode === 'urdu' ? t.replace(/\d/g, function (d) { return URD[d]; }) : t;
  }

  // Show the choices on the sheet. Close to print; Review shows the printed pages themselves.
  function paint() {
    var sheet = document.getElementById('pv-sheet-inner');
    if (!sheet || !isPoetry()) return;
    var blocks = {}, beside = {};
    sheet.querySelectorAll('.pv-verse').forEach(function (p) {
      var s = style(p.dataset.sec, p.dataset.id), a = s.align || 'std', st = p.style;
      st.cssText = '';
      if (a === 'left') { st.marginLeft = '0'; if (urdu()) st.textAlign = 'left'; }
      if (a === 'sides') (beside[p.dataset.sec] = beside[p.dataset.sec] || []).push(p);
      if (a === 'right') { st.marginRight = '0'; st.textAlign = 'right'; }
      if (a === 'center') st.textAlign = 'center';
      if (a === 'justify') { st.textAlign = 'justify'; st.textAlignLast = 'justify'; }
      if (s.bold) st.fontWeight = '700';
      if (s.italic) st.fontStyle = 'italic';
      if (s.size && s.size !== 1) st.fontSize = (17 * s.size) + 'px';
      if (s.indent_mm) { st.position = 'relative'; st.left = (s.indent_mm * 3.8) + 'px'; }
      if (a === 'block') (blocks[p.dataset.sec] = blocks[p.dataset.sec] || []).push(p);
      var on = sel && scope !== 'book' && (scope === 'poem' ? p.dataset.sec === sel.sec : p.dataset.id === sel.id);
      p.classList.toggle('rf-sel', !!on);
    });
    // Side by side only if every couplet of the poem has two lines and both fit (the engine's rule).
    Object.keys(beside).forEach(function (k) {
      var fits = beside[k].every(function (p) { return p.innerText.replace('↺', '').trim().split('\n').length === 2 && p.offsetWidth < p.parentNode.clientWidth * .47; });
      if (fits) beside[k].forEach(function (p) { p.style.cssText += ';display:block;column-count:2;column-gap:1.5em;orphans:1;widows:1'; });
    });
    Object.keys(blocks).forEach(function (k) {
      var w = Math.max.apply(null, blocks[k].map(function (p) { return p.offsetWidth; }));
      blocks[k].forEach(function (p) { p.style.width = w + 'px'; });
    });
    sheet.querySelectorAll('.pv-poem-title').forEach(function (h) {
      var s = h.firstChild;
      h.style.textAlign = urdu() ? { left: 'right', right: 'left' }[F.heading_align] || F.heading_align : F.heading_align;
      if (s && s.dataset) s.textContent = titleText(s.dataset.full);
    });
  }

  function onClick(e) {
    var b = e.target.closest('[data-rf]');
    if (!b) return;
    var v = b.dataset.v, c = current();
    switch (b.dataset.rf) {
      case 'tab': tab = v; panel(); break;
      case 'scope': scope = v; refresh(); break;
      case 'align': setStyle('align', v); break;
      case 'bold': setStyle('bold', !c.bold); break;
      case 'italic': setStyle('italic', !c.italic); break;
      case 'size': setStyle('size', Math.min(1.4, Math.max(0.8, Math.round(((c.size || 1) + parseFloat(v)) * 100) / 100))); break;
      case 'indent': setStyle('indent_mm', Math.min(10, Math.max(-10, (c.indent_mm || 0) + parseInt(v, 10)))); break;
      case 'border': case 'heading_align': case 'heading_numbers': setBook(b.dataset.rf, v); break;
      case 'reset': remember(); F = blank(); refresh(); break;
    }
  }
  function pick(e) {
    var p = e.target.closest('.pv-verse');
    if (!p) return;
    sel = { sec: p.dataset.sec, id: p.dataset.id };
    if (scope === 'book') return;
    refresh();
  }

  window.RWFormat = {
    mount: function (overlay, which) {
      root = overlay; tab = which; sel = null;
      root.querySelector('#pv-format').addEventListener('click', onClick);
      root.querySelector('#pv-sheet').addEventListener('click', pick);
      panel();
    },
    paint: paint,
    get: function () { return copy(F); },
    set: function (f) { F = copy(f); refresh(); },
    changed: changed,
    reset: function () { F = blank(); scope = 'book'; sel = null; },
    apply: function (body) { if (changed()) body.formatting = copy(F); }
  };
})();

/* ── REVIEW: the engine's own pages ─────────────────────────────────────── */
(function () {
  var run = 0;            // a newer start() makes older ones stop
  var pages = 0, spread = 0, stamp = '', shown = '', coverUrl = null, coverKey = '', cache = {};
  var $ = function (id) { return document.getElementById(id); };
  var say = function (t) { if ($('flipperLabel')) $('flipperLabel').textContent = t; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var sid = function () { return (qaSession() || {}).id; };
  var json = function (o) { return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }; };

  function forget() {
    Object.keys(cache).forEach(function (k) { Promise.resolve(cache[k]).then(function (u) { if (u) URL.revokeObjectURL(u); }); });
    cache = {}; pages = 0;
  }
  function picture(path) {
    return RWBook.call(path).then(function (r) { return r.ok ? r.blob() : null; })
      .then(function (b) { return b ? URL.createObjectURL(b) : null; }).catch(function () { return null; });
  }
  function page(n) {
    if (!cache[n]) cache[n] = picture('/api/sessions/' + sid() + '/preview/' + n + '?v=' + stamp);
    return cache[n];
  }

  // The cover as the engine draws it. This used to be white type on whatever colour was
  // chosen, so a cream cover looked blank and a photo never showed.
  async function cover(me) {
    var c = RWBook.cover(), body = RWBook.body();
    var q = new URLSearchParams({ choice: c });
    if (body.title) q.set('title', body.title);
    if (body.author) q.set('author', body.author);
    q.set('subtitle', body.subtitle || '');
    if (body.trim) q.set('trim', body.trim);
    var key = q.toString() + '|' + (coverState.stockPhotoId || '') + '|' + (coverState.imgFile || '') + '|' + (coverState.painting || '');
    if (key === coverKey && coverUrl) return;
    await RWPaintings.idle();    // the picture may still be on its way to the engine
    var url = await picture('/api/sessions/' + sid() + '/cover-preview?' + q);
    if (me !== run) { if (url) URL.revokeObjectURL(url); return; }
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    coverUrl = url; coverKey = url ? key : '';
    draw();
  }

  function put(id, html, me) { var el = $(id); if (el && me === shown) el.innerHTML = html; }
  function img(url, alt) { return url ? '<img src="' + url + '" alt="' + alt + '">' : 'This page did not load. Turn the page and back to try again.'; }

  // An Urdu book opens from the right: its even pages and its cover stand on the right.
  function rtl() { return (qaSession() || {}).language === 'ur'; }

  async function draw() {
    var me = shown = {}, left = spread * 2, right = left + 1;
    var last = Math.floor(pages / 2);
    $('flipperPrev').disabled = spread === 0;
    $('flipperNext').disabled = !pages || spread >= last;
    $('bookFlipper').classList.toggle('rtl', rtl());
    if (spread === 0) put('flipperLeftContent', coverUrl ? img(coverUrl, 'Front cover') : 'Drawing your cover…', me);
    if (!pages) { put('flipperRightContent', 'Your pages appear here', me); return; }
    say((left ? 'Pages ' + left + (right <= pages ? ' and ' + right : '') : 'Cover and page 1') + ' of ' + pages);
    if (left) page(left).then(function (u) { put('flipperLeftContent', img(u, 'Page ' + left), me); if (!u) delete cache[left]; });
    if (right <= pages) page(right).then(function (u) { put('flipperRightContent', img(u, 'Page ' + right), me); if (!u) delete cache[right]; });
    else put('flipperRightContent', '', me);
    [left + 2, left + 3].forEach(function (n) { if (n <= pages) page(n); });   // the next turn is instant
  }

  function notes() {
    var s = qaSession() || {}, box = $('rvNotes'), out = [], val = function (id) { return $(id) ? $(id).value.trim() : ''; };
    if (!box) return;
    if (!val('fieldTitle')) out.push('There is no book title yet.');
    if (!val('fieldAuthor')) out.push('There is no author name yet. It goes on the cover and the title page.');
    if (!val('fieldBlurb')) out.push('The back cover has no text, and the Amazon description will be empty.');
    if (s.public_domain_hint && !val('fieldPublicDomain')) out.push('Your file says this text is in the public domain, but the copyright page will claim it. Fill in the year it was first published.');
    box.innerHTML = out.length
      ? '<div class="notes">'
        + out.map(function (x) { return '<div>' + x + '</div>'; }).join('')
        + '<button type="button" class="lnk-inline" onclick="showStep(4)">Go to publishing details</button></div>' : '';
  }

  // What the engine saw on the finished pages. Places to look at; none of it stops the book.
  var SAYS = {
    gappy: ['Wide gaps between words', 'Changing a word or two in the paragraph usually closes the gap.'],
    near_empty: ['A page with only a few lines', 'Cutting a line or two from the chapter, or a different density, saves the page.'],
    outside: ['Text past the edge of the text area', 'A very long word or web address. Add a space or a hyphen where it may break.'],
    table: ['A table too wide for the page', 'Use fewer columns or shorter words in it, or a larger page size.'],
    picture: ['A picture printed small', 'It has too few pixels to print sharply in the size you chose. A larger file will fill it.'],
    notes: ['Footnotes moved to the end', 'They did not fit at the foot of the page.']
  };
  var SHOW = 12;
  function pageCheck(list) {
    var box = $('rvCheck'), kinds = {};
    if (!box) return;
    if (!list) { box.innerHTML = ''; return; }
    list.forEach(function (f) { if (SAYS[f.kind]) (kinds[f.kind] = kinds[f.kind] || []).push(f); });
    var names = ['outside', 'table', 'picture', 'near_empty', 'gappy', 'notes'].filter(function (k) { return kinds[k]; });
    if (!names.length) { box.innerHTML = '<div class="rv-check ok"><h2>Page check</h2><p>We found no wide gaps, near-empty pages, or tables and pictures that don’t fit. Turn the pages yourself as well before you approve.</p></div>'; return; }
    box.innerHTML = '<div class="rv-check"><h2>Page check</h2><p>Places worth a look. None of these stops your book.</p>'
      + names.map(function (k) {
        var seen = {}, at = kinds[k].filter(function (f) { if (!f.page || seen[f.page]) return false; return (seen[f.page] = true); });
        return '<div class="rv-check-row"><div><strong>' + SAYS[k][0] + '</strong> ' + SAYS[k][1] + '</div>'
          + (at.length ? '<div class="rv-check-pages">' + at.map(function (f, i) {
              return '<button type="button"' + (i >= SHOW ? ' hidden' : '') + ' title="' + escH(f.words || '').replace(/"/g, '&quot;') + '" onclick="RWReview.look(' + Number(f.page) + ')">Page ' + Number(f.page) + '</button>';
            }).join('') + (at.length > SHOW ? '<button type="button" class="more" onclick="RWReview.more(this)">' + (at.length - SHOW) + ' more</button>' : '') + '</div>' : '') + '</div>';
      }).join('') + '</div>';
  }

  async function start() {
    var me = ++run;
    notes(); pageCheck(null);
    if (uploadState === 'reading') {      // it starts by itself once the file has been read
      shown = {};
      $('rv-pages').textContent = '…';
      say('Still reading your manuscript. Its pages appear here by themselves.');
      return;
    }
    if (!sid()) {
      forget(); coverUrl = null; coverKey = ''; spread = 0; draw();
      $('rv-pages').textContent = '-';
      $('flipperLeftContent').textContent = '';
      say('Upload your manuscript in step 1 to see its pages.');
      return;
    }
    if (!pages) { spread = 0; draw(); $('rv-pages').textContent = '…'; }
    cover(me);
    var t0 = Date.now(), tries = 0, revived = false;
    while (me === run) {
      var r, d = null;
      try { r = await RWBook.call('/api/sessions/' + sid() + '/preview', json(RWBook.body())); } catch (e) { r = null; }
      if (me !== run) return;
      if (r && r.status === 404 && !revived) {   // the engine restarted: put the book back
        revived = true; say('The Studio restarted. Putting your book back…');
        if (await RWBook.revive()) { coverKey = ''; cover(me); continue; }
      }
      if (r && r.status === 429) { say('That was a lot of changes at once. Your pages come in a few seconds…'); await wait(15000); continue; }
      if (r) d = await r.json().catch(function () { return null; });
      if (!r || !r.ok || !d) {
        if (!r && ++tries < 4) { await wait(4000); continue; }
        return failed(RWWhy(d && d.detail, 'The Studio could not be reached.'));
      }
      while (d && d.state === 'making' && me === run) {
        say('Laying out your pages… ' + Math.round((Date.now() - t0) / 1000) + ' s');
        await wait(2000);
        var p = await RWBook.call('/api/sessions/' + sid() + '/preview').catch(function () { return null; });
        if (p && p.status === 404) { d = null; break; }
        if (p && p.ok) d = await p.json().catch(function () { return d; });
        if (Date.now() - t0 > 900000) return failed('This is taking too long.');
        if (d && d.state === 'ready') { var fresh = d; d = null; if (await settled(fresh, me)) return; }
      }
      if (me !== run) return;
      if (d && d.state === 'failed') return failed(d.error);
      if (d && d.state === 'ready') return ready(d);
    }
  }
  // The pages may be of an older request (a choice changed meanwhile): ask once more.
  async function settled(d, me) {
    var r = await RWBook.call('/api/sessions/' + sid() + '/preview', json(RWBook.body())).catch(function () { return null; });
    var now = r && r.ok ? await r.json().catch(function () { return null; }) : d;
    if (me !== run) return true;
    if (now && now.state === 'ready') { ready(now); return true; }
    return false;
  }
  function ready(d) {
    if (d.key !== stamp || !pages) { forget(); stamp = d.key; }
    pages = d.pages;
    spread = Math.min(spread, Math.floor(pages / 2));
    $('rv-pages').textContent = pages;
    $('flipperJumpWrap').style.display = ''; $('flipperJump').max = pages;
    pageCheck(d.check);
    draw();
  }
  function failed(why) {
    $('rv-pages').textContent = pages || '-';
    say('');
    $('flipperLabel').innerHTML = escH(why || 'The preview could not be made.') + ' <button type="button" class="lnk-inline" onclick="RWReview.start()">Try again</button>';
  }

  window.RWReview = {
    start: start,
    // The cover as it will print, for the pictures in step 7. Null while there is no book.
    cover: function () { return sid() ? cover(run).then(function () { return coverUrl; }) : Promise.resolve(null); },
    flip: function (d) { spread = Math.max(0, Math.min(Math.floor(pages / 2), spread + d)); draw(); },
    go: function (n) {
      n = parseInt(n, 10);
      if (!pages || isNaN(n)) return;
      if (n < 1 || n > pages) showToast('No page ' + n, 'This book has pages 1 to ' + pages + '.');
      n = Math.max(1, Math.min(pages, n));
      $('flipperJump').value = n;
      spread = Math.floor(n / 2); draw();
    },
    look: function (n) { this.go(n); $('bookFlipper').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
    more: function (b) { b.parentNode.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); b.remove(); },
    reset: function () { run++; forget(); coverUrl = null; coverKey = ''; stamp = ''; spread = 0; }
  };
})();
