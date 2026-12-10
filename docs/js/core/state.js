/* ================= shared state ================= */
const HI = D.hires.sources.map(s => s.id), EVERY = D.hires.sources.filter(s => s.group === 'everyday').map(s => s.id);
const GROUPS = [['everyday','Everyday photos'],['redgreen','Red–green shades'],['blueyellow','Blue–yellow shades']];
const st = {type:'deuteranopia', set:'hi', img:HI[1], method:'ae', view:'normal', color:'#c8503c', metric:'loss',
  plate:{text:'74', scheme:'confusion', size:8, variety:0.6, gap:1.8, jitter:0.28, hue:0, sat:0, seed:20250703}, tryMode:'colorfit', tryView:'normal', tryImg:null, crop:[0.5,0.45]};
const press = (sel, attr, val) => $$(sel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === val)));
const onSeg = (sel, fn) => $(sel).addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) fn(b); });
$$('[data-ctl=type]').forEach(el => {
  el.innerHTML = T.map(t => `<button data-t="${t}">${TN[t]}</button>`).join('');
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.type = b.dataset.t; renderAll(); } });
});
