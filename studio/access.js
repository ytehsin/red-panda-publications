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
  var KEY = 'rw_pass';
  // Opened from the admin panel on the owner login: no confirmation screens in this tab.
  try {
    var pass0 = localStorage.getItem(KEY) || '';
    if (/[?&]from=admin\b/.test(location.search) && pass0.indexOf('admin.') === 0) sessionStorage.setItem('rp_owner', '1');
    if (pass0.indexOf('admin.') !== 0) sessionStorage.removeItem('rp_owner');
  } catch (e) {}
  window.RP_OWNER = (function () { try { return sessionStorage.getItem('rp_owner') === '1'; } catch (e) { return false; } })();          // the key make.html already uses, so one code serves both

  var Access = {
    pass: function () {
      try { return localStorage.getItem(KEY); } catch (e) { return null; }
    },
    store: function (p) {
      try { localStorage.setItem(KEY, p); } catch (e) {}
    },
    clear: function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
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
          if (r.ok && d.pass) { self.store(d.pass); return null; }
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
})();
