/* Builds the public pages from site/. Run `npm run site` after changing anything there, and
   commit the pages it writes. The name, email, address and whether the Studio is open are in
   site/config.json, so a new name is one edit and one run. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const cfg = JSON.parse(read('site/config.json'));
const parts = { header: read('site/header.html'), footer: read('site/footer.html') };

/* {{key}} is a value. {{#key}}…{{/key}} shows only when it is set, {{^key}}…{{/key}} only when it isn't.
   [[…]] is a blank the owner still has to fill: it is shown marked, and listed when this runs. */
function fill(text, data) {
  return text
    .replace(/\{\{([#^])(\w+)\}\}\n?([\s\S]*?)\{\{\/\2\}\}\n?/g, (m, sign, key, inner) => ((sign === '#') === !!data[key] ? inner : ''))
    .replace(/\{\{(\w+)\}\}/g, (m, key) => {
      if (!(key in data)) throw new Error('Unknown value ' + m);
      return data[key];
    });
}
const attr = (s) => s.replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;');
const json = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>\n';

const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;family=Tiro+Devanagari+Hindi&amp;family=Noto+Nastaliq+Urdu:wght@400;700&amp;family=Rozha+One&amp;display=swap';
const site = 'https://' + cfg.domain;
const urls = [];
const blanks = [];

for (const file of fs.readdirSync(path.join(root, 'site/pages')).sort()) {
  const [, metaText, bodyText] = read('site/pages/' + file).match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/);
  const meta = JSON.parse(metaText);
  const values = { ...cfg, credit: '', ...meta };
  const say = (s) => fill(s, values);
  const title = attr(say(meta.title));
  const description = attr(say(meta.description));
  const image = site + (meta.image || '/img/site/book-on-balcony.webp');
  const url = site + meta.path;

  let ld = '';
  if (meta.path === '/') {
    ld = json({ '@context': 'https://schema.org', '@type': 'Organization', name: cfg.name, url: site + '/', email: cfg.email,
      parentOrganization: { '@type': 'Organization', name: cfg.owner },
      address: { '@type': 'PostalAddress', streetAddress: 'C1, Okhla Vihar', addressLocality: 'New Delhi', postalCode: '110025', addressCountry: 'IN' } })
      + json({ '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.name, url: site + '/' });
  } else if (meta.article) {
    ld = json({ '@context': 'https://schema.org', '@type': 'Article', headline: say(meta.title), description: say(meta.description), inLanguage: meta.lang || 'en',
      datePublished: meta.article, dateModified: meta.updated || meta.article, mainEntityOfPage: url, image,
      author: { '@type': 'Organization', name: cfg.name, url: site + '/' }, publisher: { '@type': 'Organization', name: cfg.name } });
  }

  let body = fill(bodyText, { ...values, header: fill(parts.header, values) });
  const footer = fill(parts.footer.replace('    <p class="fine">{{credit}}</p>\n', meta.credit ? '    <p class="fine">{{credit}}</p>\n' : ''), values);
  body = body.replace(/\[\[([\s\S]*?)\]\]/g, (m, what) => {
    blanks.push(meta.path + '  ' + what);
    return '<mark class="blank">' + what + '</mark>';
  });

  const noindex = meta.noindex ? '<meta name="robots" content="noindex">\n' : `<link rel="canonical" href="${url}">\n`;
  const html = `<!DOCTYPE html>
<html lang="${meta.lang || 'en'}" data-mark="${attr(cfg.mark)}">
<head>
<!-- Made by tools/build-site.js from site/pages/${file}. Change it there, not here. -->
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${noindex}<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="${meta.article ? 'article' : 'website'}">
<meta property="og:site_name" content="${attr(cfg.name)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/css/site.css">
${ld}${say(meta.head || '')}</head>
<body>
${body.trimEnd()}

${footer}${[...(meta.scripts || ['/js/site.js']), '/js/counter.js'].map((s) => `<script src="${s}"></script>\n`).join('')}</body>
</html>
`;
  const out = meta.file || path.join(meta.path, 'index.html');
  fs.mkdirSync(path.dirname(path.join(root, out)), { recursive: true });
  fs.writeFileSync(path.join(root, out), html);
  if (!meta.noindex) urls.push({ url, date: meta.updated || meta.article });
}

fs.writeFileSync(path.join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.sort((a, b) => a.url.length - b.url.length || (a.url < b.url ? -1 : 1))
    .map((u) => `  <url><loc>${u.url}</loc>${u.date ? `<lastmod>${u.date}</lastmod>` : ''}</url>\n`).join('') + '</urlset>\n');

console.log(urls.length + ' pages in the sitemap.');
if (blanks.length) console.log('Still to fill before going live:\n  ' + blanks.join('\n  '));
