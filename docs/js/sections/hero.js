/* ================= hero ================= */
const hero = makeCmp($('#heroCmp'));
const srcOf = id => D.hires.sources.find(s => s.id === id);
const thumbBtn = id => { const s = srcOf(id); return `<button data-i="${id}" aria-label="${esc(s.title || 'Photo')} by ${esc(s.author)}" title="${esc(s.title || '')}"><img src="img/hires/${id}_orig.jpg" alt="" loading="lazy"></button>`; };
const thumbHTML = groups => groups.map(([g, n]) => `<span class="tg">${n}</span>` + D.hires.sources.filter(s => s.group === g).map(s => thumbBtn(s.id)).join('')).join('');
['#thumbsHi','#thumbsG','#thumbsSc'].forEach(sel => {
  $(sel).innerHTML = thumbHTML(GROUPS);
  $(sel).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.img = b.dataset.i; renderHero(); drawScatter(); renderCrops(); renderFive(); });
});
onSeg('#methodSeg', b => { st.method = b.dataset.m; renderHero(); });
onSeg('#viewSeg', b => { st.view = b.dataset.v; renderHero(); });
const origSrc = () => `img/hires/${st.img}_orig.jpg`;
const aeSrc = () => `img/hires/${st.img}_${TK[st.type]}_full.jpg`;
const methodSrc = m => m === 'ae' ? aeSrc() : m === 'dal' ? origSrc() : `img/hires/${st.img}_${m}.jpg`;
const methodFilter = (m, sim, k) => m === 'dal' ? `url(#${sim ? 'ds' : 'dal'}-${k})` : sim ? `url(#sim-${k})` : 'none';
const MNAME = {ae:'Autoencoder', dal:'Daltonize formula', enchroma:'EnChroma CX1 glasses', vino:'VINO glasses'};
const VIEWTXT = {p:'an estimate of what a person without working red-sensitive (L) cones sees. Reds darken and merge with greens and browns into yellows and olives.',
  d:'an estimate of what a person without working green-sensitive (M) cones sees. Reds and greens merge into yellows and browns of similar lightness.',
  t:'an estimate of what a person without working blue-sensitive (S) cones sees. Blues merge with greens, and yellows with pinks.'};
function renderHero() {
  const k = TK[st.type], sim = st.view === 'sim';
  press('#methodSeg','m',st.method); press('#viewSeg','v',st.view);
  $$('#thumbsHi button, #thumbsG button, #thumbsSc button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.i === st.img)));
  const typed = st.method === 'ae' || st.method === 'dal' ? ` (${st.type})` : '';
  hero.set({src:origSrc(), filter: sim ? `url(#sim-${k})` : 'none'}, {src:methodSrc(st.method), filter:methodFilter(st.method, sim, k)},
    ['Original', MNAME[st.method] + typed], sim ? `Both halves as a viewer with ${st.type} would see them` : '');
  const src = srcOf(st.img);
  $('#heroCap').textContent = `Drag across the image to compare. Photo by ${src.author} (${src.site}${src.group === 'everyday' ? '' : ', ' + src.license}), 2400×${src.h}. The autoencoder ran on the full-size photo; the formula and the simulation run live in your browser.`;
  $('#viewNote').innerHTML = sim
    ? `<p><b>Simulated ${st.type}:</b> ${VIEWTXT[k]}</p><p class="small mute">Where the right half shows differences the left half lacks, the correction has given the viewer information back. <a href="#basics">What these terms mean</a></p>`
    : `<p><b>Normal vision:</b> the pixels exactly as stored in the file, as a person with typical three-cone colour vision sees them. Switch to <i>Simulated</i> to see the same comparison through the eyes of a viewer with ${st.type}. <a href="#basics">What these terms mean</a></p>`;
}
