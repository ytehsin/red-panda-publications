/* Makes one HTML file with every public page inside, to open on any computer without a server:
   node tools/build-preview.js <file to write>. Pictures are inside it; the fonts need internet. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = {}, assets = {};
const add = (u) => {
  if (!assets[u]) assets[u] = 'data:image/' + (u.endsWith('.svg') ? 'svg+xml' : path.extname(u).slice(1).replace('jpg', 'jpeg')) + ';base64,' + fs.readFileSync(path.join(root, u)).toString('base64');
};
const css = read('css/site.css');
const samples = read('js/sample-books.js');
for (const m of samples.matchAll(/cover: '([\w-]+)'/g)) add('/img/site/' + m[1] + '.webp');
for (const f of fs.readdirSync(path.join(root, 'site/pages'))) {
  const meta = JSON.parse(read('site/pages/' + f).match(/^<!--\n([\s\S]*?)\n-->/)[1]);
  let h = read(meta.file || path.join(meta.path, 'index.html'));
  h = h.replace(/<link rel="(icon|canonical)"[^>]*>\n/g, '').replace(/<script>[\s\S]*?<\/script>\n/, '')
    .replace('<link rel="stylesheet" href="/css/site.css">', () => '<style>' + css + '</style>')
    .replace(/<script src="\/js\/counter\.js"><\/script>\n/, '')
    .replace(/<script src="(\/[^"]+)"><\/script>/g, (m, s) => '<script>' + read(s).replace("'/img/site/' + b.cover + '.webp'", "parent.A['/img/site/' + b.cover + '.webp']").replace(/<\/script/g, '<\\/script') + '</script>');
  for (const m of h.matchAll(/src="(\/img\/[^"]+)"/g)) add(m[1]);
  pages[meta.path] = h;
}
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
fs.writeFileSync(process.argv[2], `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Website preview</title>
<style>html,body{margin:0;height:100%;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}</style></head><body><iframe title="Website preview"></iframe><script>
var A=${js(assets)},P=${js(pages)},F=document.querySelector('iframe');
function open_(u,push){var a=u.split('#'),p=a[0]||'/';if(!P[p]){alert('This page is not part of the preview.');return}
F.onload=function(){var d=F.contentDocument;document.title=d.title;
if(a[1]){var t=d.getElementById(a[1]);if(t)t.scrollIntoView()}
d.addEventListener('click',function(e){var l=e.target.closest('a[href]');if(!l)return;var h=l.getAttribute('href');
if(h[0]==='#'){e.preventDefault();var t=d.getElementById(h.slice(1));if(t)t.scrollIntoView({behavior:'smooth'})}
else if(h[0]==='/'){e.preventDefault();go(h)}else if(/^http/.test(h))l.target='_blank'})};
F.srcdoc=P[p].replace(/src="(\\/img\\/[^"]+)"/g,function(m,s){return 'src="'+A[s]+'"'})}
function go(u){if(location.hash.slice(1)===u)open_(u);else location.hash=u}
onhashchange=function(){open_(location.hash.slice(1)||'/')};open_(location.hash.slice(1)||'/');
</script></body></html>
`);
