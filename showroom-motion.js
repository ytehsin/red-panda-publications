/* Red Panda Publications — Showroom motion.
 * Adds movement to the Showroom without changing its layout: books rise in one after
 * another, float gently on the shelf, catch the light on hover, glide into place when a
 * genre is picked, and the book's page opens out and closes back. Load after showroom.js.
 * Nothing here runs for readers who ask their device for less motion.
 */
(function () {
  'use strict';
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduce || reduce.matches) return;

  const GRIDS = ['home-books-grid', 'full-books-grid'];
  const STEP = 90; // ms between neighbouring books

  // ── books rise in as they scroll into view ──
  const seen = new IntersectionObserver((entries) => {
    const batch = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    batch.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top ||
                         a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    batch.forEach((card, i) => {
      seen.unobserve(card);
      rise(card, i * STEP);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  function rise(card, delay) {
    card.style.setProperty('--rwm-delay', delay + 'ms');
    requestAnimationFrame(() => {
      card.classList.add('rwm-in');
      card.classList.remove('rwm-pre');
    });
    // once it has landed, hand hover back to the normal tilt and start the float
    setTimeout(() => {
      card.classList.remove('rwm-in');
      card.style.removeProperty('--rwm-delay');
      settle(card);
    }, delay + 1300);
  }

  function settle(card) {
    card.style.setProperty('--rwm-phase', (-Math.random() * 6).toFixed(2) + 's');
    card.classList.add('rwm-float');
  }

  function dress(card) {
    if (card.dataset.rwm) return;
    card.dataset.rwm = '1';
    const front = card.querySelector('.hc-front');
    if (front && !front.querySelector('.rwm-sheen')) {
      const s = document.createElement('span');
      s.className = 'rwm-sheen';
      front.appendChild(s);
    }
    card.addEventListener('pointerdown', () => card.classList.add('rwm-press'));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) =>
      card.addEventListener(ev, () => card.classList.remove('rwm-press')));
  }

  // A filter is moving cards; those cards are animated by flip() instead.
  let flipping = false;

  function prepare(grid) {
    grid.querySelectorAll('.book-card-wrap').forEach((card) => {
      if (card.dataset.rwm) return;
      dress(card);
      if (flipping) return;
      card.classList.add('rwm-pre');
      seen.observe(card);
    });
  }

  // ── genre filter: books leave, slide and arrive instead of jumping ──
  function rects(grid) {
    const m = new Map();
    grid.querySelectorAll('.book-card-wrap').forEach((c) => {
      if (c.style.display !== 'none') m.set(c.id, { el: c, r: c.getBoundingClientRect() });
    });
    return m;
  }

  function flip(gridId, run) {
    const grid = document.getElementById(gridId);
    if (!grid) return run();
    const before = rects(grid);
    // first drawing of the shelf: let the books rise in instead
    if (!before.size) return run();
    const host = grid.getBoundingClientRect();
    flipping = true;
    try { run(); prepare(grid); } finally { flipping = false; }
    const after = rects(grid);

    // leaving: a copy of the book fades and drops where it stood
    if (getComputedStyle(grid).position === 'static') grid.style.position = 'relative';
    before.forEach((b, id) => {
      if (after.has(id)) return;
      const g = b.el.cloneNode(true);
      g.removeAttribute('id');
      g.removeAttribute('onclick');
      g.classList.remove('rwm-pre', 'rwm-in', 'rwm-float', 'rwm-press');
      g.classList.add('rwm-ghost');
      Object.assign(g.style, {
        left: (b.r.left - host.left) + 'px', top: (b.r.top - host.top) + 'px',
        width: b.r.width + 'px', height: b.r.height + 'px',
      });
      grid.appendChild(g);
      requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('rwm-go')));
      setTimeout(() => g.remove(), 500);
    });

    let n = 0;
    after.forEach((a, id) => {
      const el = a.el;
      el.classList.remove('rwm-pre');
      seen.unobserve(el);
      const b = before.get(id);
      if (b) {
        // staying: slide from where it was
        const dx = b.r.left - a.r.left, dy = b.r.top - a.r.top;
        settle(el);
        if (!dx && !dy) return;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      } else {
        // arriving: grows in, a beat after the others have moved
        const d = 160 + (n++) * 70;
        el.animate([
          { opacity: 0, transform: 'translateY(26px) scale(0.9)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 620, delay: d, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
        setTimeout(() => settle(el), d + 620);
      }
    });
  }

  function wrapFilter(name, gridId) {
    const orig = window[name];
    if (typeof orig !== 'function' || orig.rwm) return;
    const w = function (genre) {
      const self = this, args = arguments;
      flip(gridId, () => orig.apply(self, args));
    };
    w.rwm = true;
    window[name] = w;
  }

  // ── the book's page closes back instead of vanishing ──
  function wrapClose() {
    const orig = window.closeMonograph;
    if (typeof orig !== 'function' || orig.rwm) return;
    const w = function () {
      const modal = document.getElementById('monograph-modal');
      if (!modal || modal.classList.contains('hidden') || modal.classList.contains('rwm-closing')) return orig.apply(this, arguments);
      const self = this, args = arguments;
      modal.classList.add('rwm-closing');
      setTimeout(() => { modal.classList.remove('rwm-closing'); orig.apply(self, args); }, 240);
    };
    w.rwm = true;
    window.closeMonograph = w;
  }

  // ── "The Showroom": each word slides up ──
  function dressTitle() {
    const h = document.querySelector('#showroom-sec h2');
    if (!h || h.querySelector('.rwm-word')) return;
    const parts = [];
    h.childNodes.forEach((n) => {
      if (n.nodeType === 3 && !n.textContent.trim()) return;
      parts.push(n);
    });
    if (!parts.length) return;
    parts.forEach((n) => {
      const outer = document.createElement('span');
      const inner = document.createElement('span');
      outer.className = 'rwm-word';
      n.replaceWith(outer);
      inner.appendChild(n);
      outer.appendChild(inner);
    });
    // keep the space between the words
    for (let i = 1; i < parts.length; i++) {
      const w = parts[i].parentNode.parentNode;
      w.before(document.createTextNode(' '));
    }
    titleSeen.observe(h);
  }
  const titleSeen = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      titleSeen.unobserve(e.target);
      requestAnimationFrame(() => e.target.classList.add('rwm-on'));
    });
  }, { threshold: 0.4 });

  function start() {
    wrapFilter('filterHomeShowroom', 'home-books-grid');
    wrapFilter('filterBooksView', 'full-books-grid');
    wrapClose();

    // the grids are re-drawn whenever the catalogue loads or changes: dress new books as they come
    GRIDS.forEach((id) => {
      const grid = document.getElementById(id);
      if (!grid) return;
      prepare(grid);
      new MutationObserver(() => prepare(grid)).observe(grid, { childList: true });
    });

    const h = document.querySelector('#showroom-sec h2');
    if (h) {
      dressTitle();
      new MutationObserver(() => dressTitle()).observe(h, { childList: true });
    }

    const hero = document.getElementById('hero-3d-mount');
    if (hero) {
      const dressHero = () => hero.querySelectorAll('.book-card-wrap').forEach(dress);
      dressHero();
      new MutationObserver(dressHero).observe(hero, { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
