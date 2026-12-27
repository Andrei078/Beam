'use strict';
/* Production build: bundle + minify JS/CSS, content-hash the file names (so browsers can cache them forever),
   and generate index.html and sw.js from their templates.   Run:  npm run build   (needs devDependencies) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { minify } = require('terser'), csso = require('csso');
const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), W = (f, d) => fs.writeFileSync(path.join(__dirname, f), d);
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const T = { compress: { passes: 2 }, mangle: true, format: { comments: false } };
(async () => {
  fs.rmSync(path.join(__dirname, 'dist'), { recursive: true, force: true }); fs.mkdirSync(path.join(__dirname, 'dist'));
  const sizes = {};
  const ro = (await minify(R('ro.js'), T)).code, roName = `ro.${hash(ro)}.js`; W('dist/' + roName, ro);               // Romanian texts: fetched only by Romanian users
  const bundle = ['i18n.js', 'core.js', 'send.js', 'receive.js', 'download.js', 'transfers.js', 'devices.js', 'app.js'].map(R).join('\n').replace("const RO_URL = '/ro.js';", `const RO_URL = '/dist/${roName}';`);
  const js = (await minify(bundle, T)).code, jsName = `app.${hash(js)}.js`; W('dist/' + jsName, js);
  const theme = (await minify(R('theme.js').replace("p.href='/ro.js'", `p.href='/dist/${roName}'`), T)).code, themeName = `theme.${hash(theme)}.js`; W('dist/' + themeName, theme);
  const css = csso.minify(R('styles.css')).css, cssName = `app.${hash(css)}.css`; W('dist/' + cssName, css);
  W('index.html', R('index.src.html').replace('{{THEME}}', '/dist/' + themeName).replace('{{CSS}}', '/dist/' + cssName).replace('{{JS}}', '/dist/' + jsName));
  const shell = ['/', '/dist/' + jsName, '/dist/' + cssName, '/dist/' + themeName, '/dist/' + roName, '/manifest.webmanifest', '/icons/logo-64.png', '/icons/icon-192.png'];
  W('sw.js', R('sw.src.js').replace('__HASH__', hash(jsName + cssName + themeName + roName)).replace('__SHELL__', JSON.stringify(shell)));
  for (const [n, raw] of [[jsName, bundle], [cssName, R('styles.css')], [themeName, R('theme.js')], [roName, R('ro.js')]]) sizes[n] = [Buffer.byteLength(raw), fs.statSync(path.join(__dirname, 'dist', n)).size];
  console.log('built:'); for (const [n, [a, b]] of Object.entries(sizes)) console.log(`  dist/${n}  ${(a / 1024).toFixed(1)} KB -> ${(b / 1024).toFixed(1)} KB`);
})().catch(e => { console.error(e); process.exit(1); });
