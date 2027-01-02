/* Red Panda Studio: the six illustrated covers, the museum paintings they come with, and the
   colours taken from a cover's picture (step 5).
   The engine draws the printed cover (redword: cover/illustrated.py). The drawings here follow the
   same measurements in millimetres, so the card, the live preview and the printed cover agree.
   paintings/list.js and the pictures beside it are made by redword's tools/build_paintings.py. */
window.RWPaintings = (function () {
  'use strict';
  var LIST = window.RW_PAINTINGS || [], BY = {};
  LIST.forEach(function (p) { BY[p.id] = p; });
  // Each style and the painting it opens with.
  var FIRST = { sky: 'window', side: 'animals', scene: 'terrace', portrait: 'singer', bold: 'jungle', header: 'garden' };
  var CREAM = [255, 244, 220], INK = [22, 18, 20];
  function $(id) { return document.getElementById(id); }
  function is(layout) { return !!FIRST[layout]; }
  function url(p) { return 'paintings/' + p.id + '.webp'; }
  function hasPicture() { return !!(coverState.painting || coverState.stockPhotoId || coverState.imgFile); }

  // ── colour, measured the way the engine measures it ───────────────────
  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }); }
  function css(c) { return 'rgb(' + c.join(',') + ')'; }
  function lum(c) {
    var l = c.map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * l[0] + .7152 * l[1] + .0722 * l[2];
  }
  function contrast(a, b) { return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }

  // "From the picture" is one more colour set, filled in whenever the picture changes.
  function setArt(field, ink) {
    if (!field) return;
    var f = rgb(field), dark = css(mix([0, 0, 0], f, .9));
    coverState.artField = field; coverState.artInk = ink;
    coverColours.art = { bg: field, spine: dark, text: ink, sub: ink, accent: ink,
      scrim: 'rgba(' + f + ',.80)', scrimLight: 'rgba(' + f + ',.45)' };
  }

  // ── the picture's own size and colours (loaded once, then the cover is drawn again) ──
  var pics = {};
  function look(src) {
    if (pics[src]) return pics[src];
    var it = pics[src] = { ready: false }, im = new Image();
    if (/^https:/.test(src)) im.crossOrigin = 'anonymous';
    im.onload = function () { it.im = im; it.ratio = im.naturalHeight / im.naturalWidth; it.ready = true; again(); };
    im.src = src;
    return it;
  }
  var due = 0;
  function again() { if (!due) due = setTimeout(function () { due = 0; updateCoverPreview(); }, 30); }

  // How the picture is cut to w x h, and the clear space at its top. All in mm.
  function crop(it, p, w, h) {
    var r = it.ratio, fx = p ? p.fx : .5, fy = p ? p.fy : .5, wide = r * w < h;
    var iw = wide ? h / r : w, ih = wide ? h : r * w;
    var left = (iw - w) * fx, top = (ih - h) * fy;
    return { sx: left / iw, sy: top / ih, sw: w / iw, sh: h / ih, fx: fx, fy: fy,
      clear: p && p.calm ? Math.max(0, ih - p.calm * iw - top) : 0 };
  }

  // The colour of type set over the top `part` of the picture, and how far the picture has to be
  // blended there for the type to be read.
  function typeOn(it, c, part, wanted, need) {
    var px = [];
    try {
      var cv = document.createElement('canvas'), g = cv.getContext('2d'), im = it.im;
      cv.width = 60; cv.height = 40; g.imageSmoothingQuality = 'high';
      g.drawImage(im, c.sx * im.naturalWidth, c.sy * im.naturalHeight, c.sw * im.naturalWidth, c.sh * part * im.naturalHeight, 0, 0, 60, 40);
      var d = g.getImageData(0, 0, 60, 40).data;
      for (var i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
    } catch (e) { return { ink: CREAM, to: INK, by: .5 }; }   // a photo we may show but not read
    var mean = [0, 1, 2].map(function (k) { return px.reduce(function (n, q) { return n + q[k]; }, 0) / px.length; });
    var k = 46 / Math.max(1, Math.max.apply(null, mean)), dark = mean.map(function (v) { return Math.round(v * k); });
    var tries = wanted.map(function (w) { return [w, .5]; }).concat([[CREAM, .6], [INK, .6], [CREAM, .95]]);
    for (var t = 0; t < tries.length; t++) {
      var l = lum(tries[t][0]), to = l > .3 ? dark : CREAM;
      for (var s = 0; s <= tries[t][1] + .001; s += .05) {
        var all = px.map(function (q) { return lum(mix(q, to, s)); }).sort(function (a, b) { return a - b; }), cut = Math.floor(all.length / 20);
        if (Math.min(contrast(l, all[cut]), contrast(l, all[all.length - 1 - cut])) >= need) return { ink: tries[t][0], to: to, by: s };
      }
    }
    return { ink: CREAM, to: dark, by: .9 };
  }

  // ── type, as large as it goes ─────────────────────────────────────────
  var ruler = document.createElement('canvas').getContext('2d');
  function script(s) { return /[\u0600-\u06FF]/.test(s) ? 'ur' : /[\u0900-\u097F]/.test(s) ? 'hi' : 'en'; }
  function face(lang, latin) {
    if (lang === 'ur') return { f: '"Noto Nastaliq Urdu"', w: 400, lead: 1.75 };
    if (lang === 'hi') return { f: '"RW Rozha"', w: 400, lead: 1.12 };
    return { f: latin === 'bold' ? '"RW Bricolage"' : '"RW Gloock"', w: 400, lead: latin === 'bold' ? .9 : 1 };
  }
  function em(s, f, w) { ruler.font = w + ' 100px ' + f + ', serif'; return ruler.measureText(s).width / 100; }
  function ways(words, n) {   // every way to break the words into n lines
    if (n === 1) return [[words.join(' ')]];
    var out = [];
    for (var i = 1; i <= words.length - n + 1; i++)
      ways(words.slice(i), n - 1).forEach(function (rest) { out.push([words.slice(0, i).join(' ')].concat(rest)); });
    return out;
  }
  function fit(title, latin, w, h, maxPt, maxLines, stacked) {
    var lang = script(title), f = face(lang, latin), mm = 25.4 / 72, best = null;
    var words = title.trim().split(/\s+/).slice(0, 24), wide = {};
    words.forEach(function (x, i) { for (var j = i; j < words.length; j++) { var s = words.slice(i, j + 1).join(' '); wide[s] = em(s, f.f, f.w); } });
    function widest(lines) { return Math.max.apply(null, lines.map(function (s) { return wide[s]; })); }
    var even = [];   // the most even way to break it into 1, 2, 3... lines
    for (var n = 1; n <= Math.min(maxLines, words.length); n++) {
      if (words.length > 14 && n > 3) break;
      var all = ways(words, n).map(function (l) { return { lines: l, m: widest(l) }; });
      even.push(all.reduce(function (a, b) { return b.m < a.m ? b : a; }));
    }
    // The engine's rule: the fewest lines that come near the largest size, made smaller until it fits.
    function settle(from) {
      var top = maxPt * (lang === 'ur' ? .95 : 1), got;
      for (;;) {
        got = null;
        for (var i = 0; i < from.length; i++) {
          var pt = Math.min(top, w * .96 / mm / from[i].m);
          if (!got || pt > got.pt + .05) got = { lines: from[i].lines, pt: pt };
          if (pt >= top * .8) { got = { lines: from[i].lines, pt: pt }; break; }
        }
        if (got.pt * got.lines.length * f.lead * mm <= h || got.pt <= 9) return got;
        top = Math.min(top, got.pt) * .94;
      }
    }
    best = settle(even);
    if (stacked && words.length > 1 && words.length <= 4 && lang !== 'ur') {
      var tall = settle([{ lines: words, m: widest(words) }]);
      if (tall.pt > best.pt) best = tall;
    }
    best.f = f; best.lang = lang; best.h = best.lines.length * best.pt * f.lead * mm;
    return best;
  }

  // ── the cover ─────────────────────────────────────────────────────────
  function esc(x) { return String(x).replace(/[&<>"]/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]; }); }

  // `alone`: a style card that shows its own painting, whatever is on the author's cover.
  function art(layout, title, author, alone) {
    var p = alone ? BY[FIRST[layout]] : BY[coverState.painting] || null;
    var src = p ? url(p) : (coverState.stockPhotoThumb || coverState.imgDataUrl);
    if (!src) { p = BY[FIRST[layout]]; src = url(p); alone = true; }
    var it = look(src);
    var fromArt = alone || coverState.colour === 'art', c = coverColours[coverState.colour] || coverColours.night;
    var field = fromArt && p ? p.field : c.bg, ink = rgb(fromArt && p ? p.ink : c.text);
    var wanted = fromArt && p ? [rgb(p.art), ink] : [ink];
    if (!it.ready) return '<div class="ctm ill" style="background:' + field + '"></div>';

    var size = pageSize();
    var W = size[0], H = size[1], M = 11, mm = 25.4 / 72, inner = W - 2 * M;
    function u(v) { return (v / W * 100).toFixed(3) + 'cqw'; }
    function y(v) { return (v / H * 100).toFixed(3) + '%'; }
    function picture(x, top, w, h, fit, over) {
      return '<div style="left:' + u(x) + ';top:' + y(top) + ';width:' + u(w) + ';height:' + y(h) + ';background:'
        + (over ? over + ',' : '') + 'url(&quot;' + src + '&quot;) ' + fit.fx * 100 + '% ' + fit.fy * 100 + '%/cover"></div>';
    }
    function block(x, top, w, h) { return '<div style="left:' + u(x) + ';top:' + y(top) + ';width:' + u(w) + ';height:' + y(h) + ';background:' + field + '"></div>'; }
    function wash(on, end, h) {
      if (!on.by) return '';
      var a = 'rgba(' + on.to + ',' + on.by.toFixed(2) + ')';
      return 'linear-gradient(' + a + ' ' + (end / h * 100).toFixed(1) + '%,rgba(' + on.to + ',0) ' + (end / h * 100 + 10).toFixed(1) + '%)';
    }
    function head(t, top, colour, align, left) {
      var lift = t.lang === 'ur' ? -.22 * t.pt * mm : 0;
      return '<p style="left:' + u(left || M) + ';right:' + u(left || M) + ';top:' + u(top + lift) + ';text-align:' + align + ';font:' + t.f.w + ' ' + u(t.pt * mm) + '/' + t.f.lead
        + ' ' + esc(t.f.f) + ',serif;color:' + css(colour) + '"' + (t.lang === 'ur' ? ' dir="rtl"' : '') + '>' + t.lines.map(esc).join('<br>') + '</p>';
    }
    function name(top, big, colour, align) {
      var l = script(author), pt = Math.min(big, inner * .94 / mm / em(author, l === 'ur' ? '"Noto Nastaliq Urdu"' : l === 'hi' ? '"Noto Serif Devanagari"' : 'Inter', 700));
      return '<p class="ill-name" lang="' + l + '" style="left:' + u(M) + ';right:' + u(M) + ';top:' + u(top) + ';text-align:' + align + ';font-size:' + u(pt * mm)
        + ';color:' + css(colour) + '"' + (l === 'ur' ? ' dir="rtl"' : '') + '>' + esc(author) + '</p>';
    }
    var tall = script(author) === 'ur' ? 2.1 : 1.35, rtl = script(title) === 'ur';
    function foot(align) {
      var h = H * .115;
      return block(0, H - h, W, h) + name(H - h + (h - 16 * tall * mm) / 2, 16, ink, align);
    }

    var out = '', t, k, on, zone, top, strip, h;
    if (layout === 'side') {
      strip = W * .26;
      k = crop(it, p, W - strip, H);
      var words = author.trim().split(/\s+/), room = strip - 10;
      var l = script(author), pt = Math.min(11.5, room * .94 / mm / Math.max.apply(null, words.map(function (s) { return em(s, 'Inter', 700); })));
      t = fit(title, 'serif', H - 2 * M - words.length * pt * tall * mm - 8, room, 88, 2);
      out = block(0, 0, strip, H) + picture(strip, 0, W - strip, H, k)
        + '<p class="ill-name" lang="' + l + '" style="left:' + u(7) + ';width:' + u(room) + ';top:' + u(M) + ';font-size:' + u(pt * mm) + ';color:' + css(ink) + '"'
        + (l === 'ur' ? ' dir="rtl"' : '') + '>' + words.map(esc).join('<br>') + '</p>'
        + '<p style="left:' + u(6 + (room - t.h) / 2) + ';bottom:' + u(M) + ';writing-mode:vertical-rl;transform:rotate(180deg);font:' + t.f.w + ' ' + u(t.pt * mm) + '/' + t.f.lead + ' ' + esc(t.f.f)
        + ',serif;color:' + css(ink) + '">' + t.lines.map(esc).join('<br>') + '</p>';
    } else if (layout === 'header') {
      t = fit(title, 'serif', inner, H * .26, 66, 3);
      var tail = 3 + 13.5 * tall * mm + 6;
      h = Math.max(H * .24, M + t.h + tail);
      top = M + (h - M - t.h - tail) * .4;
      out = block(0, 0, W, h + .5) + picture(0, h, W, H - h, crop(it, p, W, H - h))
        + head(t, top, ink, rtl ? 'right' : 'left') + name(top + t.h + 3, 13.5, ink, rtl ? 'right' : 'left');
    } else {
      var banded = layout === 'scene' || layout === 'bold';
      h = banded ? H * .885 : H;
      k = crop(it, p, W, h);
      if (layout === 'bold') {
        top = M * .8;
        zone = p && p.calm ? Math.max(H * .24, Math.min(H * .47, k.clear - top)) : H * .47;
        t = fit(title, 'bold', inner, zone, 130, 5, true);
      } else if (layout === 'scene') {
        zone = Math.max(k.clear, H * .24) - M * .7;
        t = fit(title, 'serif', inner, zone, 64, 3);
        top = M * .8 + Math.max(0, zone - t.h) * .4;
      } else {
        var extra = layout === 'sky' ? 9 : 13;
        zone = Math.max(k.clear, H * (layout === 'sky' ? .30 : .32)) - M - 1;
        t = fit(title, 'serif', inner, zone - extra, layout === 'sky' ? 72 : 64, 3);
        top = M + (layout === 'sky' ? Math.max(0, zone - t.h - 9) * .4 : 13 + Math.max(0, zone - 13 - t.h) * .45);
      }
      var end = top + t.h + (layout === 'sky' ? 9 : 0);
      on = typeOn(it, k, end / h, wanted, layout === 'bold' ? 3 : 4);
      out = picture(0, 0, W, h, k, wash(on, end, h)) + head(t, top, on.ink, layout === 'bold' ? (rtl ? 'right' : 'left') : 'center', layout === 'bold' ? M - 1 : M);
      if (layout === 'sky') out += name(top + t.h + 2, 13.5, on.ink, 'center');
      if (layout === 'portrait') out += name(M, 13.5, on.ink, 'center');
      if (banded) out += foot(layout === 'scene' ? 'center' : script(author) === 'ur' ? 'right' : 'left');
    }
    return '<div class="ctm ill">' + out + '</div>';
  }

  // ── one change to the engine's picture at a time, in the order they were made ──
  var line = Promise.resolve();
  function queue(work) {
    var run = line.then(work);
    line = run.catch(function () {});
    return run;
  }

  function send(id, sid) {
    return fetch(rwApi() + '/api/sessions/' + sid + '/painting-pick', {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, rwAuth()), body: JSON.stringify({ id: id })
    }).then(function (r) {
      if (!r.ok) throw new Error('painting-pick ' + r.status);
      coverState.artAt = Date.now();
    });
  }

  function pickColour(name) {
    coverState.colour = name;
    document.querySelectorAll('#coverColourRow .cover-colour-swatch').forEach(function (el) { el.classList.toggle('selected', el.dataset.colour === name); });
  }
  function pickLayout(name) {
    coverState.layout = name;
    document.querySelectorAll('#coverLayoutGrid .cover-layout-card').forEach(function (el) { el.classList.toggle('selected', el.dataset.layout === name); });
  }

  // `auto`: the painting came with a style the author pressed, so it may change with the next one.
  function choose(id, auto) {
    var p = BY[id];
    if (!p) return;
    coverState.imgFile = ''; coverState.imgDataUrl = ''; coverState.imgBlob = null; coverState.dpiFull = 0;
    coverState.stockPhotoId = ''; coverState.stockPhotoThumb = url(p);
    coverState.painting = id; coverState.paintingAuto = !!auto;
    setArt(p.field, p.ink);
    if (!coverState.colourPicked) pickColour('art');
    // A pattern cover has no place for a picture, so a painting chosen there brings its own style.
    if (!auto && !is(coverState.layout) && (!coverState.layoutPicked || RWPatterns.is(coverState.layout))) pickLayout(p.style);
    selectCoverImg('painting');
    showChosen(p);
    var sess = qaSession();
    if (!sess || !sess.id) return;    // putBack() sends it once a book is open
    queue(function () {
      if (coverState.painting !== id) return;    // already changed again
      return send(id, sess.id).catch(function () {
        if (coverState.painting !== id) return;
        removeCoverImg();
        showToast('Could not use that painting', 'The Studio did not answer. Try it again in a minute.');
      });
    });
  }

  function showChosen(p) {
    $('coverImgPreviewWrap').style.display = 'block';
    $('coverImgFilename').textContent = p.label;
    $('coverPaintNote').textContent = p.title + ', ' + p.date + '. National Museum of Asian Art, Smithsonian. Free to print and sell.';
    var t = $('coverImgThumb');
    t.textContent = '';
    t.style.background = 'url("' + url(p) + '") center/cover';
  }

  function layoutChosen(layout) {
    coverState.layoutPicked = true;
    if (is(layout)) {
      if (!hasPicture() || coverState.paintingAuto) choose(FIRST[layout], true);
      else if (!coverState.colourPicked) pickColour('art');
    } else if (coverState.paintingAuto) removeCoverImg();
    if (RWPatterns.is(layout) && (!coverState.colourPicked || coverState.colour === 'art')) { coverState.colourPicked = false; pickColour(RWPatterns.colour(layout, true)); }
  }

  // A new book starts with a painted cover. Only when the author has chosen nothing yet.
  function suggest(form) {
    if (coverState.layoutPicked || coverState.colourPicked || hasPicture()) return false;
    var layout = form === 'poetry' ? 'sky' : 'scene';
    pickLayout(layout);
    choose(FIRST[layout], true);
    return true;
  }

  // The picture is gone: nothing may depend on it any more.
  function removed() {
    coverState.painting = ''; coverState.paintingAuto = false; coverState.dpiFull = 0;
    if (coverState.colour === 'art') { coverState.colourPicked = false; pickColour('night'); }
    if (is(coverState.layout)) pickLayout('centered');
  }

  // The engine's answer about the author's own picture: its colours and its sharpness.
  function about(d) {
    if (!d || !d.field) return;
    coverState.dpiFull = parseInt(d.dpi_full, 10) || 0;
    setArt(d.field, d.ink);
    if (is(coverState.layout) && !coverState.colourPicked) pickColour('art');
    updateCoverPreview();
  }

  function sync() {
    var pattern = RWPatterns.is(coverState.layout);
    var sw = $('coverColourArt'), any = hasPicture() && !!coverColours.art && !pattern, note = $('coverDpiNote'), dpi = coverState.dpiFull;
    sw.disabled = !any;
    sw.title = any ? 'From the picture' : pattern ? 'From the picture (not for pattern covers)' : 'From the picture (choose a picture first)';
    sw.setAttribute('aria-label', sw.title);
    sw.style.background = any ? 'linear-gradient(135deg,' + coverState.artField + ' 50%,' + coverState.artInk + ' 50%)' : '';
    var small = is(coverState.layout) && !coverState.painting && dpi && dpi < 300;
    var unused = pattern && hasPicture();
    note.hidden = !small && !unused;
    if (unused) note.textContent = 'Pattern covers have no picture, so yours is not on this one. Choose an illustrated or plain cover to use it.';
    if (small) note.textContent = 'This picture is small for a full cover: ' + dpi + ' dots an inch, and printers ask for 300. Use a larger one, or choose a painting.';
    $('coverPaintNote').hidden = !coverState.painting;
    document.querySelectorAll('#coverPaintGrid button').forEach(function (b) { b.classList.toggle('selected', b.dataset.id === coverState.painting); b.setAttribute('aria-pressed', String(b.dataset.id === coverState.painting)); });
  }

  function open() {
    var grid = $('coverPaintGrid');
    if (!grid.firstChild) {
      grid.innerHTML = LIST.map(function (p) {
        return '<button type="button" class="cover-paint" data-id="' + p.id + '" aria-pressed="false"><img src="' + url(p) + '" alt="" loading="lazy" width="560" height="' + Math.round(560 * p.ratio) + '"><span>' + esc(p.label) + '</span></button>';
      }).join('');
      grid.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (b) { choose(b.dataset.id, false); $('coverPaintWrap').style.display = 'block'; }
      });
    }
    var on = $('coverPaintWrap').style.display === 'block';
    $('coverSearchWrap').style.display = 'none';
    $('coverPaintWrap').style.display = on ? 'none' : 'block';
    $('coverImgPaint').setAttribute('aria-expanded', String(!on));
    sync();
  }

  // ── saving and coming back ────────────────────────────────────────────
  var KEEP = ['painting', 'paintingAuto', 'colourPicked', 'layoutPicked', 'artField', 'artInk', 'dpiFull'];
  function get() { var o = {}; KEEP.forEach(function (k) { if (coverState[k]) o[k] = coverState[k]; }); return o; }
  function restore(o) {
    KEEP.forEach(function (k) { coverState[k] = (o || {})[k] || ''; });
    if (!BY[coverState.painting]) coverState.painting = '';
    if (coverState.artField) setArt(coverState.artField, coverState.artInk);
  }
  // The engine lost the picture (it restarted, or a new manuscript was read): send it again.
  function putBack(sid) { return coverState.painting ? queue(function () { return send(coverState.painting, sid); }) : Promise.resolve(); }

  // The two display faces and Nastaliq are measured before they are drawn, so ask for them first.
  if (document.fonts && document.fonts.load) Promise.all([
    document.fonts.load('400 20px "RW Gloock"', 'A'), document.fonts.load('400 20px "RW Bricolage"', 'A'),
    document.fonts.load('400 20px "RW Rozha"', 'क'), document.fonts.load('400 20px "Noto Nastaliq Urdu"', 'غ')
  ]).then(again, again);

  // What patterns.js sets its words with.
  function pageSize() { return typeset.pageSize === '6x9' ? [152.4, 228.6] : typeset.pageSize === '5x8' ? [127, 203.2] : [139.7, 215.9]; }
  return { type: { esc: esc, script: script, em: em, fit: fit, size: pageSize }, is: is, art: art, choose: choose, suggest: suggest, open: open, layoutChosen: layoutChosen, removed: removed, about: about,
    sync: sync, has: hasPicture, queue: queue, idle: function () { return line; }, get: get, restore: restore, putBack: putBack };
})();
