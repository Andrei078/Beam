(function(){try{var d=document.documentElement,g=function(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
var th=g('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=th;
// motion: "auto" follows the system (reduced-motion or Save-Data -> gentle), but the user can override it in Settings
var mo=g('motion')||'auto',sys=matchMedia('(prefers-reduced-motion: reduce)').matches||!!(navigator.connection&&navigator.connection.saveData);
d.dataset.motion=mo==='auto'?(sys?'reduced':'full'):mo;d.dataset.motionSys=sys?'1':'0';
var l=g('lang')||((navigator.language||'en').toLowerCase().indexOf('ro')===0?'ro':'en');
if(l==='ro'){var p=document.createElement('link');p.rel='preload';p.as='script';p.href='/ro.js';document.head.appendChild(p)}   // start fetching the Romanian texts in parallel
}catch(e){document.documentElement.dataset.motion='full'}})();
if(location.protocol==='file:'){document.addEventListener('DOMContentLoaded',function(){document.body.innerHTML='<div style="font:16px/1.5 system-ui,sans-serif;max-width:520px;margin:12vh auto;padding:24px"><h2>Beam must be run through its server</h2><p>You opened <code>index.html</code> directly, so the stylesheet and API can\u2019t load.</p><p>In the project folder run <code>npm install</code> then <code>npm start</code>, and open <b>http://localhost:3000</b>.</p></div>'})}
