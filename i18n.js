(() => {
'use strict';
const B = window.Beam = window.Beam || {};
const RO = (B.RO = B.RO || {});   // filled by ro.js, which is fetched only for Romanian users
let lang = (() => { try { const v = JSON.parse(localStorage.getItem('lang')); if (v === 'ro' || v === 'en') return v; } catch {} return (navigator.language || 'en').toLowerCase().startsWith('ro') ? 'ro' : 'en'; })();
document.documentElement.lang = lang;
B.lang = () => lang;
B.setLang = l => { lang = l; document.documentElement.lang = l; try { localStorage.setItem('lang', JSON.stringify(l)); } catch {} };
const RO_URL = '/ro.js';   // build.js rewrites this to the hashed file
B.ensureLang = l => l !== 'ro' || B.roLoaded ? Promise.resolve() : new Promise(res => { const s = document.createElement('script'); s.src = RO_URL; s.onload = s.onerror = () => res(); document.head.append(s); });
B.ready = B.ensureLang(lang);
B._ = (s, v) => { let r = lang === 'ro' && RO[s] !== undefined ? RO[s] : s; if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); return r; };
// plural helper: B.n(3,'file','files') -> "3 files" / "3 fișiere"; Romanian "20 de fișiere"
B.n = (n, one, many) => { const w = B._(n === 1 ? one : many); if (lang === 'ro' && n !== 1) { const r = n % 100; return n + (n === 0 || (r >= 1 && r <= 19) ? ' ' : ' de ') + w; } return n + ' ' + w; };
})();
