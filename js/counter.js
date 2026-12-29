/* Counts visits, and clicks on the buttons that start an enquiry, with Umami (umami.is).
   Nothing is loaded or sent until WEBSITE_ID is filled in. The ID is public, not a password.

   Email and WhatsApp links are counted by themselves, as "Enquiry". For anything else:
     <a data-count="Payment" href="…">        counts a click under that name
     window.countEvent?.('Waiting list')      counts from a script, e.g. after a form is accepted

   To leave your own visits out, open the site once with ?dont-count in each browser you use.
   ?do-count turns it back on. */
(function () {
  'use strict';
  const WEBSITE_ID = '';

  // Only the real site is counted, not Vercel previews or a copy on someone's computer.
  const test = !location.hostname || /^(localhost|127\.0\.0\.1)$|\.vercel\.app$/.test(location.hostname);

  const asked = new URLSearchParams(location.search);
  try { // "umami.disabled" is the switch Umami itself looks for
    if (asked.has('dont-count')) localStorage.setItem('umami.disabled', '1');
    if (asked.has('do-count')) localStorage.removeItem('umami.disabled');
  } catch (e) { /* storage is blocked in this browser */ }

  if (!WEBSITE_ID || test) return;

  const s = document.createElement('script');
  s.src = 'https://cloud.umami.is/script.js';
  s.async = true;
  s.dataset.websiteId = WEBSITE_ID;
  document.head.append(s);

  // An ad blocker may stop Umami from loading; the site must work the same without it.
  window.countEvent = (name, data) => { if (window.umami) window.umami.track(name, data); };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href], [data-count]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    const how = /^mailto:/i.test(href) ? 'Email'
      : /^(https?:\/\/(wa\.me|(api|web)\.whatsapp\.com)\/|whatsapp:)/i.test(href) ? 'WhatsApp' : '';
    const name = a.dataset.count || (how && 'Enquiry');
    if (!name) return;
    const button = (a.textContent.trim() || a.getAttribute('aria-label') || '').slice(0, 80);
    window.countEvent(name, how ? { how, button } : { button });
  }, true);

  const foot = document.querySelector('.foot .cols');
  if (foot) {
    const p = document.createElement('p');
    p.className = 'fine';
    p.textContent = 'We count visits and button clicks with Umami, without cookies, to see which pages and posts bring people here.';
    foot.after(p);
  }
})();
