/* ================= back to top: appears after the first screen, its ring fills with reading progress ================= */
{
  const btn = $('#toTop'), prog = btn.querySelector('.prog'), C = 2 * Math.PI * 21;
  prog.style.strokeDasharray = C;
  let raf = 0;
  const update = () => {
    raf = 0;
    const h = document.documentElement, p = h.scrollTop / Math.max(1, h.scrollHeight - innerHeight);
    prog.style.strokeDashoffset = (C * (1 - p)).toFixed(1);
    btn.classList.toggle('show', h.scrollTop > innerHeight * 0.8);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, {passive:true});
  addEventListener('resize', update); update();
  btn.addEventListener('click', () => {
    window.scrollTo({top:0, behavior:reduced ? 'auto' : 'smooth'});
    $('nav.top .brand').focus({preventScroll:true});
  });
}
