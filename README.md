# Red Panda Publications

The website and Red Panda Studio's screens. **This repository is the only copy of them**: change
the site here (the old copy in `redword/apps/web/preview` was removed, ADR-032 in `ytehsin/redword`).

Vercel serves these files as they are to redpandapublications.com; nothing is built there
(`vercel.json`). Every push to `main` goes live a minute or two later.

| Path | What |
|---|---|
| `/` (`index.html`) | Homepage |
| `/showroom/` | Books. Lists books published from the Studio (`showroom-data.js`, `covers/`) first, then the sample books in `js/sample-books.js` |
| `/red-panda-studio/` | What the Studio does, its price and how to get access |
| `/about/`, `/contact/`, `/refunds/`, `/privacy/`, `/terms/` | The house, and the policy pages |
| `/books/<slug>/` | One page per book of our own |
| `/guides/` | Guides in Hindi for authors |
| `site/` | **Source of every page above.** Edit `site/pages/*.html`, `site/header.html` or `site/footer.html`, never the finished pages |
| `css/site.css`, `js/site.js`, `img/site/` | Style, behaviour and pictures of those pages. Written by hand, no build step |
| `js/counter.js` | Counts visits and enquiry clicks on the public pages with Umami. Off until `WEBSITE_ID` in it is filled in; how to count a new button is written at its top. Not for `/admin/` or `/studio/`, where authors work on their books |
| `/studio/` (`studio/index.html`) | Access code, Author Declaration, choosing what you are writing |
| `/studio/app.html` | The 7-step book flow: upload, typeset, proofread, publishing details, cover, review, download |
| `css/studio.css`, `/studio/look.js` | The look of the two screens above (written by hand, no build step), and the sample page and cover pictures beside the choices |
| `/studio/drafts.js` | Save draft: keeps the book on the engine once the author agrees, and opens it again with the same code on any device |
| `/studio/paintings.js`, `/studio/paintings/`, `/studio/fonts/` | The illustrated covers of step 5: museum paintings, their cover preview and its fonts. `paintings/` is made by `tools/build_paintings.py` in redword; don't edit it by hand. The measurements repeat the engine's `cover/illustrated.py`: change both together |
| `/studio/pictures.js` | Pictures inside the book (step 2): the ones read from a Word file and those the author adds, where each goes, its size and caption |
| `/studio/colouring.html` | Colouring-book maker |
| `/studio/proofread.html`, `index-maker.html`, `cover-picker.html` | Sample-book tools (the old `make.html` and `classic.html` screens were retired on 19 Dec 2026 and redirect to `/studio/`) |
| `/admin/` | Owner page: invite codes |
| `/redworm/*` | Redirects to `/studio/*` |
| `/studio-internal/` | **Honeypot.** A fake "internal API" page that nothing links to (robots.txt forbids it). Each visit is reported to the engine, and its `/api/v2/*` endpoints are traps: both land in the admin's scraper log. Keep it looking real: no comments in its source. |

## The public pages

`npm run site` writes the pages above and `sitemap.xml` from `site/`. It needs no install. Commit
what it writes. `site/config.json` holds what changes in many places at once:

- `name`, `short`, `studio`, `mark` (the letters on the book spines), `domain`, `email`, `address`:
  change them here to rename the public pages. The Studio screens (`studio/`), the author agreement,
  `llms.txt`, `robots.txt`, `favicon.svg` and some pictures in `img/site/` (sample covers, `studio-typeset.webp`)
  carry the name too and are changed by hand.
- `studioOpen`: `false` shows the waiting list and the opening date, `true` shows the buying buttons.
- `launchOffer`: `true` shows ₹999 for the first 100 users and ₹4,999 after that. Set it to `false` once 100 have paid.
- `whatsapp`: the number with country code, digits only. Empty hides it.
- `visitorCounter`: set to `true` with the ID in `js/counter.js`, so the privacy page mentions it.

`[[double brackets]]` in a page mark a blank the owner must fill. The build lists them all; none
may be left when a page goes live.

## The engine

The screens call the Red Panda Studio engine (FastAPI, in the private repo `ytehsin/redword`,
`apps/studio-api`), which runs on Render. Its address is the one line in `studio/config.js`.
`https://redworm-api.onrender.com/api/health` shows the commit it runs and which optional
features are on. On the free plan it sleeps when idle and takes about a minute to wake.

**The engine commits to this repository.** When the owner publishes a book, it edits
`showroom-data.js` and adds `covers/<slug>.jpg` on `main`. Pull before you edit those files.

## CSS

The pages listed in `tools/build-css.js` get a small CSS file each in `css/`, built with Tailwind
from `tools/tailwind/*.config.js`. After changing classes in one of them, run
`npm install && npm run css` and commit the built files. Node is used only for this.

## Sample books

The books in `js/sample-books.js` are placeholders, except the first, which is our own book marked "Coming soon".
Remove that line when the book is published from the Studio. When the first real books are out, empty that
list. The old samples still in `showroom-data.js` are skipped by the showroom (`OLD_SAMPLES` in
`js/site.js`); every other published book in that file is shown,
first in the showroom and first on the homepage shelf. The book ticked "homepage" in the admin
panel (`featured_slug`) stands open at the start of the shelf.

## Pictures

The paintings are from the Smithsonian's National Museum of Asian Art (CC0). `book-in-hands.webp`
and `book-on-balcony.webp` use the Studio's AI-made scenes from Canva. Canva's AI Product
Terms (30 November 2026) allow commercial use but not passing AI pictures off as human-made, so the
footers of the pages that show them say how they were made. Keep that line while the photos are there.
