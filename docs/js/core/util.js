const D = window.DATA;
const T = ['protanopia','deuteranopia','tritanopia'];
const TN = {protanopia:'Protanopia',deuteranopia:'Deuteranopia',tritanopia:'Tritanopia'};
const TK = {protanopia:'p',deuteranopia:'d',tritanopia:'t'};
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
