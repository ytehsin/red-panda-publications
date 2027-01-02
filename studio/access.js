/* Red Panda Studio — shared access gate.
 *
 * Every studio page except the gate itself loads this. It verifies the saved pass
 * with the engine and sends anyone without a valid one back to /studio/.
 *
 * The engine is the real lock: it checks the pass again on every call, so nothing
 * can be uploaded, made or downloaded without one. This script is the front door —
 * it keeps the beta private and stops people wandering in, and it deliberately
 * fails open when the engine cannot be reached, so a sleeping server never locks
 * an author out of a page the engine would have let them use.
 */
(function () {
  var API = window.RW_API || 'https://redworm-api.onrender.com';
  /* Two sign-ins, kept apart: an author's code and the owner's login. Drafts are saved under
   * the one in use, so neither may ever stand in for the other. The owner's is used only in a
   * tab opened from the admin panel (?from=admin); everywhere else the Studio asks for a code. */
  var KEY = 'rw_pass', END = 'rw_code_end', OWNER = 'rw_owner', TAB = 'rp_owner';
  try {
    var old = localStorage.getItem(KEY) || '';
    if (old.indexOf('admin.') === 0) {     // they used to share one place
      if (!localStorage.getItem(OWNER)) localStorage.setItem(OWNER, old);
      localStorage.removeItem(KEY);
    }
    if (/[?&]from=admin\b/.test(location.search)) sessionStorage.setItem(TAB, '1');
    if (!localStorage.getItem(OWNER)) sessionStorage.removeItem(TAB);
  } catch (e) {}
  function owner() { try { return sessionStorage.getItem(TAB) === '1'; } catch (e) { return false; } }
  window.RP_OWNER = owner();     // from the admin panel: no confirmation screens in this tab

  var Access = {
    pass: function () {
      try { return localStorage.getItem(owner() ? OWNER : KEY); } catch (e) { return null; }
    },
    store: function (p, code) {
      try {
        localStorage.setItem(KEY, p);
        localStorage.setItem(END, String(code || '').replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase());
        sessionStorage.removeItem(TAB);
      } catch (e) {}
      window.RP_OWNER = false;
    },
    /* Forget the sign-in this tab uses. */
    clear: function () {
      try {
        if (owner()) localStorage.removeItem(OWNER);
        else { localStorage.removeItem(KEY); localStorage.removeItem(END); }
      } catch (e) {}
      this.leaveOwner();
    },
    /* The owner wants to use a code in this tab; the admin panel stays logged in. */
    leaveOwner: function () {
      try { sessionStorage.removeItem(TAB); } catch (e) {}
      window.RP_OWNER = false;
    },
    owner: owner,
    /* Is the owner logged in on this browser, whichever sign-in this tab uses? */
    ownerHere: function () { try { return !!localStorage.getItem(OWNER); } catch (e) { return false; } },
    /* What to call the sign-in in use. */
    label: function () {
      if (owner()) return 'your owner login';
      var end = ''; try { end = localStorage.getItem(END) || ''; } catch (e) {}
      return end ? 'the access code ending ' + end : 'your access code';
    },

    /* true = valid, false = rejected, null = could not tell (engine asleep or offline) */
    check: function () {
      var p = this.pass();
      if (!p) return Promise.resolve(false);
      return fetch(API + '/api/access/check', { headers: { Authorization: 'Bearer ' + p } })
        .then(function (r) {
          if (r.status === 401 || r.status === 403) return false;
          return r.ok ? true : null;
        })
        .catch(function () { return null; });
    },

    /* Resolves with null on success, or a message to show the author. */
    redeem: function (code) {
      var self = this;
      return fetch(API + '/api/access/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: String(code || '').trim() })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.ok && d.pass) { self.store(d.pass, code); return null; }
          return d.detail || 'That code wasn’t accepted. Check it and try again.';
        });
      }).catch(function () {
        return 'Could not reach the studio. Check your connection and try again.';
      });
    },

    /* Guard a page. Hides it until the answer is known, then shows it or leaves. */
    guard: function (gateUrl) {
      var root = document.documentElement;
      root.style.visibility = 'hidden';
      var shown = false;
      function reveal() { if (!shown) { shown = true; root.style.visibility = ''; } }
      // Never leave a blank page behind, whatever happens.
      var failsafe = setTimeout(reveal, 6000);

      this.check().then(function (ok) {
        clearTimeout(failsafe);
        if (ok === false) {
          Access.clear();
          location.replace(gateUrl || 'index.html');
          return;
        }
        reveal();   // true, or null when the engine could not be reached
      });
    }
  };

  window.RPAccess = Access;

  /* The engine sleeps when nobody uses it and takes about a minute to wake. With a pass, the
   * page's own check wakes it. Without one, wake it while the author types their code. */
  if (!Access.pass()) fetch(API + '/api/health').catch(function () {});

  /* What this tab's book is. Two tabs can hold two books, so each tab keeps its own answers;
   * the browser's copy of the first three only starts off a new tab. */
  var SHARED = ['rp_type', 'rp_subtype', 'rp_language'], MINE = SHARED.concat('rp_title', 'rp_author');
  window.RPKeep = {
    get: function (k) {
      try {
        var v = MINE.indexOf(k) >= 0 ? sessionStorage.getItem(k) : null;
        return v !== null ? v : MINE.indexOf(k) > 2 ? '' : localStorage.getItem(k) || '';
      } catch (e) { return ''; }
    },
    set: function (k, v) {     // an empty value forgets it
      try {
        sessionStorage.setItem(k, v || '');
        if (SHARED.indexOf(k) < 0) return;
        if (v) localStorage.setItem(k, v); else localStorage.removeItem(k);
      } catch (e) {}
    }
  };
  // From here on this tab keeps what it started with, whatever another tab chooses.
  SHARED.forEach(function (k) { try { var v = localStorage.getItem(k); if (v && sessionStorage.getItem(k) === null) sessionStorage.setItem(k, v); } catch (e) {} });
  try { localStorage.removeItem('rp_title'); localStorage.removeItem('rp_author'); } catch (e) {}   // once shared by every tab

  /* Keep the Tab key inside a window that covers the page, for as long as it is open. */
  window.RPTrap = function (box) {
    document.addEventListener('keydown', function onTab(e) {
      if (!box.isConnected) { document.removeEventListener('keydown', onTab, true); return; }
      if (e.key !== 'Tab' || document.querySelector('dialog[open]')) return;
      var can = Array.prototype.filter.call(
        box.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'),
        function (x) { return !x.disabled && x.tabIndex >= 0 && x.getClientRects().length; });
      if (!can.length) return;
      var first = can[0], last = can[can.length - 1], at = document.activeElement, inside = box.contains(at) && at !== box;
      if (e.shiftKey ? !inside || at === first : !inside || at === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    }, true);
  };
})();
