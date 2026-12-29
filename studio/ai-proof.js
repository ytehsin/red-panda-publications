/* AI proofreading (step 3), for Hindi and English prose on the Upgraded plan.
 *
 * The engine asks a paid AI account to read the story and sends back suggestions. They sit in
 * their own block, below the Studio's own checks, and nothing changes until the author accepts
 * it, one at a time: "Accept all suggestions" leaves them out on purpose.
 *
 * The suggestions are kept here, whole, and saved with the draft: the engine forgets them when
 * a session ends, and a saved book is opened in a new one. Shown only when the engine offers it.
 */
(function () {
  var offer = null;        // {offered, company} once the engine has answered
  var asking = null;
  var items = [];          // the engine's suggestions
  var made = {};           // {suggestion id: 'change' | 'keep'}
  var state = 'idle';      // idle | running | done | failed
  var note = '';
  var run = 0;             // a new file or a new start makes earlier answers void
  var KINDS = { change: 1, keep: 1 };

  function $(id) { return document.getElementById(id); }
  function esc(t) { return qaEsc(t); }
  function book() { return RWSession.get(); }
  function call(path, body) {
    var h = rwAuth();
    if (body) h['Content-Type'] = 'application/json';
    return fetch(rwApi() + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  }

  // Never for poetry, and only the two languages it was tested in.
  function fits() {
    var s = book();
    return !!s && s.form !== 'poetry' && (s.language === 'hi' || s.language === 'en');
  }
  // A paragraph the author rewrote in the full book: their words win, so the suggestion is void.
  function rewritten() {
    var out = {};
    Object.keys(pvEdits || {}).forEach(function (i) { if (pvMeta[i] && pvMeta[i].id) out[pvMeta[i].id] = true; });
    return out;
  }

  function show() {
    var box = $('ai-proof');
    if (!box) return;
    if (!fits()) { box.hidden = true; return; }
    if (offer === null) {
      box.hidden = true;
      if (!asking) asking = call('/api/ai-proofreading').then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
        .then(function (d) { asking = null; if (d) { offer = d; show(); } });
      return;
    }
    // Suggestions already made stay on the screen even if the offer has since ended.
    box.hidden = !offer.offered && !items.length;
    if (!box.hidden) paint();
  }

  function paint() {
    $('ai-start').hidden = state === 'running' || state === 'done';
    $('ai-company').textContent = offer.company || 'an AI company';
    $('ai-go').disabled = !$('ai-consent').checked;
    $('ai-go').textContent = state === 'failed' ? 'Try again' : 'Start AI proofreading';
    var said = $('ai-note');
    said.hidden = state === 'idle';
    said.className = 'ai-note ' + state;
    said.textContent = state === 'running' ? 'The AI is reading your book. ' + note + ' You can carry on with other steps.' : note;
    var gone = rewritten();
    $('ai-items').innerHTML = state !== 'done' ? '' : items.map(function (it) {
      var at = ' data-ai="' + esc(it.id) + '"';
      var did = gone[it.block_id] ? '' : made[it.id];
      return '<div class="qa-issue-row' + (did ? ' made' : '') + (did === 'change' ? ' changed' : '') + '">' +
        '<div class="qa-issue-icon flag"></div><div class="qa-issue-body">' +
        '<div class="qa-issue-title">' + esc(it.category) + ' <span>' + esc(it.original) + ' \u2192 ' + esc(it.replacement) + '</span></div>' +
        '<div class="qa-issue-desc">' + esc(it.message) + '</div>' +
        '<div class="qa-excerpt">' + esc(it.before) + '<mark>' + esc(it.original) + '</mark>' + esc(it.after) +
        '<div class="fix">Change to <strong>' + esc(it.replacement) + '</strong></div></div>' +
        '<div class="qa-issue-loc">' + esc(it.section) + '</div>' +
        (gone[it.block_id] ? '<div class="qa-issue-loc fixit">You have rewritten this paragraph yourself, so this is not used.</div>'
          : '<div class="qa-issue-actions"><button type="button" class="qa-btn qa-btn-accept" data-do="change"' + at + '>Accept the fix</button>' +
            '<button type="button" class="qa-btn qa-btn-skip" data-do="keep"' + at + '>Keep as is</button></div>') +
        '</div></div>';
    }).join('');
  }

  function fail(why) { state = 'failed'; note = why; show(); }

  function start() {
    if (!$('ai-consent').checked || state === 'running') return;
    var mine = ++run, s = book();
    state = 'running'; note = ''; items = []; made = {};
    show();
    call('/api/sessions/' + s.id + '/ai-proofread', { consent: true, form: s.form }).then(function (r) {
      if (mine !== run) return;
      if (r.ok) { setTimeout(function () { watch(mine, s.id, 0); }, 1500); return; }
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (mine !== run) return;
        fail(r.status === 404 ? 'The Studio had to restart. Please try again in a moment.'
          : typeof d.detail === 'string' ? d.detail : 'The AI proofreading did not start. Please try again.');
      });
    }, function () { if (mine === run) fail('The Studio did not answer. Please try again.'); });
  }

  function watch(mine, sid, misses) {
    if (mine !== run) return;
    var again = function (n) { setTimeout(function () { watch(mine, sid, n); }, 2500); };
    call('/api/sessions/' + sid).then(function (r) {
      if (mine !== run) return;
      if (r.status === 404) { fail('The Studio restarted while the AI was reading. Please start it again.'); return; }
      if (!r.ok) { if (misses > 20) fail('The Studio did not answer. Please try again.'); else again(misses + 1); return; }
      return r.json().then(function (d) {
        if (mine !== run) return;
        if (d.ai.state === 'running') { note = d.ai.note || ''; show(); again(0); return; }
        if (d.ai.state !== 'done') { fail(d.ai.note || 'The AI proofreading stopped. Please try again.'); return; }
        state = 'done'; note = d.ai.note; items = d.ai.items || [];
        show();
      });
    }).catch(function () {
      if (mine !== run) return;
      if (misses > 20) fail('The Studio did not answer. Please try again.'); else again(misses + 1);
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#ai-proof button');
    if (!b) return;
    if (b.id === 'ai-go') { start(); return; }
    if (b.dataset.ai && KINDS[b.dataset.do]) { made[b.dataset.ai] = b.dataset.do; paint(); }
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'ai-consent') paint(); });

  window.RWAIProof = {
    show: show,
    // A new manuscript: nothing said about the old one holds.
    reset: function () {
      run++; items = []; made = {}; state = 'idle'; note = '';
      if ($('ai-consent')) $('ai-consent').checked = false;
      if ($('ai-proof')) $('ai-proof').hidden = true;
    },
    // Still waiting for the author's decision.
    open: function () {
      var gone = rewritten();
      return fits() ? items.filter(function (it) { return !made[it.id] && !gone[it.block_id]; }).length : 0;
    },
    apply: function (body) {
      if (!fits()) return;
      var fixes = items.filter(function (it) { return made[it.id] === 'change'; }).map(function (it) {
        return { block_id: it.block_id, start: it.start, original: it.original, replacement: it.replacement };
      });
      if (fixes.length) body.ai_fixes = fixes;
    },
    get: function () { return state === 'done' ? { items: items, made: made, note: note } : null; },
    set: function (d) {
      if (!d || !d.items) return;
      run++; state = 'done'; items = d.items; made = Object.assign({}, d.made); note = d.note || '';
      show();
    }
  };
})();
