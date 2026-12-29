/* Behaviour of the homepage, the showroom and the Studio page. Each part runs only on the page
   that has its markup, and every page can be read without this script. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, props, kids) {
    const n = Object.assign(document.createElement(tag), props);
    (kids || []).forEach((k) => n.append(k));
    return n;
  }
  function tint(node, bg, fg) {
    node.style.setProperty('--bg', bg);
    node.style.setProperty('--fg', fg);
  }
  const press = (nodes, i) => nodes.forEach((n, j) => n.setAttribute('aria-pressed', String(j === i)));
  const light = (nodes, i) => nodes.forEach((n, j) => n.classList.toggle('on', j === i));

  /* ── Movement: one switch for everything that moves by itself ── */
  let playing = !calm.matches;
  const watchers = [];
  function setPlaying(on) {
    playing = on;
    document.body.classList.toggle('paused', !on);
    watchers.forEach((f) => f(on));
  }
  calm.addEventListener('change', () => setPlaying(!calm.matches));
  function every(ms, tick) {
    setInterval(() => { if (playing && !document.hidden) tick(); }, ms);
  }
  function playButton(b, on, off) {
    const show = () => { b.textContent = playing ? on : off; };
    b.addEventListener('click', () => setPlaying(!playing));
    watchers.push(show);
    show();
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      if (!playing || calm.matches) return;
      e.target.animate(
        [{ opacity: 0, transform: 'translateY(56px) scale(.97)' }, { opacity: 1, transform: 'none' }],
        { duration: 850, delay: Number(e.target.dataset.in) || 0, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
    }));
    $$('[data-in]').forEach((n) => io.observe(n));
  }

  $$('.tl').forEach((n) => {
    n.addEventListener('mousemove', (e) => {
      if (calm.matches) return;
      const r = n.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      n.style.transform = `perspective(900px) rotateY(${x * 22}deg) rotateX(${-y * 16}deg) scale(1.03)`;
    });
    n.addEventListener('mouseleave', () => { n.style.transform = ''; });
  });

  /* ── Books: those published from the Studio first, then the samples ── */
  // The old samples, by slug, date and title. The Studio gives Hindi titles the slug "book", and
  // publishing under a used slug keeps the old date, so slug and date alone would hide a real book.
  const OLD_SAMPLES = ['jekyll-and-hyde|2026-11-14|The Strange Case of Dr. Jekyll and Mr. Hyde',
    'the-salt-roads|2026-11-20|The Salt Roads', 'the-star|2026-11-23|The Star', 'book|2026-11-29|आँसू'];
  // Genres are typed freely in the admin panel. One that fits no filter shows under All only.
  function kindOf(genre) {
    const g = (genre || '').toLowerCase();
    if (/translat/.test(g)) return 'translations';
    if (/classic/.test(g)) return 'classics';
    if (/poe|ghazal|nazm|kavita|shayari|verse/.test(g)) return 'poetry';
    if (/essay|non-?\s?fiction|memoir|biograph|guide|academic/.test(g)) return 'essays';
    if (/fiction|novel|stor(y|ies)/.test(g)) return 'fiction';
    return '';
  }
  const FORMATS = { hardcover: 'Hardcover', paperback: 'Paperback', ebook: 'Ebook' };
  const priceOf = (b) => (b.editions || []).filter((e) => e.available !== false && e.price_inr && FORMATS[e.format])
    .map((e) => FORMATS[e.format] + ' ₹' + e.price_inr.toLocaleString('en-IN')).join(' · ');
  function textOn(hex) { // black or white, whichever is easier to read on this colour
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#1A1A2E' : '#ffffff';
  }
  const COLOURS = [['#5B35E0', '#ffffff'], ['#1F5B3A', '#ffffff'], ['#F6D34B', '#3A1206'], ['#12406B', '#ffffff'], ['#F7B7C8', '#4A0A2B']];
  const SCRIPTS = { hi: 'deva', ur: 'nasta' };

  const homeSlug = ((window.SHOWROOM_CONFIG || {}).layout || {}).featured_slug;
  const published = (window.SHOWROOM_BOOKS || [])
    .filter((b) => b.status === 'published' && !OLD_SAMPLES.includes([b.slug, b.published_on, b.title].join('|')) && b.look && b.look.cover_image)
    .sort((a, b) => (b.sort_weight || 0) - (a.sort_weight || 0))
    .map((b, i) => ({
      title: b.title,
      author: (b.credits || []).map((c) => c.name).join(', '),
      about: b.genre,
      kind: kindOf(b.genre),
      price: priceOf(b),
      home: b.slug === homeSlug,
      spine: b.look.spine_cloth || '#1A1A2E',
      spineText: textOn(b.look.spine_cloth || '#1A1A2E'),
      tall: [1, 0.95, 0.98, 0.93][i % 4],
      src: /^(https?:)?\//.test(b.look.cover_image) ? b.look.cover_image : '/' + b.look.cover_image,
      synopsis: b.synopsis || '',
      script: SCRIPTS[(b.languages || [])[0]],
      bg: COLOURS[i % COLOURS.length][0],
      fg: COLOURS[i % COLOURS.length][1]
    }));
  const samples = (window.SAMPLE_BOOKS || []).map((b) => ({ ...b, src: '/img/site/' + b.cover + '.webp' }));

  /* ── Homepage: the shelf. The book ticked "homepage" in the admin panel stands first and open ── */
  const shelf = $('#shelf');
  const onShelf = published.filter((b) => b.home).concat(published.filter((b) => !b.home), samples).slice(0, 11);
  if (shelf && onShelf.length) {
    const hero = $('.hero');
    const nodes = onShelf.map((b, i) => {
      const spine = el('span', { className: 'spine' }, [
        el('span', { textContent: b.title, className: b.script || '' }), el('small', { textContent: document.documentElement.dataset.mark || '' })]);
      spine.style.background = b.spine;
      spine.style.color = b.spineText;
      const n = el('button', { type: 'button', className: 'bk' }, [
        el('span', { className: 'body' }, [spine, el('img', { src: b.src, alt: '', width: 640, height: 990 })])]);
      n.style.setProperty('--k', b.tall);
      n.setAttribute('aria-label', b.title + ', ' + b.author);
      n.addEventListener('click', () => { chosen = true; show(i); });
      return n;
    });
    let now = 0, chosen = false, held = false;
    const show = (i) => { now = i; press(nodes, i); tint(hero, onShelf[i].bg, onShelf[i].fg); };
    shelf.append(...nodes);
    show(0);
    shelf.addEventListener('mouseenter', () => { held = true; });
    shelf.addEventListener('mouseleave', () => { held = false; });
    watchers.push(() => { chosen = false; });
    every(3400, () => {
      if (chosen || held) return;
      show((now + 1) % nodes.filter((n) => n.offsetWidth).length); // phones show fewer books
    });
  }

  /* ── Homepage: the painting strip runs in a loop, so it needs a second copy ── */
  const strip = $('.marquee');
  if (strip) {
    Array.from(strip.children).forEach((f) => {
      const copy = f.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      $('img', copy).alt = '';
      strip.append(copy);
    });
    playButton($('#play'), 'Pause movement', 'Start movement');
  }

  /* ── Homepage: what we publish ── */
  const list = $('.list');
  if (list) {
    const kinds = $$('.kind', list), pics = $$('.arch img', list);
    let now = 0, chosen = false;
    const show = (i) => {
      now = i; press(kinds, i); light(pics, i);
      tint(list, kinds[i].dataset.bg, kinds[i].dataset.fg);
    };
    kinds.forEach((k, i) => ['click', 'mouseenter', 'focus'].forEach((ev) =>
      k.addEventListener(ev, () => { chosen = true; show(i); })));
    watchers.push(() => { chosen = false; });
    every(6800, () => { if (!chosen) show((now + 1) % kinds.length); });
  }

  /* ── Homepage: the couplets, and the slow drift of the court painting ── */
  const verses = $$('.verses blockquote');
  if (verses.length) {
    let now = 0;
    every(6800, () => { now = (now + 1) % verses.length; light(verses, now); });
  }
  const court = $('.court img');
  if (court) {
    let due = false;
    addEventListener('scroll', () => {
      if (due || !playing) return;
      due = true;
      requestAnimationFrame(() => {
        due = false;
        const r = court.parentNode.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        court.style.transform = `translateY(${((r.top + r.height / 2) / innerHeight - 0.5) * -11}%)`;
      });
    }, { passive: true });
  }

  /* ── Showroom ── */
  const grid = $('#books');
  if (grid) {
    const books = published.concat(samples), top = $('.show'), stage = $('.stage');
    const pics = books.map((b) => el('img', { className: 'fade', alt: '' }));
    stage.append(...pics);
    let now = 0;
    const load = (i) => { if (!pics[i].src) pics[i].src = books[i].src; };
    const show = (i) => {
      const b = books[i];
      now = i;
      load(i);
      load((i + 1) % books.length); // so the next change doesn't flash
      light(pics, i);
      tint(top, b.bg, b.fg);
      $('.now .t').textContent = b.title;
      $('.now .t').className = 't ' + (b.script || '');
      $('.now .a').textContent = [b.author, b.about, b.price].filter(Boolean).join(' · ');
      $('.now .s').textContent = b.synopsis || '';
      $('.now .s').hidden = !b.synopsis;
    };
    const cards = books.map((b, i) => {
      const n = el('button', { type: 'button', className: 'bcard' }, [
        el('img', { src: b.src, alt: '', loading: 'lazy', width: 640, height: 990 }),
        el('span', { className: 't ' + (b.script || ''), textContent: b.title }),
        el('span', { textContent: b.author }), el('span', { textContent: b.price || b.about })]);
      n.setAttribute('aria-label', 'Show ' + b.title + ', ' + b.author);
      n.addEventListener('click', () => {
        setPlaying(false);
        show(i);
        top.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
      });
      return n;
    });
    grid.append(...cards);
    const tabs = $$('#kinds button');
    tabs.forEach((t, i) => {
      if (t.dataset.kind !== 'all' && !books.some((b) => b.kind === t.dataset.kind)) t.hidden = true;
      t.addEventListener('click', () => {
        press(tabs, i);
        cards.forEach((c, j) => { c.hidden = t.dataset.kind !== 'all' && books[j].kind !== t.dataset.kind; });
      });
    });
    const step = (d) => { setPlaying(false); show((now + d + books.length) % books.length); };
    $('#prev').addEventListener('click', () => step(-1));
    $('#next').addEventListener('click', () => step(1));
    $('#samples-note').hidden = !samples.length;
    playButton($('#play'), 'Pause', 'Play');
    // Screen readers hear a change only when the visitor made it.
    const say = () => $('.now').setAttribute('aria-live', playing ? 'off' : 'polite');
    watchers.push(say);
    say();
    if (books.length) show(0);
    every(4200, () => { if (books.length) show((now + 1) % books.length); });
  }

  /* ── Studio page: page size, density and example findings ── */
  const leaf = $('.leaf');
  if (leaf) {
    $$('.opts .pills').forEach((g) => {
      const bs = $$('button', g);
      bs.forEach((b, i) => b.addEventListener('click', () => {
        press(bs, i);
        b.dataset.set.split(';').forEach((p) => leaf.style.setProperty(...p.split(':')));
      }));
    });
    $$('.find').forEach((f) => {
      const txt = $('.txt', f), was = txt.textContent, bs = $$('button', f);
      bs.forEach((b, i) => b.addEventListener('click', () => {
        press(bs, i);
        txt.textContent = i ? f.dataset.fix : was;
        f.classList.toggle('fixed', i === 1);
        f.classList.toggle('kept', i === 0);
      }));
    });
  }

  if (calm.matches) setPlaying(false);
})();
