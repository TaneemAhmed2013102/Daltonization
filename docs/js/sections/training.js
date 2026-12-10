/* ================= training chart ================= */
const MET = {loss:['train_loss','val_loss','1 − MS-SSIM',4], psnr:['train_psnr','val_psnr','PSNR dB',2], lpips:['train_lpips','val_lpips','LPIPS',4]};
onSeg('#metricSeg', b => { st.metric = b.dataset.k; drawTrain(); });
const niceStep = x => { const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; };
function drawTrain() {
  press('#metricSeg','k',st.metric);
  const s = $('#trainFig svg'), W = s.clientWidth, H = s.clientHeight, tr = D.training[st.type], ep = tr.epochs, [tk, vk, lab, dp] = MET[st.metric];
  if (W < 50) return;
  const m = {l:52, r:20, t:14, b:34}, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const vals = ep.flatMap(e => [e[tk], e[vk]]), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08;
  const y0 = lo - pad, y1 = hi + pad, X = e => m.l + (e - 1) / (tr.early_stop - 1) * iw, Y = v => m.t + (1 - (v - y0) / (y1 - y0)) * ih;
  const step = niceStep((y1 - y0) / 5); let g = '';
  for (let v = Math.ceil(y0/step)*step; v <= y1; v += step) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(3)}</text>`;
  const xs = W < 520 ? 10 : 5;
  for (let e = xs; e <= tr.early_stop; e += xs) g += `<text x="${X(e)}" y="${H - m.b + 20}" text-anchor="middle">${e}</text>`;
  g += `<text x="${m.l}" y="${H - 4}">Epoch</text>`;
  const path = k => 'M' + ep.map(e => `${X(e.epoch).toFixed(1)} ${Y(e[k]).toFixed(1)}`).join(' L');
  const saved = tr.saved, best = ep.find(e => e.epoch === saved);
  g += `<path d="${path(tk)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 4"/><path d="${path(vk)}" fill="none" stroke="var(--ae)" stroke-width="2.5"/>`;
  if (best) g += `<circle cx="${X(best.epoch)}" cy="${Y(best[vk])}" r="5" fill="var(--ae)" stroke="var(--bg)" stroke-width="2"/>`;
  g += `<line x1="${X(tr.early_stop)}" x2="${X(tr.early_stop)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink)" stroke-dasharray="2 3"/><text x="${X(tr.early_stop) - 6}" y="${m.t + 12}" text-anchor="end" class="lab halo">Stopped at epoch ${tr.early_stop}</text>`;
  g += `<line id="hx" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink)" opacity="0"/><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent" id="hit"/>`;
  s.innerHTML = g;
  $('#trainNote').textContent = best ? `Best checkpoint: epoch ${saved}, validation ${lab} ${best[vk].toFixed(dp)}` : `Best checkpoint: epoch ${saved}, the final epoch, which the log stops before printing`;
  const tip = $('#trainTip'), hx = s.querySelector('#hx'), hit = s.querySelector('#hit');
  const move = ev => {
    const r = s.getBoundingClientRect(), px = ev.clientX - r.left;
    const e = ep[Math.max(0, Math.min(ep.length - 1, Math.round((px - m.l) / iw * (tr.early_stop - 1))))];
    hx.setAttribute('x1', X(e.epoch)); hx.setAttribute('x2', X(e.epoch)); hx.setAttribute('opacity', .4);
    tip.innerHTML = `<b>Epoch ${e.epoch}</b><br>Validation ${e[vk].toFixed(dp)}<br>Training ${e[tk].toFixed(dp)}`;
    tip.style.display = 'block'; const tw = tip.offsetWidth;
    tip.style.left = Math.min(W - tw, Math.max(0, X(e.epoch) + (X(e.epoch) > W/2 ? -tw - 12 : 12))) + 'px'; tip.style.top = (m.t + 8) + 'px';
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { tip.style.display = 'none'; hx.setAttribute('opacity', 0); });
}
const roTrain = new ResizeObserver(drawTrain); roTrain.observe($('#trainFig svg'));
function renderTest() {
  const rows = T.map(t => { const r = D.test[t]; return `<tr${t === st.type ? ' style="font-weight:600"' : ''}><td>${TN[t]}</td><td class="r num">${r.ssim.toFixed(4)}</td><td class="r num">${(1 - r.msssim_loss).toFixed(4)}</td><td class="r num">${r.psnr.toFixed(2)} dB</td><td class="r num">${r.lpips.toFixed(4)}</td><td class="r num">${r.ms_batch.toFixed(1)} ms</td><td class="r num">${r.fps.toFixed(0)}</td><td class="r num">${D.training[t].early_stop}</td></tr>`; }).join('');
  $('#testTable').innerHTML = `<thead><tr><th>Deficiency</th><th class="r">SSIM</th><th class="r">MS-SSIM</th><th class="r">PSNR</th><th class="r">LPIPS</th><th class="r">Per batch of 16</th><th class="r">Images/s</th><th class="r">Epochs trained</th></tr></thead><tbody>${rows}</tbody>`;
}
