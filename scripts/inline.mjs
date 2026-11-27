// Folds the Vite build into one file: the script, the stylesheet and the fonts go inside
// index.html, so the atlas opens from a double-click with nothing else to fetch.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dist = path.join(root, 'dist');
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const read = (href) => fs.readFileSync(path.join(dist, href.replace(/^\.?\//, '')), 'utf8');
const font = (name) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'src', 'public', 'fonts', name)).toString('base64');

// the stylesheet, with its fonts as data
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => {
  const css = read(href).replace(/url\((['"]?)[./]*fonts\/([^'")]+)\1\)/g, (_m, _q, f) => 'url(' + font(f) + ')');
  return '<style>\n' + css + '\n</style>';
});
// the script, kept a module so it runs after the page is parsed
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
  const js = read(src).replace(/<\/script/gi, '<\\/script');
  return '<script type="module">\n' + js + '\n</script>';
});
// nothing in the page's own markup may point outside it (the inlined code is left out of the check)
const markup = html.replace(/<script type="module">[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
const outside = markup.match(/<(?:script|link|img|iframe)[^>]+(?:src|href)="(?!data:)[^"#][^"]*"/);
if (outside) throw new Error('the page still points outside itself: ' + outside[0]);
const out = path.join(root, 'index.html');
fs.writeFileSync(out, html);
console.log('wrote ' + path.relative(process.cwd(), out) + ', ' + Math.round(html.length / 1024) + ' KB, one file');
