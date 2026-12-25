// node build.mjs                      -> table-tennis.html, one file to send or open
// node build.mjs https://host/path/   -> also index.html and preview.jpg, the page on the web, with a preview card for shared links
import { build } from 'esbuild'; import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
// your own recorded hits, if you have any, are only for the file you play yourself
const own = { name: 'own-hits', setup(b) { b.onResolve({ filter: /\/hits\.js$/ }, () => ({ path: new URL('src/hits.local.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1').replaceAll('%20', ' ') })); } };
const script = async mine => (await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none', plugins: mine && existsSync('src/hits.local.js') ? [own] : [] })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const notice = `<!--\nThird Ball. Required Notice: Copyright 2026 DarkLian (https://github.com/DarkLian/third-ball)\nPolyForm Noncommercial License 1.0.0, https://polyformproject.org/licenses/noncommercial/1.0.0\n\nThis page includes three.js (https://threejs.org), used under this licence:\n\n${readFileSync('node_modules/three/LICENSE', 'utf8').trim()}\n-->`;
const page_ = async mine => { const js = await script(mine); return meta => readFileSync('src/template.html', 'utf8').replace('</body>', () => notice + '\n</body>').replace('<!--META-->', () => meta).replace('/*CSS*/', () => readFileSync('src/style.css', 'utf8')).replace('/*JS*/', () => js); };
const page = await page_(true);
writeFileSync('table-tennis.html', page('')); console.log('table-tennis.html', (page('').length / 1024).toFixed(0) + ' KB');
const url = process.argv[2];
if (url) {
  const d = 'Realistic table tennis in your browser. Mouse is the racket. Seven opponents, from amateur to a real machine. Free, for PC.';
  writeFileSync('index.html', (await page_(false))(`\n<meta name="description" content="${d}"><meta property="og:type" content="website"><meta property="og:title" content="Third Ball: table tennis simulator"><meta property="og:description" content="${d}"><meta property="og:url" content="${url}"><meta property="og:image" content="${url}preview.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">\n<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='14' fill='%23ff7a33'/%3E%3C/svg%3E">`));
  copyFileSync('src/preview.jpg', 'preview.jpg'); console.log('index.html for', url);
}
