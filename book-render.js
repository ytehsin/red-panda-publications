/* Red Panda Publications — book renderer.
 *
 * The 3D hardcover, the jacket artwork, the book cards and the monograph spread.
 * Lifted out of the old index.html so the page can be redesigned without losing it:
 * showroom.js layers on top of these and calls through to them, so they must be
 * defined before showroom.js runs.
 *
 * BOOKS and AUTHORS are filled in by showroom.js from showroom-data.js.
 */
'use strict';

const BOOKS = [];
const AUTHORS = [];

function renderFrontJacket(book, custom = null) {
  if (custom) {
    const useSerif = custom.fontMode === 'serif';
    return `
      <div class="h-full p-6 pl-7 flex flex-col justify-between text-center items-center relative z-10">
        <div class="w-6 h-[1px] opacity-60" style="background:${custom.foil}"></div>
        <div class="my-auto space-y-3 flex flex-col items-center">
          <div class="${useSerif ? 'font-playfair font-bold tracking-tight' : 'font-sans font-extrabold tracking-[-0.035em]'} text-[21px] leading-[1.06] uppercase">${custom.title}</div>
          <div class="font-fraunces italic font-light text-xs opacity-80">First Edition</div>
          <svg viewBox="0 0 90 50" class="w-16 h-9 pt-1" fill="none" stroke="${custom.foil}" stroke-width="1.5">
            <path d="M8 18 Q26 6 45 18 T82 18"/>
            <path d="M14 32 Q30 20 46 32 T78 32" opacity="0.7"/>
          </svg>
        </div>
        <div class="font-mono text-[9px] tracking-[0.22em] uppercase opacity-90">${custom.author}</div>
      </div>
    `;
  }

  switch (book.motif) {
    case 'salt':
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-left relative z-10">
          <div class="w-6 h-[1.5px]" style="background:${book.foil}"></div>
          <div class="my-auto space-y-3">
            <div class="font-sans font-extrabold text-[25px] leading-[0.95] tracking-[-0.04em] uppercase">
              THE<br/>SALT<br/><span class="font-fraunces italic font-light tracking-normal" style="color:${book.foil}">Roads</span>
            </div>
            <svg viewBox="0 0 120 38" class="w-full h-9 pt-1" fill="none" stroke="${book.foil}" stroke-width="1.5">
              <path d="M0 12 Q20 2 40 12 T80 12 T120 12"/>
              <path d="M0 23 Q20 13 40 23 T80 23 T120 23" opacity="0.7"/>
              <path d="M0 34 Q20 24 40 34 T80 34 T120 34" opacity="0.4"/>
            </svg>
          </div>
          <div class="border-t border-white/20 pt-2 flex justify-between items-center font-mono text-[9px] tracking-[0.22em] uppercase">
            <span>${book.author}</span><span style="color:${book.foil}">◆</span>
          </div>
        </div>
      `;
    case 'ghazal':
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-center relative z-10">
          <div class="absolute inset-3.5 left-5 border border-[#E5C88D]/35 rounded-t-full pointer-events-none"></div>
          <div class="pt-2 font-fraunces italic font-light text-xs" style="color:${book.foil}">Poems &amp; Ghazals</div>
          <div class="my-auto space-y-2 px-1">
            <div class="font-playfair font-bold text-[22px] leading-[1.02] tracking-tight">MIRRORS<br/><span class="font-fraunces italic font-light text-lg">of</span><br/>DARYAGANJ</div>
          </div>
          <div class="font-mono text-[9px] tracking-[0.22em] uppercase pb-1">${book.author}</div>
        </div>
      `;
    case 'tea':
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-center relative z-10">
          <div>
            <div class="font-sans font-extrabold text-[20px] leading-none tracking-[-0.035em] uppercase">FIELD NOTES</div>
            <div class="font-fraunces italic font-light text-base mt-1" style="color:${book.foil}">on Tea</div>
          </div>
          <div class="my-auto flex justify-center">
            <svg viewBox="0 0 80 80" class="w-16 h-16" fill="none" stroke="${book.foil}" stroke-width="1.4">
              <path d="M40 68 C40 45 42 26 48 12"/>
              <path d="M40 52 C21 48 21 30 39 30 C40 40 40 46 40 52 Z" fill="${book.foil}" fill-opacity="0.16"/>
              <path d="M42 36 C59 32 59 16 44 18 C42 26 42 31 42 36 Z" fill="${book.foil}" fill-opacity="0.22"/>
            </svg>
          </div>
          <div class="font-mono text-[9px] tracking-[0.22em] uppercase">${book.author}</div>
        </div>
      `;
    case 'machines':
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-left relative z-10">
          <div class="font-sans font-extrabold text-[23px] leading-[0.94] tracking-[-0.045em] uppercase text-[#141414]">
            QUIET<br/>MACHINES
          </div>
          <div class="my-auto flex items-center justify-center">
            <svg viewBox="0 0 90 90" class="w-20 h-20">
              <circle cx="42" cy="45" r="27" fill="none" stroke="#141414" stroke-width="2"/>
              <circle cx="53" cy="36" r="11" fill="#8B1E24"/>
              <line x1="12" y1="45" x2="76" y2="45" stroke="#141414" stroke-width="1.3"/>
            </svg>
          </div>
          <div class="border-t border-[#141414]/30 pt-2 font-mono text-[9px] tracking-[0.2em] uppercase text-[#141414]">
            ${book.author}
          </div>
        </div>
      `;
    case 'ferry':
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-left relative z-10">
          <div class="font-fraunces italic font-light text-xs" style="color:${book.foil}">Translated from Bengali</div>
          <div class="my-auto space-y-2">
            <div class="font-playfair font-bold text-[23px] leading-[0.98] tracking-tight uppercase">THE<br/>MONSOON<br/>FERRY</div>
            <svg viewBox="0 0 100 32" class="w-24 h-8 pt-1" fill="none" stroke="${book.foil}" stroke-width="1.4">
              <path d="M6 14 L94 14 L80 25 L20 25 Z"/>
            </svg>
          </div>
          <div class="font-mono text-[9px] tracking-[0.2em] uppercase">${book.author}</div>
        </div>
      `;
    default:
      return `
        <div class="h-full p-6 pl-7 flex flex-col justify-between text-left relative z-10">
          <div class="font-mono text-[9px] tracking-[0.22em] uppercase opacity-75">${book.author}</div>
          <div class="my-auto">
            <div class="font-fraunces italic font-light text-xl leading-none opacity-90">A House</div>
            <div class="font-sans font-extrabold text-[23px] leading-[0.95] tracking-[-0.04em] uppercase mt-1">BY THE<br/>RIVER</div>
          </div>
          <svg viewBox="0 0 120 44" class="w-full h-10" fill="none" stroke="${book.foil}" stroke-width="1.3">
            <path d="M0 12 C35 26 75 -2 120 14"/>
            <path d="M0 24 C35 38 75 10 120 26" opacity="0.65"/>
          </svg>
        </div>
      `;
  }
}

// 3. BUILD 6-FACE PHYSICAL 3D HARDCOVER HTML
function buildHardcover3D(book, custom = null) {
  const cloth = custom?.cloth || book.cloth;
  const spineCloth = custom?.spineCloth || book.spineCloth;
  const ink = custom?.ink || book.ink;
  const title = custom?.title || book.title;
  const author = custom?.author || book.author;
  const blurb = custom?.blurb || book.synopsis;
  const isbn = custom?.isbn || book.isbn;
  const spineInk = (spineCloth === '#EDEAE2') ? '#141414' : '#FFFFFF';

  return `
    <div class="book-studio-shadow"></div>
    <div class="hc-top"></div>
    <div class="hc-bottom"></div>
    <div class="hc-foreedge"></div>

    <!-- Cylindrical Rounded Cloth Spine -->
    <div class="hc-spine buckram-weave py-4 px-1" style="background-color:${spineCloth}; color:${spineInk};">
      <span class="font-mono text-[7.5px] tracking-widest opacity-80">RP</span>
      <span class="[writing-mode:vertical-rl] rotate-180 font-sans font-bold text-[9px] tracking-[0.16em] uppercase truncate max-h-[205px]">
        ${title}
      </span>
      <span class="font-mono text-[7px] uppercase opacity-80">${author.split(' ').pop()}</span>
    </div>

    <!-- Back Cloth Board with ISBN Barcode -->
    <div class="hc-back buckram-weave p-5 flex flex-col justify-between text-left" style="background-color:${cloth}; color:${ink};">
      <div>
        <div class="font-mono text-[7.5px] tracking-[0.2em] uppercase opacity-65">RED PANDA</div>
        <p class="font-fraunces italic font-light text-[11px] leading-relaxed mt-4 opacity-90 line-clamp-6">“${blurb}”</p>
      </div>
      <div class="pt-3 border-t border-current/15 flex items-end justify-between">
        <span class="font-mono text-[11px]">₹${book.hardcoverPrice}</span>
        <div class="bg-white text-black px-1.5 py-1 rounded-[2px]">
          <div class="h-4 w-14 bg-[repeating-linear-gradient(90deg,#000_0,#000_1.3px,#fff_1.3px,#fff_2.6px)]"></div>
          <div class="text-[5.5px] font-mono text-center mt-0.5">${isbn}</div>
        </div>
      </div>
    </div>

    <!-- Front Cloth Board with French Hinge & Specular Sheen -->
    <div class="hc-front buckram-weave" style="background-color:${cloth}; color:${ink};">
      <div class="hc-specular"></div>
      ${renderFrontJacket(book, custom)}
    </div>
  `;
}

// Borderless Book Card Directly on Pure #FFFFFF
function renderBorderlessBookCard(book) {
  return `
    <div id="book-card-${book.id}" onclick="openMonograph('${book.id}', '3d')" class="book-card-wrap group cursor-pointer flex flex-col items-center text-center">
      <div class="w-full py-6 flex items-center justify-center">
        <div class="book-stage-3d" onmousemove="tiltBookOnHover(event, this)" onmouseleave="resetBookTilt(this)">
          <div class="hardcover-3d">
            ${buildHardcover3D(book)}
          </div>
        </div>
      </div>

      <div class="mt-5 space-y-1">
        <h3 class="font-sans font-bold text-[17px] tracking-[-0.02em] text-ink group-hover:text-claret transition">${book.title}</h3>
        <p class="text-[13px] text-slateMuted">${book.author}</p>
        <p class="text-[11.5px] text-slateMuted/80 font-mono pt-0.5">Hardcover · ₹${book.hardcoverPrice}</p>
      </div>
    </div>
  `;
}

function tiltBookOnHover(e, stageEl) {
  const bookEl = stageEl.querySelector('.hardcover-3d');
  if (!bookEl) return;
  const rect = stageEl.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * 100;
  const py = ((e.clientY - rect.top) / rect.height) * 100;
  bookEl.style.setProperty('--mx', `${px.toFixed(1)}%`);
  bookEl.style.setProperty('--my', `${py.toFixed(1)}%`);

  const nx = (px / 100) - 0.5;
  const ny = (py / 100) - 0.5;
  bookEl.classList.add('is-tracking');
  bookEl.style.transform = `rotateY(${-24 + nx * 30}deg) rotateX(${5 - ny * 16}deg) translateY(-6px)`;
}

function resetBookTilt(stageEl) {
  const bookEl = stageEl.querySelector('.hardcover-3d');
  if (!bookEl) return;
  bookEl.classList.remove('is-tracking');
  bookEl.style.transform = '';
}

// 4. SITE NAVIGATION & SHOWROOM FILTERS
function mountHeroHardcover() {
  const featured = BOOKS[0];
  document.getElementById('hero-3d-mount').innerHTML = `
    <div onclick="openMonograph('${featured.id}', '3d')" class="book-card-wrap cursor-pointer" onmousemove="tiltBookOnHover(event, this.parentElement)" onmouseleave="resetBookTilt(this.parentElement)">
      <div class="hardcover-3d hero-book-scale">
        ${buildHardcover3D(featured)}
      </div>
    </div>
  `;
}

function filterHomeShowroom(genre) {
  document.querySelectorAll('.home-cat-btn').forEach(btn => {
    const active = btn.dataset.hcat === genre;
    btn.className = active
      ? 'home-cat-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-ink text-pureWhite transition'
      : 'home-cat-btn px-4 py-1.5 rounded-full text-xs font-medium text-slateMuted hover:text-ink border border-borderCrisp transition';
  });
  const items = genre === 'All' ? BOOKS : BOOKS.filter(b => b.genre === genre);
  document.getElementById('home-books-grid').innerHTML = items.map(renderBorderlessBookCard).join('');
}

function filterBooksView(genre) {
  document.querySelectorAll('.book-view-cat').forEach(btn => {
    const active = btn.dataset.bcat === genre;
    btn.className = active
      ? 'book-view-cat px-4 py-1.5 rounded-full text-xs font-semibold bg-ink text-pureWhite transition'
      : 'book-view-cat px-4 py-1.5 rounded-full text-xs font-medium text-slateMuted hover:text-ink border border-borderCrisp transition';
  });
  const items = genre === 'All' ? BOOKS : BOOKS.filter(b => b.genre === genre);
  document.getElementById('full-books-grid').innerHTML = items.map(renderBorderlessBookCard).join('');
}

let activeMonoBook = BOOKS[0];
let activeMonoFormat = 'hardcover';
let monoSpreadIdx = 0;
let monoRotY = -25, monoRotX = 6;

function openMonograph(bookId, initialTab = '3d') {
  activeMonoBook = BOOKS.find(b => b.id === bookId) || BOOKS[0];
  activeMonoFormat = 'hardcover';
  monoSpreadIdx = 0;
  monoRotY = -25;
  monoRotX = 6;

  const el = document.getElementById('mono-3d-book');
  el.innerHTML = buildHardcover3D(activeMonoBook);
  el.style.transform = `rotateY(${monoRotY}deg) rotateX(${monoRotX}deg)`;

  renderMonographMeta();
  renderMonographSpread();
  setMonographTab(initialTab);

  const modal = document.getElementById('monograph-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeMonograph() {
  const modal = document.getElementById('monograph-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function setMonographTab(tab) {
  const s3d = document.getElementById('mono-stage-3d');
  const sRead = document.getElementById('mono-stage-read');
  if (tab === 'read') {
    s3d.classList.add('hidden');
    sRead.classList.remove('hidden');
    sRead.classList.add('flex');
    document.getElementById('mono-tab-read').className = 'px-4 py-1.5 rounded-md bg-ink text-pureWhite font-semibold transition';
    document.getElementById('mono-tab-3d').className = 'px-4 py-1.5 rounded-md text-slateMuted hover:text-ink transition';
  } else {
    sRead.classList.add('hidden');
    sRead.classList.remove('flex');
    s3d.classList.remove('hidden');
    document.getElementById('mono-tab-3d').className = 'px-4 py-1.5 rounded-md bg-ink text-pureWhite font-semibold transition';
    document.getElementById('mono-tab-read').className = 'px-4 py-1.5 rounded-md text-slateMuted hover:text-ink transition';
  }
}

function spinMonographBook(ry, rx) {
  monoRotY = ry;
  monoRotX = rx;
  const el = document.getElementById('mono-3d-book');
  el.style.transition = 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
  el.style.transform = `rotateY(${ry}deg) rotateX(${rx}deg)`;
}

function selectMonoFormat(fmt) {
  activeMonoFormat = fmt;
  renderMonographMeta();
}

function renderMonographMeta() {
  const b = activeMonoBook;
  const price = activeMonoFormat === 'hardcover' ? b.hardcoverPrice : b.paperbackPrice;

  document.getElementById('mono-meta-col').innerHTML = `
    <div class="space-y-1.5">
      <div class="font-fraunces italic text-xs text-claret">${b.genre}</div>
      <h2 class="font-sans font-extrabold text-3xl tracking-[-0.035em] text-ink">${b.title}</h2>
      <p class="text-sm text-slateMuted">by <strong class="font-semibold text-ink">${b.author}</strong></p>
    </div>

    <p class="font-reader text-[16px] leading-[1.7] text-ink/90">
      ${b.synopsis}
    </p>

    <p class="text-xs text-slateMuted leading-relaxed border-l-2 border-claret/50 pl-3.5">
      ${b.authorNote}
    </p>

    <div class="grid grid-cols-2 gap-y-2.5 gap-x-4 py-4 border-y border-hairline text-xs">
      <div><span class="text-slateMuted">ISBN-13:</span> <span class="font-mono text-[11px] text-ink">${b.isbn}</span></div>
      <div><span class="text-slateMuted">Extent:</span> <span class="text-ink font-medium">${b.pages} pages</span></div>
      <div><span class="text-slateMuted">Trim:</span> <span class="text-ink font-medium">${b.trim}</span></div>
      <div><span class="text-slateMuted">Language:</span> <span class="text-ink font-medium">${b.language}</span></div>
    </div>

    <!-- Format Selector -->
    <div class="space-y-2.5">
      <div class="text-[11px] font-medium text-slateMuted uppercase tracking-wider">Select Edition</div>
      <div class="grid grid-cols-2 gap-2.5 text-xs">
        <button onclick="selectMonoFormat('hardcover')" class="p-3 rounded-lg border text-left transition ${activeMonoFormat === 'hardcover' ? 'border-ink bg-subtleSurface font-semibold text-ink' : 'border-borderCrisp text-slateMuted hover:border-ink'}">
          <div>Hardcover</div>
          <div class="font-mono text-[11px] mt-0.5">₹${b.hardcoverPrice}</div>
        </button>
        <button onclick="selectMonoFormat('paperback')" class="p-3 rounded-lg border text-left transition ${activeMonoFormat === 'paperback' ? 'border-ink bg-subtleSurface font-semibold text-ink' : 'border-borderCrisp text-slateMuted hover:border-ink'}">
          <div>Paperback</div>
          <div class="font-mono text-[11px] mt-0.5">₹${b.paperbackPrice}</div>
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3 pt-1">
      <button onclick="document.getElementById('mono-order-note').classList.remove('hidden')" class="flex-1 py-3 px-5 rounded-lg bg-ink hover:bg-inkHover text-pureWhite text-xs font-semibold transition">
        Acquire ${activeMonoFormat === 'hardcover' ? 'Hardcover' : 'Paperback'} · ₹${price}
      </button>
      <button onclick="setMonographTab('read')" class="py-3 px-4 rounded-lg border border-borderCrisp hover:border-ink text-xs font-medium text-ink transition">
        Read Excerpt
      </button>
    </div>
    <p id="mono-order-note" class="hidden text-xs font-medium text-claret">✓ Edition reserved for direct house dispatch from New Delhi.</p>
  `;
}

function renderMonographSpread() {
  const spreads = activeMonoBook.spreads;
  const cur = spreads[monoSpreadIdx] || spreads[0];
  document.getElementById('mono-head-l').textContent = activeMonoBook.title.toUpperCase();
  document.getElementById('mono-pnum-l').textContent = 12 + monoSpreadIdx * 2;
  document.getElementById('mono-pnum-r').textContent = 13 + monoSpreadIdx * 2;
  document.getElementById('mono-body-l').innerHTML = cur.l;
  document.getElementById('mono-body-r').innerHTML = cur.r;
  document.getElementById('mono-page-stat').textContent = `${monoSpreadIdx + 1} / ${spreads.length}`;
}

function turnMonographPage(dir) {
  const len = activeMonoBook.spreads.length;
  const next = (monoSpreadIdx + dir + len) % len;
  const leaf = document.getElementById('mono-flip-leaf');
  leaf.classList.remove('hidden', 'turn-forward', 'turn-backward');
  void leaf.offsetWidth;
  leaf.classList.add(dir > 0 ? 'turn-forward' : 'turn-backward');

  setTimeout(() => {
    monoSpreadIdx = next;
    renderMonographSpread();
  }, 280);
  setTimeout(() => leaf.classList.add('hidden'), 640);
}

// Universal 360° Drag Utility
function attach360Drag(zoneId, bookId, getAngles, setAngles) {
  const zone = document.getElementById(zoneId);
  if (!zone) return;
  let dragging = false, sx = 0, sy = 0, startY = 0, startX = 0;

  const onDown = (x, y) => {
    dragging = true; sx = x; sy = y;
    const a = getAngles(); startY = a.y; startX = a.x;
    const el = document.getElementById(bookId);
    if (el) el.style.transition = 'none';
  };
  const onMove = (x, y) => {
    if (!dragging) return;
    const ny = startY + (x - sx) * 0.68;
    const nx = Math.max(-28, Math.min(28, startX - (y - sy) * 0.34));
    setAngles(ny, nx);
    const el = document.getElementById(bookId);
    if (el) el.style.transform = `rotateY(${ny}deg) rotateX(${nx}deg)`;
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    const el = document.getElementById(bookId);
    if (el) el.style.transition = 'transform 0.35s ease-out';
  };

  zone.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
  window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', onUp);
  zone.addEventListener('touchstart', e => { if (e.touches[0]) onDown(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchmove', e => { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  window.addEventListener('touchend', onUp);
}

// Red Panda Studio lives at /studio/ (the old in-page studio mock-up was removed).

/* showroom.js captures and wraps these, and the markup calls them by name. */
window.renderFrontJacket = renderFrontJacket;
window.buildHardcover3D = buildHardcover3D;
window.renderBorderlessBookCard = renderBorderlessBookCard;
window.tiltBookOnHover = tiltBookOnHover;
window.resetBookTilt = resetBookTilt;
window.mountHeroHardcover = mountHeroHardcover;
window.filterHomeShowroom = filterHomeShowroom;
window.filterBooksView = filterBooksView;
window.openMonograph = openMonograph;
window.closeMonograph = closeMonograph;
window.setMonographTab = setMonographTab;
window.spinMonographBook = spinMonographBook;
window.selectMonoFormat = selectMonoFormat;
window.renderMonographMeta = renderMonographMeta;
window.renderMonographSpread = renderMonographSpread;
window.turnMonographPage = turnMonographPage;
window.attach360Drag = attach360Drag;
