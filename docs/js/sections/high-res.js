/* ================= high-resolution test ================= */
const MODES = [['full','Fully convolutional','var(--ae)'],['colorfit','Colour-fit','var(--ink)'],['residual','Residual','var(--bg)'],['lowres','Resize to 256 and back','var(--mute)']];
$('#hiLegend').innerHTML = MODES.map(([m, n, c]) => `<span><i class="dot" style="background:${c}${m === 'residual' ? ';box-shadow:inset 0 0 0 2px var(--ae)' : ''}"></i>${n}</span>`).join('');
function dotChart(sel, key, lo, hi, fmt) {
  const s = $(sel + ' svg'), W = s.clientWidth, H = s.clientHeight, m = {l: 104, r: 16, t: 8, b: 30}, iw = W - m.l - m.r, rh = (H - m.t - m.b) / 3;
  if (W < 50) return;
  const X = v => m.l + (v - lo) / (hi - lo) * iw; let g = '';
  const n = W < 520 ? 3 : 6, step = (hi - lo) / n;
  for (let i = 0; i <= n; i++) { const v = lo + i*step; g += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--rule)"/><text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${fmt(v)}</text>`; }
  T.forEach((t, i) => {
    const y = m.t + rh * (i + 0.5), vals = MODES.map(([md]) => D.hires.summary[`${t}/${md}`][key]);
    g += `<text x="0" y="${y + 5}" class="lab">${TN[t]}</text><line x1="${X(Math.min(...vals))}" x2="${X(Math.max(...vals))}" y1="${y}" y2="${y}" stroke="var(--rule)" stroke-width="2"/>`;
    MODES.forEach(([md, nm, c], j) => { const v = vals[j]; g += `<circle cx="${X(v)}" cy="${y}" r="${t === st.type ? 8 : 6.5}" fill="${c}" stroke="${md === 'residual' ? 'var(--ae)' : 'var(--bg)'}" stroke-width="2"><title>${nm}: ${key === 'psnr' ? v.toFixed(2) + ' dB' : v.toFixed(3)}</title></circle>`; });
  });
  s.innerHTML = g;
}
const drawHi = () => { dotChart('#hiPsnr', 'psnr', 22, 34, v => v.toFixed(0)); dotChart('#hiSsim', 'ssim', 0.6, 1, v => v.toFixed(2)); };
const roHi1 = new ResizeObserver(drawHi); roHi1.observe($('#hiPsnr svg')); roHi1.observe($('#hiSsim svg'));
function renderHiTable() {
  const S = D.hires.summary, best = {};
  for (const t of T) for (const k of ['psnr','ssim']) best[t+k] = Math.max(...MODES.map(([m]) => S[`${t}/${m}`][k]));
  $('#hiTable').innerHTML = `<thead><tr><th>Mode</th>${T.map(t => `<th class="r">${TN[t]} PSNR</th><th class="r">SSIM</th>`).join('')}<th class="r">Time per photo</th></tr></thead><tbody>` +
    MODES.map(([m, n]) => `<tr><td>${n}</td>${T.map(t => { const v = S[`${t}/${m}`]; return `<td class="r num"${v.psnr === best[t+'psnr'] ? ' style="font-weight:700"' : ''}>${v.psnr.toFixed(1)} dB</td><td class="r num"${v.ssim === best[t+'ssim'] ? ' style="font-weight:700"' : ''}>${v.ssim.toFixed(3)}</td>`; }).join('')}<td class="r num">${Math.round(1000 * T.reduce((a,t) => a + S[`${t}/${m}`].seconds, 0) / 3)} ms</td></tr>`).join('') + '</tbody>';
  $('#hiNote').textContent = `Mean of ${EVERY.length} everyday photos per cell, timed on ${D.hires.device === 'mps' ? 'an Apple M5 GPU (PyTorch MPS)' : D.hires.device}. Best in each column in bold. Full gives the highest PSNR; colour-fit gives the highest SSIM, because it keeps every edge of the original and changes only colour.`;
  $('#credits').innerHTML = 'Everyday photos from Unsplash via Lorem Picsum: ' + D.hires.sources.filter(s => s.group === 'everyday').map(s => `<a href="${esc(s.url)}">${esc(s.author)}</a>`).join(', ') + '. Shade photos from Wikimedia Commons: ' + D.hires.sources.filter(s => s.group !== 'everyday').map(s => `<a href="${esc(s.url)}">${esc(s.author)}</a> (${esc(s.license)})`).join(', ') + '.';
}
function renderCrops() {
  const id = st.set === 'hi' ? st.img : HI[0], k = TK[st.type], [fx, fy] = st.crop;
  if ($('#cropImg').getAttribute('src') !== `img/hires/${id}_orig.jpg`) $('#cropImg').src = `img/hires/${id}_orig.jpg`;
  const src = D.hires.sources.find(s => s.id === id);
  $('#cropName').textContent = `Photo by ${src.author}. Crops are 1:1 at 1400 px wide. Pick another high-resolution photo at the top of the page.`;
  const set = (el, url, filt) => { el.style.backgroundImage = `url("${url}")`; el.style.filter = filt; };
  set($('#cp0'), `img/hires/${id}_orig.jpg`, `url(#dal-${k})`); set($('#cp1'), `img/hires/${id}_${k}_full.jpg`, 'none'); set($('#cp2'), `img/hires/${id}_${k}_colorfit.jpg`, 'none');
  const ar = src.h / 2400, IW = 1400, IH = Math.round(1400 * ar);
  const box = $('#cp0').clientWidth || 200;
  const cx = Math.min(IW - box/2, Math.max(box/2, fx * IW)), cy = Math.min(IH - box/2, Math.max(box/2, fy * IH));
  ['#cp0','#cp1','#cp2'].forEach(s => { $(s).style.backgroundSize = `${IW}px ${IH}px`; $(s).style.backgroundPosition = `${-(cx - box/2)}px ${-(cy - box/2)}px`; });
  const ov = $('#cropOv'), ow = ov.clientWidth, oh = ow * ar, bx = $('#cropBox');
  bx.style.left = ((cx - box/2) / IW * ow) + 'px'; bx.style.top = ((cy - box/2) / IH * oh) + 'px'; bx.style.width = (box / IW * ow) + 'px'; bx.style.height = (box / IH * oh) + 'px';
}
$('#cropOv').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); st.crop = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; renderCrops(); });
const roCrop = new ResizeObserver(renderCrops); roCrop.observe($('#crops'));
