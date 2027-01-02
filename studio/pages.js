/* About how many pages the book will have, while the author chooses its size (step 2), and the
   price helper (step 4). The engine adds the count up in a moment without laying the book out;
   Review counts the real pages. Uses the globals of app.html, and RWBook from its engine block. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var FREE_PAGES = 200;    // Purple's printed copies (red-panda-studio/index.html)
  var NEAR = 190;          // the count can be a few pages out
  var TRIM = { '5.5x8.5': 'demy_5_5x8_5', '5x8': 'us_5x8', '6x9': 'us_6x9' };
  var asked = '', timer = 0, turn = 0, off = false, revived = '';
  var wait = function (ms) { return new Promise(function (go) { setTimeout(go, ms); }); };

  function show(d) {
    document.querySelectorAll('#pageSizeCards .sel-card').forEach(function (card) {
      var on = card.getAttribute('onclick'), el = card.querySelector('.pages');
      var n = d && on && d.sizes[TRIM[on.split("'")[5]]];
      if (!n) { if (el) el.remove(); return; }
      if (!el) { el = document.createElement('span'); el.className = 'sel-card-sub pages'; card.appendChild(el); }
      el.textContent = 'About ' + n + ' pages';
    });
    $('pagesLine').hidden = $('pagesView').hidden = $('ppPages').hidden = !d;
    if (!d) { $('pagesFree').hidden = true; return; }
    $('pagesLine').textContent = 'About ' + d.pages + ' pages with the choices on this page. Step 6 shows the exact number.';
    $('pagesView').textContent = 'Your book: about ' + d.pages + ' pages';
    $('ppPages').textContent = 'Your book has about ' + d.pages + ' pages. Your printer will ask for the number of pages and the paper.';
    $('pagesFree').hidden = d.pages < NEAR;
    $('pagesFree').textContent = 'The 2 printed copies in Purple are for books of up to ' + FREE_PAGES + ' pages. '
      + (d.pages > FREE_PAGES ? 'With these choices your book looks longer than that.' : 'Your book is close to that, so check the exact number in step 6.');
  }

  async function count(key, body, me) {
    for (var tries = 0; tries < 5 && me === turn; tries++) {
      var s = qaSession();
      if (!s) return;
      var r = await RWBook.call('/api/sessions/' + s.id + '/page-estimate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body
      }).catch(function () { return null; });
      var d = r && await r.json().catch(function () { return null; });
      if (me !== turn) return;
      if (r && r.ok && d && d.sizes) { show(d); return; }
      if (r && r.status === 404) {
        if (!d || d.detail === 'Not Found') { off = true; break; }   // an engine from before this
        if (revived === s.id || !await RWBook.revive()) break;       // it restarted: put the book back
        revived = (qaSession() || {}).id;
      } else if (r && r.status !== 429) break;
      else await wait(r ? 15000 : 4000);
    }
    if (me === turn) { asked = ''; show(null); }   // no number is better than an old one
  }

  // Something may have changed. Asks the engine only if it really has.
  function ask() {
    clearTimeout(timer);
    if (off || (currentStep !== 2 && currentStep !== 4)) return;
    timer = setTimeout(function () {
      var s = window.RWBook && qaSession();
      if (!s) { asked = ''; turn++; show(null); return; }
      var body = JSON.stringify(RWBook.body()), key = s.id + body;
      if (key === asked) return;
      asked = key;
      count(key, body, ++turn);
    }, 600);
  }

  // ── what the author earns from a copy ──────────────────────────────────
  var rupees = function (n) {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  function price() {
    var num = function (id) { return $(id).value.trim() === '' ? NaN : +$(id).value; };
    var mrp = num('fieldPrice'), cost = num('ppCost'), share = num('ppShare');
    var out = $('ppOut'), say = function (text, how) { out.textContent = text; out.className = 'field-hint' + (how ? ' ' + how : ''); };
    if (isNaN(cost) && isNaN(share)) return say('');
    if (!(cost > 0)) return say('Type what your printer charges for one copy.');
    if (!(share >= 0 && share < 100)) return say('Type the shop’s share as a number from 0 to 99. Type 0 if you sell the book yourself.');
    var least = Math.ceil(Math.round(cost / (1 - share / 100) * 100) / 100);
    var lowest = 'The lowest price without a loss is ' + rupees(least) + '.';
    if (!(mrp > 0)) return say(lowest + ' Type a price above to see what you earn.');
    var cut = Math.round(mrp * share) / 100, left = Math.round((mrp - cut - cost) * 100) / 100;
    var sum = rupees(mrp) + ' price − ' + rupees(cut) + ' for the shop − ' + rupees(cost) + ' to print. ';
    if (left < 0) return say('You lose ' + rupees(-left) + ' on each copy: ' + sum + lowest, 'bad');
    say((left ? 'You keep ' + rupees(left) + ' from each copy: ' : 'You earn nothing from each copy: ') + sum + lowest, left ? 'good' : '');
  }
  ['fieldPrice', 'ppCost', 'ppShare'].forEach(function (id) { $(id).addEventListener('input', price); });

  ['panel-2', 'panel-4'].forEach(function (id) { $(id).addEventListener('change', ask); });

  window.RWPages = { ask: ask };
  ask();
})();
