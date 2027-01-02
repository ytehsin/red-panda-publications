// Red Panda Studio — "sign before you start" gate for the Author Declaration agreement.
//
// Every Studio page loads author-agreement-text.js and then this file in <head>. Until the user
// has signed the current version in this browser, a full-screen form covers the page. It collects
// name, email, phone and address, one tick per declaration, and a typed-name signature.
//
// The signed record goes to the Studio engine (POST /api/declarations), which keeps it in
// private storage. If the engine is asleep or unreachable the record waits in this browser and
// is sent on the next visit. Only a small receipt (reference, name, date) stays in the browser
// once the engine has the record.
(function () {
  'use strict';
  var A = window.RP_AGREEMENT;
  if (!A) { console.error('author-agreement-text.js must load before author-agreement.js'); return; }

  function api() { return (window.RW_API || 'https://redworm-api.onrender.com').replace(/\/$/, ''); } // config.js may load later
  var KEY = 'rp_author_agreement';          // receipt: { version, id, name, signedAt, sent }
  var PENDING = 'rp_author_agreement_queue'; // full records still to be sent to the engine
  var READ_ONLY = !!document.currentScript && document.currentScript.dataset.mode === 'read';

  var DECLARATIONS = [
    ['ownership', 'I am the <b>sole copyright owner</b> of the book/content I use in the Studio, <b>or</b> I have obtained all necessary rights and written permissions, <b>or</b> the work is in the <b>public domain</b> in every country where I will publish it — and I am legally authorised to adapt, publish and reproduce it. <span class="rpa-ref">(Section 3)</span>'],
    ['responsibility', 'I am <b>responsible</b> for any copyright infringement, plagiarism, third-party claims and legal consequences arising from what I submit, and I will <b>indemnify</b> Red Panda Publications against any loss these cause. <span class="rpa-ref">(Sections 4 and 7)</span>'],
    ['no_ownership', 'I understand that Red Panda Publications <b>does not claim ownership</b> of my book, manuscript, title, content or cover design, and only uses them to provide the services I ask for. <span class="rpa-ref">(Section 5)</span>'],
    ['data_retention', 'I consent to Red Panda Publications securely <b>keeping</b> my details, contact information, book title, manuscript metadata, cover page, publication records and transaction details for business, legal, compliance, record-keeping and government/regulatory purposes, as explained in the data notice. <span class="rpa-ref">(Section 8)</span>'],
    ['contact', 'I consent to being <b>contacted</b> by email, phone, SMS, WhatsApp or post about legal notices, copyright disputes, verification and other legitimate matters. <span class="rpa-ref">(Section 9)</span>'],
    ['terms', 'I have read and <b>accept all the terms</b> of this agreement, including confidentiality, the limits on liability, arbitration in New Delhi and Indian law, before using the Studio. <span class="rpa-ref">(All sections)</span>'],
    ['adult', 'I am <b>18 years or older</b> and legally able to sign this agreement (and, if I am signing for someone else, I am authorised to bind them). <span class="rpa-ref">(Section 1.3)</span>']
  ];

  // ---------- storage helpers (storage can be unavailable; never let that break the page) ----------
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function save(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function receipt() { var r = load(KEY); return r && r.version === A.version ? r : null; }

  // ---------- small utilities ----------
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function normName(s) { return String(s || '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }

  function sha256(text) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    });
  }

  function newId() {
    var a = new Uint8Array(4);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; });
    var d = new Date();
    var ymd = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
    return 'RPD-' + ymd + '-' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').toUpperCase();
  }

  // ---------- sending records to the engine ----------
  function send(record) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = ctrl && setTimeout(function () { ctrl.abort(); }, 120000); // the free engine can take ~1 min to wake
    return fetch(api() + '/api/declarations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record), signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (t) clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function flush() {
    var q = load(PENDING) || [];
    if (!q.length) return;
    var rec = q[0];
    send(rec).then(function (res) {
      var rest = (load(PENDING) || []).filter(function (x) { return x.id !== rec.id; });
      save(PENDING, rest.length ? rest : null);
      var r = load(KEY);
      if (r && r.id === rec.id) { r.sent = true; r.serverTime = res && res.received_at; save(KEY, r); }
      if (rest.length) flush();
    }).catch(function () { /* stays queued; tried again on the next page load */ });
  }

  // ---------- signed copy for the user ----------
  function signedCopy(rec) {
    var d = rec.signer, a = d.address;
    var addr = [a.line1, a.line2, a.city, a.state, a.postal_code, a.country].filter(Boolean).map(esc).join(', ');
    var rows = [
      ['Reference', rec.id], ['Agreement version', rec.agreement_version], ['Text fingerprint (SHA-256)', rec.agreement_sha256 || '—'],
      ['Signed (your device time)', new Date(rec.signed_at).toString()], ['Full name', d.full_name],
      ['Signing as', d.capacity === 'self' ? 'Myself (author / rights-holder)' : 'On behalf of: ' + (d.on_behalf_of || '')],
      ['Email', d.email], ['Phone', d.phone]
    ].map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') +
      '<tr><th>Address</th><td>' + addr + '</td></tr>' +
      '<tr><th>Optional updates</th><td>' + (rec.consents.marketing ? 'Yes' : 'No') + '</td></tr>';
    var decl = DECLARATIONS.map(function (x) { return '<li>☑ ' + x[1] + '</li>'; }).join('');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Signed Author Declaration — ' + esc(rec.id) + '</title>' +
      '<style>body{font:15px/1.6 Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#1C1F24}h1{font-size:26px}h3{margin-top:28px}' +
      'table{border-collapse:collapse;width:100%;margin:16px 0}th,td{text-align:left;border-bottom:1px solid #ddd;padding:6px 8px;vertical-align:top}th{width:34%;color:#555;font-weight:normal}' +
      '.sig{font:italic 30px "Brush Script MT","Segoe Script",cursive;border-bottom:1px solid #333;display:inline-block;padding:0 12px}.rpa-short{color:#555;font-style:italic}.rpa-ref{color:#777}mark{background:#fff3b0}</style></head><body>' +
      '<h1>Author Declaration, Copyright Ownership &amp; Indemnity Agreement</h1><p>Red Panda Publications · signed copy for your records</p>' +
      '<table>' + rows + '</table><h3>Declarations made</h3><ul style="list-style:none;padding:0">' + decl + '</ul>' +
      '<p>Signature (typed): <span class="sig">' + esc(rec.signature) + '</span></p><hr>' + A.html + '</body></html>';
  }

  function download(rec) {
    var blob = new Blob([signedCopy(rec)], { type: 'text/html' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'Red-Panda-Author-Declaration-' + rec.id + '.html' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  // ---------- styles ----------
  var CSS = [
    '.rpa-wrap{position:fixed;inset:0;z-index:2147483000;background:#FFF3D6;overflow-y:auto;-webkit-overflow-scrolling:touch;font:14px/1.55 Inter,"Tiro Devanagari Hindi",system-ui,"Segoe UI",sans-serif;color:#1A1A2E}',
    '.rpa-wrap *{box-sizing:border-box}',
    '.rpa-brand{max-width:820px;margin:0 auto;padding:20px 0 0;color:#3A1206;font-size:16px;font-weight:800;letter-spacing:-.02em}',
    '.rpa-card{max-width:820px;margin:18px auto 60px;background:#fff;border-radius:22px;padding:clamp(20px,4vw,38px);box-shadow:0 16px 40px rgba(58,18,6,.1)}',
    '@media(max-width:860px){.rpa-brand{padding:18px 20px 0}.rpa-card{margin:16px 0 0;border-radius:22px 22px 0 0}}',
    '.rpa-card h2{font-size:clamp(25px,3vw,32px);font-weight:800;line-height:1.12;letter-spacing:-.03em;margin:0 0 8px;text-wrap:balance}',
    '.rpa-sub{color:#665241;margin:0 0 18px}',
    '.rpa-sum{background:#FBE9A6;border-radius:14px;padding:16px 20px;margin:0 0 18px}.rpa-sum ul{margin:6px 0 0;padding-left:20px;list-style:disc}.rpa-sum li{margin:4px 0}',
    '.rpa-doc{border-radius:14px;background:#FFF6E0;max-height:46vh;overflow-y:auto;padding:6px 20px 14px}',
    '.rpa-doc:focus-visible{outline:3px solid #2A1208;outline-offset:2px}',
    '.rpa-doc h3{font-size:15px;margin:20px 0 4px}.rpa-doc p{margin:6px 0}.rpa-doc ol{margin:6px 0;padding-left:24px;list-style:revert}.rpa-doc li{margin:4px 0}',
    '.rpa-short{color:#12406B;font-weight:600}.rpa-lead{margin-top:14px!important}',
    'mark.rpa-fill{background:#FFF1C9;padding:0 3px;border-radius:4px}',
    '.rpa-tools{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13px;color:#665241;margin:10px 2px 22px}.rpa-tools a{color:#12406B;font-weight:600}',
    '.rpa-sec{font-weight:800;font-size:18px;letter-spacing:-.025em;margin:30px 0 12px}',
    '.rpa-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:640px){.rpa-grid{grid-template-columns:1fr}}.rpa-full{grid-column:1/-1}',
    '.rpa-f label{display:block;font-weight:700;margin-bottom:6px}.rpa-f label i{font-weight:400;color:#665241;font-style:normal}',
    '.rpa-f input,.rpa-f select{width:100%;min-height:46px;padding:10px 13px;border:2px solid #E6D7B8;border-radius:12px;background:#fff;font:inherit;color:inherit}',
    '.rpa-f input:focus,.rpa-f select:focus{outline:0;border-color:#2A1208;box-shadow:0 0 0 3px #FBE48C}',
    '.rpa-f .rpa-bad{border-color:#B3261E;background:#FFF6F5}.rpa-err{color:#B3261E;font-size:13px;font-weight:600;margin-top:3px}',
    '.rpa-ticks label{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:2px solid #E6D7B8;border-radius:12px;margin:8px 0;cursor:pointer;line-height:1.5}',
    '.rpa-ticks label:hover{border-color:#2A1208}.rpa-ticks label:has(input:checked){border-color:#2A1208;background:#FFF6E0}',
    '.rpa-ticks input{margin-top:2px;width:18px;height:18px;flex:none;accent-color:#2A1208}.rpa-ref{color:#665241;font-size:13px}',
    '.rpa-ticks label.rpa-opt{border-style:dashed}',
    '.rpa-ticks label.rpa-missing{border-color:#B3261E;background:#FFF6F5}',
    '.rpa-sig input{font:italic 28px "Brush Script MT","Segoe Script","Snell Roundhand",cursive;padding:8px 14px}',
    '.rpa-sigline{font-size:13px;color:#665241;margin-top:6px}',
    '.rpa-actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:24px}',
    '.rpa-btn{min-height:46px;border:0;border-radius:10px;padding:10px 22px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;background:#2A1208;color:#fff;transition:transform .25s cubic-bezier(.2,1.5,.4,1)}',
    '.rpa-btn:hover:not([disabled]){transform:translateY(-2px) scale(1.02)}.rpa-btn:focus-visible{outline:3px solid #FF6B47;outline-offset:3px}.rpa-btn[disabled]{opacity:.55;cursor:default}',
    '.rpa-btn.rpa-ghost{background:transparent;color:#2A1208;box-shadow:inset 0 0 0 2px currentColor}',
    '.rpa-msg{font-weight:600;color:#B3261E}',
    '.rpa-ok{text-align:center;padding:18px 0}.rpa-ok .rpa-tick{width:58px;height:58px;border-radius:50%;background:#1F5B3A;color:#fff;display:grid;place-items:center;font-size:28px;margin:0 auto 14px}',
    '.rpa-refno{font-weight:700;background:#FFF6E0;border-radius:8px;padding:4px 10px;overflow-wrap:anywhere}',
    '@media(prefers-reduced-motion:reduce){.rpa-btn{transition:none}}',
    'html.rpa-lock,html.rpa-lock body{overflow:hidden!important}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('rpa-css')) return;
    var s = el('style', { id: 'rpa-css' }); s.textContent = CSS; (document.head || document.documentElement).appendChild(s);
  }

  // ---------- the gate ----------
  function field(id, label, attrs, cls) {
    var a = Object.keys(attrs || {}).map(function (k) { return k + '="' + esc(attrs[k]) + '"'; }).join(' ');
    return '<div class="rpa-f ' + (cls || '') + '"><label for="rpa-' + id + '">' + label + '</label><input id="rpa-' + id + '" ' + a + '><div class="rpa-err" id="rpa-' + id + '-err"></div></div>';
  }

  function buildGate() {
    injectCss();
    var wrap = el('div', { class: 'rpa-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rpa-title' });
    var ticks = DECLARATIONS.map(function (d, i) {
      return '<label id="rpa-l-' + d[0] + '"><input type="checkbox" data-k="' + d[0] + '"><span><b>' + (i + 1) + '.</b> ' + d[1] + '</span></label>';
    }).join('') +
      '<label class="rpa-opt"><input type="checkbox" id="rpa-marketing"><span><b>Optional.</b> Send me occasional news and offers from Red Panda Publications. I can stop these at any time. (Not needed to use the Studio.)</span></label>';

    wrap.innerHTML =
      '<div class="rpa-brand">Red Panda Studio</div><div class="rpa-card">' +
      '<div id="rpa-form-view">' +
      '<h2 id="rpa-title">Before you start: Author Declaration</h2>' +
      '<p class="rpa-sub">Author Declaration, Copyright Ownership &amp; Indemnity Agreement · version ' + esc(A.version) + '. Please read it, fill in your details and sign by typing your name. It takes about two minutes, once per browser.</p>' +
      '<div class="rpa-sum"><b>What you are agreeing to, in short</b><ul>' +
      '<li>Your book is <b>yours</b> — Red Panda does not claim ownership of it or its cover.</li>' +
      '<li>You confirm you <b>own the rights</b>, have permission, or the work is in the public domain.</li>' +
      '<li>You are <b>responsible</b> for copyright, plagiarism and other legal claims about what you upload.</li>' +
      '<li>We <b>keep</b> your details and book records securely for legal and business records, and may <b>contact</b> you about legal or verification matters.</li></ul></div>' +
      '<div class="rpa-doc" id="rpa-doc" tabindex="0" aria-label="Full agreement text">' + A.html + '</div>' +
      '<div class="rpa-tools"><span id="rpa-readstate">Scroll to read the full agreement.</span><a href="author-agreement.html" target="_blank" rel="noopener">Open the full agreement in a new tab ↗</a></div>' +

      '<div class="rpa-sec">1 · Your details</div>' +
      '<div class="rpa-grid">' +
      field('name', 'Full legal name', { autocomplete: 'name', maxlength: 120, required: 'required' }) +
      '<div class="rpa-f"><label for="rpa-capacity">Signing as</label><select id="rpa-capacity"><option value="self">Myself — the author / rights-holder</option><option value="behalf">On behalf of someone else (publisher, estate, company…)</option></select></div>' +
      field('behalf', 'Name of the person or organisation you represent', { maxlength: 160 }, 'rpa-full rpa-behalf') +
      field('email', 'Email address', { type: 'email', autocomplete: 'email', maxlength: 160, required: 'required', inputmode: 'email' }) +
      field('phone', 'Phone number <i>(with country code)</i>', { type: 'tel', autocomplete: 'tel', maxlength: 24, required: 'required', placeholder: '+91 98765 43210' }) +
      field('line1', 'Address line 1', { autocomplete: 'address-line1', maxlength: 160, required: 'required' }, 'rpa-full') +
      field('line2', 'Address line 2 <i>(optional)</i>', { autocomplete: 'address-line2', maxlength: 160 }, 'rpa-full') +
      field('city', 'City / town', { autocomplete: 'address-level2', maxlength: 80, required: 'required' }) +
      field('state', 'State / region', { autocomplete: 'address-level1', maxlength: 80, required: 'required' }) +
      field('postal', 'PIN / postal code', { autocomplete: 'postal-code', maxlength: 12, required: 'required' }) +
      field('country', 'Country', { autocomplete: 'country-name', maxlength: 60, required: 'required', value: 'India' }) +
      '</div>' +

      '<div class="rpa-sec">2 · Your declarations</div><div class="rpa-ticks" id="rpa-ticks">' + ticks + '</div>' +

      '<div class="rpa-sec">3 · Sign</div>' +
      '<div class="rpa-f rpa-sig"><label for="rpa-sig">Type your full name exactly as above to sign</label><input id="rpa-sig" autocomplete="off" spellcheck="false" maxlength="120"><div class="rpa-err" id="rpa-sig-err"></div>' +
      '<div class="rpa-sigline" id="rpa-sigline">Date: ' + esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })) + ' · Your typed name is your electronic signature and is legally binding.</div></div>' +

      '<div class="rpa-actions"><button class="rpa-btn" id="rpa-sign" type="button">I agree and sign</button>' +
      '<button class="rpa-btn rpa-ghost" id="rpa-leave" type="button">Not now</button><span class="rpa-msg" id="rpa-msg" role="alert"></span></div>' +
      '</div>' +
      '<div id="rpa-done-view" hidden></div>' +
      '</div>';

    document.documentElement.classList.add('rpa-lock');
    document.body.appendChild(wrap);
    wire(wrap);
    if (window.RPTrap) RPTrap(wrap);
    var first = wrap.querySelector('#rpa-doc'); if (first) first.focus({ preventScroll: true });
  }

  function wire(wrap) {
    function $(id) { return wrap.querySelector('#rpa-' + id); }
    var readToEnd = false, opened = Date.now();
    var doc = $('doc');
    doc.addEventListener('scroll', function () {
      if (!readToEnd && doc.scrollTop + doc.clientHeight >= doc.scrollHeight - 30) {
        readToEnd = true; $('readstate').textContent = '✓ You have reached the end of the agreement.';
      }
    });

    function syncBehalf() { wrap.querySelector('.rpa-behalf').style.display = $('capacity').value === 'behalf' ? '' : 'none'; }
    $('capacity').addEventListener('change', syncBehalf); syncBehalf();

    function setErr(id, msg) {
      var inp = $(id), e = $(id + '-err');
      if (inp) inp.classList.toggle('rpa-bad', !!msg);
      if (e) e.textContent = msg || '';
      return !msg;
    }

    function validate(show) {
      var v = function (id) { return ($(id).value || '').trim(); };
      var ok = true, errs = {};
      var name = v('name');
      if (name.length < 3 || !/\s/.test(name) && name.length < 4) errs.name = 'Please enter your full legal name.';
      if ($('capacity').value === 'behalf' && v('behalf').length < 2) errs.behalf = 'Please name who you are signing for.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) errs.email = 'Please enter a valid email address.';
      var p = digits(v('phone'));
      if (p.length < 8 || p.length > 15) errs.phone = 'Please enter a valid phone number, with country code.';
      if (v('line1').length < 3) errs.line1 = 'Please enter your address.';
      if (v('city').length < 2) errs.city = 'Required.';
      if (v('state').length < 2) errs.state = 'Required.';
      if (v('country').length < 2) errs.country = 'Required.';
      if (/^india$/i.test(v('country')) ? !/^\d{6}$/.test(v('postal').replace(/\s/g, '')) : v('postal').length < 2)
        errs.postal = /^india$/i.test(v('country')) ? 'Indian PIN codes have 6 digits.' : 'Required.';
      var sig = v('sig');
      if (!sig) errs.sig = 'Type your full name to sign.';
      else if (normName(sig) !== normName(name)) errs.sig = 'Your signature must match your full legal name above.';
      ['name', 'behalf', 'email', 'phone', 'line1', 'city', 'state', 'postal', 'country', 'sig'].forEach(function (id) {
        if (errs[id]) ok = false;
        if (show || !errs[id]) setErr(id, show ? errs[id] : '');
      });
      var missing = DECLARATIONS.filter(function (d) { return !wrap.querySelector('input[data-k="' + d[0] + '"]').checked; });
      DECLARATIONS.forEach(function (d) {
        var unticked = missing.indexOf(d) >= 0;
        wrap.querySelector('#rpa-l-' + d[0]).classList.toggle('rpa-missing', show && unticked);
      });
      if (missing.length) ok = false;
      return { ok: ok, missing: missing.length, firstBad: Object.keys(errs)[0] };
    }

    wrap.addEventListener('input', function () { validate(false); $('msg').textContent = ''; });
    wrap.addEventListener('change', function (e) {
      if (e.target.dataset && e.target.dataset.k && e.target.checked) e.target.closest('label').classList.remove('rpa-missing');
    });

    $('leave').addEventListener('click', function () {
      if (confirm('You need to accept the Author Declaration to use Red Panda Studio. Leave the Studio?')) location.href = '../index.html';
    });

    $('sign').addEventListener('click', function () {
      var r = validate(true);
      if (!r.ok) {
        $('msg').textContent = r.firstBad ? 'Please check the highlighted details.' : 'Please tick all ' + DECLARATIONS.length + ' declarations to continue.';
        var target = r.firstBad ? $(r.firstBad) : wrap.querySelector('.rpa-missing');
        if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (target.focus) target.focus({ preventScroll: true }); }
        return;
      }
      var btn = $('sign'); btn.disabled = true; btn.textContent = 'Signing…';
      var v = function (id) { return ($(id).value || '').trim(); };
      var consents = {};
      DECLARATIONS.forEach(function (d) { consents[d[0]] = true; });
      consents.marketing = $('marketing').checked;
      sha256(A.html).then(function (hash) {
        var rec = {
          id: newId(),
          agreement_version: A.version,
          agreement_sha256: hash,
          agreement_html: A.html,
          signer: {
            full_name: v('name'), capacity: $('capacity').value, on_behalf_of: $('capacity').value === 'behalf' ? v('behalf') : '',
            email: v('email').toLowerCase(), phone: v('phone'),
            address: { line1: v('line1'), line2: v('line2'), city: v('city'), state: v('state'), postal_code: v('postal'), country: v('country') }
          },
          consents: consents,
          declarations_shown: DECLARATIONS.map(function (d) { return { key: d[0], text: d[1].replace(/<[^>]+>/g, '') }; }),
          signature: v('sig'),
          signature_method: 'typed-name',
          signed_at: new Date().toISOString(),
          timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '',
          read_to_end: readToEnd,
          seconds_on_form: Math.round((Date.now() - opened) / 1000),
          page: location.pathname,
          user_agent: navigator.userAgent
        };
        var q = load(PENDING) || []; q.push(rec); save(PENDING, q);
        save(KEY, { version: A.version, id: rec.id, name: rec.signer.full_name, signedAt: rec.signed_at, sent: false });
        flush();
        showDone(wrap, rec);
      });
    });
  }

  function showDone(wrap, rec) {
    var view = wrap.querySelector('#rpa-done-view');
    wrap.querySelector('#rpa-form-view').hidden = true;
    view.hidden = false;
    view.innerHTML = '<div class="rpa-ok"><div class="rpa-tick">✓</div><h2>Thank you, ' + esc(rec.signer.full_name.split(' ')[0]) + '</h2>' +
      '<p class="rpa-sub">You have signed the Author Declaration (version ' + esc(A.version) + ').<br>Your reference number is <span class="rpa-refno">' + esc(rec.id) + '</span></p>' +
      '<p class="rpa-sub" style="font-size:13.5px">Please download and keep a copy for your records.</p>' +
      '<div class="rpa-actions" style="justify-content:center"><button class="rpa-btn rpa-ghost" type="button" id="rpa-dl">Download my signed copy</button>' +
      '<button class="rpa-btn" type="button" id="rpa-go">Continue to the Studio</button></div></div>';
    wrap.scrollTop = 0;
    view.querySelector('#rpa-dl').addEventListener('click', function () { download(rec); });
    view.querySelector('#rpa-go').addEventListener('click', function () {
      wrap.remove(); document.documentElement.classList.remove('rpa-lock');
    });
    view.querySelector('#rpa-go').focus();
  }

  // ---------- read-only page (author-agreement.html) ----------
  function buildReader() {
    injectCss();
    var mount = document.getElementById('rpa-reader');
    if (!mount) return;
    var r = receipt();
    mount.innerHTML =
      '<p class="rpa-sub">Version ' + esc(A.version) + (r ? ' · <b style="color:#17603A">✓ Signed in this browser by ' + esc(r.name) + ' on ' + esc(new Date(r.signedAt).toLocaleDateString()) + '</b> (reference <span class="rpa-refno">' + esc(r.id) + '</span>)' : '') + '</p>' +
      '<div class="rpa-doc" style="max-height:none">' + A.html + '</div>' +
      '<div class="rpa-tools"><span>Questions? See section 8.8 and section 6.3.</span><a href="#" onclick="window.print();return false">Print or save as PDF</a></div>';
  }

  window.RPAuthorAgreement = { receipt: receipt, flush: flush, version: A.version };

  function start() {
    setTimeout(flush, 1500); // after the page's own config.js has run
    if (READ_ONLY) { buildReader(); return; }
    if (!receipt() && !window.RP_OWNER) buildGate();  // the owner, from the admin panel, signs nothing
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
