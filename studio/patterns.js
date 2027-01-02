/* Red Panda Studio: the six pattern covers of step 5, drawn by code, with no picture.
   The engine draws the printed cover (redword: cover/ornament.py). patterns/ holds the engine's own
   drawings without the words, one for each colour set; the words are set here by the same rules, so
   the card, the live preview and the printed cover agree. Change both together. */
window.RWPatterns = (function () {
  'use strict';
  // The space for the words, as the engine has it: t top and h height in hundredths of the cover's
  // height, w width (the vine, in hundredths) or the margin taken from `of` of the width, in mm.
  // `colour` is the set each one opens with, until the author picks one.
  var ALL = {
    jaali:   { of: .72, less: 13, max: 72, at: .5, colour: 'dawn' },
    print:   { of: .70, less: 9, max: 72, at: .5, colour: 'ivory' },
    mehrab:  { of: .73, less: 13, max: 80, at: .5, colour: 'rose' },
    rosette: { of: 1, less: 24, max: 92, at: .45, colour: 'night' },
    hills:   { of: 1, less: 24, max: 92, at: .35, colour: 'forest' },
    vine:    { of: .70, less: 0, max: 84, at: .5, colour: 'ivory' }
  };
  // top and height of that space, in mm, on a cover of W x H
  var ROOM = {
    jaali: function (W, H) { return [H * .22 + W * .128, H * .56 - W * .256]; },
    print: function (W, H) { return [H * .26 + 6, H * .48 - 12]; },
    mehrab: function (W, H) { return [H * .30, H * .62]; },
    rosette: function (W, H) { return [H * .07, H * .915 - W * .696 - 4]; },
    hills: function (W, H) { return [H * .07, H * .40]; },
    vine: function (W, H) { return [H * .25, H * .50]; }
  };
  var MM = 25.4 / 72;
  function is(layout) { return ALL.hasOwnProperty(layout); }

  // The colours to draw in: a pattern cannot take its colours from a picture.
  // `fresh`: the author has just pressed it.
  function colour(layout, fresh) {
    return fresh || coverState.colour === 'art' || !(coverState.colourPicked || layout === coverState.layout) ? ALL[layout].colour : coverState.colour;
  }

  function art(layout, title, author, subtitle) {
    var P = RWPaintings.type, esc = P.esc, size = P.size(), W = size[0], H = size[1];
    var it = ALL[layout], set = colour(layout), c = coverColours[set];
    var w = W * it.of - it.less, room = ROOM[layout](W, H), h = room[1], apart = layout === 'hills';
    function u(v) { return (v / W * 100).toFixed(3) + 'cqw'; }

    // "Diwan-e-Ghalib: The Complete Urdu Ghazals": the part after the colon is set smaller.
    var tail = '', cut = title.indexOf(': ');
    if (cut > 0 && title.slice(0, cut).trim() && title.slice(cut + 2).trim() && title.slice(cut + 2).trim().length <= 46) {
      tail = title.slice(cut + 2).trim();
      title = title.slice(0, cut).trim();
    }
    function small(text, big) {
      if (!text) return { h: 0 };
      var l = P.script(text), pt = Math.min(big * (l === 'hi' ? 1.25 : 1), w * .94 / MM / P.em(text, l === 'ur' ? '"Noto Nastaliq Urdu"' : l === 'hi' ? '"Noto Serif Devanagari"' : 'Inter', l === 'ur' ? 400 : 700));
      return { text: text, l: l, pt: pt, h: pt * (l === 'ur' ? 2.1 : 1.4) * MM };
    }
    function line(s, top, ink) {
      return '<p class="ill-name pat-line" lang="' + s.l + '" style="left:' + u((W - w) / 2) + ';width:' + u(w) + ';top:' + u(top) + ';font-size:' + u(s.pt * MM) + ';color:' + ink + '"'
        + (s.l === 'ur' ? ' dir="rtl"' : '') + '>' + esc(s.text) + '</p>';
    }

    var lang = P.script(title), ur = lang === 'ur', lead = ur ? 2 : 0;
    var more = small(tail, 20), sub = small(subtitle, 14), by = small(author, apart ? 16 : 15);
    var under = 3.5 + (ur ? 3 : 0), byH = apart ? 0 : by.h;
    var rest = (more.h ? more.h + under : 0) + (sub.h ? sub.h + 3.5 : 0) + (byH ? byH + 7 : 0);
    var max = it.max * (lang === 'hi' ? 1.35 : 1), space = Math.max(8, h - rest);
    if (ur) space *= 1.75 / lead;      // fit() counts an Urdu line as 1.75
    var t = P.fit(title, 'serif', w, space, max, 4), one = P.fit(title, 'serif', w, space, max, 4, true);
    if (one.pt > t.pt * 1.15) t = one; // one word to a line, where that lets it be larger
    lead = lead || t.f.lead;
    var high = t.lines.length * t.pt * lead * MM;

    var y = room[0] + Math.max(0, h - high - rest) * it.at;
    var out = '<p class="pat-title" style="left:0;right:0;top:' + u(y - (ur ? .22 * t.pt * MM : 0)) + ';text-align:center;font:' + t.f.w + ' ' + u(t.pt * MM) + '/' + lead + ' ' + esc(t.f.f) + ',serif;color:' + c.text + '"'
      + (ur ? ' dir="rtl"' : '') + '>' + t.lines.map(esc).join('<br>') + '</p>';
    y += high;
    if (more.h) { out += line(more, y + under, c.text); y += more.h + under; }
    if (sub.h) { out += line(sub, y + 3.5, c.text); y += sub.h + 3.5; }
    if (by.h) out += apart ? line(by, H - 9 - by.h, c.bg) : line(by, y + 7, c.text);
    return '<div class="ctm ill" style="background:' + c.bg + ' url(patterns/' + layout + '-' + set + '.webp) center/100% 100%">' + out + '</div>';
  }

  return { is: is, art: art, colour: colour };
})();
