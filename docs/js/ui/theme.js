/* ================= theme switch and scroll reveal ================= */
{
  const MODES = ['auto', 'light', 'dark'], NAMES = {auto:'Auto', light:'Light', dark:'Dark'};
  const ICON = {auto:'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    light:'<circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g>',
    dark:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/>'};
  let mode = 'auto'; try { mode = localStorage.getItem('dal-theme') || 'auto'; } catch (e) {}
  const apply = m => { mode = m; if (m === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', m);
    $('#themeLbl').textContent = NAMES[m]; $('#themeBtn').setAttribute('aria-label', 'Colour theme: ' + NAMES[m] + '. Click to change.'); $('#themeBtn svg').innerHTML = ICON[m];
    try { localStorage.setItem('dal-theme', m); } catch (e) {} };
  apply(MODES.includes(mode) ? mode : 'auto');
  $('#themeBtn').addEventListener('click', e => {
    const next = MODES[(MODES.indexOf(mode) + 1) % 3]; mode = next;
    if (!document.startViewTransition || reduced) { apply(next); return; }
    const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => apply(next)).ready.then(() => document.documentElement.animate({clipPath:[`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]}, {duration:650, easing:'cubic-bezier(.2,.8,.2,1)', pseudoElement:'::view-transition-new(root)'})).catch(() => {});
  });
  /* panels drift up into place as they scroll into view */
  if ('IntersectionObserver' in window && !reduced) {
    const els = [...document.querySelectorAll('.band > .wrap > *, footer .wrap')].filter(el => !el.matches('script, nav, #filters, h1'));
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), {rootMargin:'0px 0px -8% 0px', threshold:0.06});
    els.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) return; el.classList.add('rv'); io.observe(el); });
  }
}
