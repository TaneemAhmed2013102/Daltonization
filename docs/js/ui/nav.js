/* ================= nav: menu on narrow screens, current section, progress ================= */
const navEl = $('nav.top'), navBtn = $('#navBtn'), navA = [...$$('#navLinks a')];
const setNav = o => { navEl.classList.toggle('open', o); navBtn.setAttribute('aria-expanded', String(o)); };
navBtn.addEventListener('click', e => { e.stopPropagation(); setNav(!navEl.classList.contains('open')); });
$('#navLinks').addEventListener('click', e => { if (e.target.closest('a')) setNav(false); });
document.addEventListener('click', e => { if (!navEl.contains(e.target)) setNav(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && navEl.classList.contains('open')) { setNav(false); navBtn.focus(); } });
const navSecs = navA.map(a => document.getElementById(a.getAttribute('href').slice(1)));
let navRaf = 0;
function navSpy() {
  navRaf = 0;
  let cur = -1; const y = innerHeight * 0.3;
  navSecs.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top <= y) cur = i; });
  navA.forEach((a, i) => a.setAttribute('aria-current', String(i === cur)));
  $('#navCur').textContent = cur >= 0 ? '· ' + navA[cur].textContent : '';
  const h = document.documentElement; $('#navProg').style.setProperty('--p', (h.scrollTop / Math.max(1, h.scrollHeight - innerHeight)).toFixed(4));
  navEl.classList.toggle('scrolled', h.scrollTop > 8);
  moveInd(cur);
}
/* slide the highlight pill under the current link (wide screens only; the menu styles the link itself) */
const navInd = $('#navInd');
function moveInd(cur) {
  const a = navA[cur];
  if (!a || !a.offsetWidth || getComputedStyle(navInd).display === 'none') { navInd.classList.remove('on'); return; }
  navInd.style.transform = `translateX(${a.offsetLeft}px)`; navInd.style.width = a.offsetWidth + 'px'; navInd.classList.add('on');
}
addEventListener('scroll', () => { if (!navRaf) navRaf = requestAnimationFrame(navSpy); }, {passive:true});
addEventListener('resize', navSpy); navSpy();
if (document.fonts) document.fonts.ready.then(navSpy);
