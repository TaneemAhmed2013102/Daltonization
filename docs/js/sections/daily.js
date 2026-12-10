/* ================= daily training ================= */
function renderDaily() {
  const H = D.continual.history, rounds = [...new Set(H.map(h => h.time))];
  $('#histTable').innerHTML = `<thead><tr><th>Day</th><th>Deficiency</th><th class="r">Holdout PSNR, dB</th><th class="r">1 − MS-SSIM</th><th>Result</th></tr></thead><tbody>` +
    H.map(h => `<tr${h.type === st.type ? ' style="font-weight:600"' : ''}><td>${rounds.indexOf(h.time) + 1}</td><td>${TN[h.type]}</td><td class="r num">${h.before.psnr_full.toFixed(2)} → ${h.after.psnr_full.toFixed(2)}</td><td class="r num">${h.before.loss256.toFixed(4)} → ${h.after.loss256.toFixed(4)}</td><td>${h.promoted ? 'Promoted' : 'Kept'}</td></tr>`).join('') + '</tbody>';
}
function drawDaily() {
  const s = $('#dailyFig svg'), W = s.clientWidth, H = s.clientHeight, U = D.continual.unseen_hires, m = {l:104, r:56, t:10, b:40}, iw = W - m.l - m.r, rh = (H - m.t - m.b) / 3;
  if (W < 50) return;
  const lo = 29, hi = 35, X = v => m.l + (v - lo) / (hi - lo) * iw; let g = '';
  for (let v = lo; v <= hi; v += (W < 520 ? 2 : 1)) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--rule)"/><text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`;
  g += `<text x="${m.l + iw}" y="${H - 2}" text-anchor="end">PSNR, dB</text>`;
  T.forEach((t, i) => {
    const y = m.t + rh * (i + 0.5), a = U[`${t}/original`].psnr, b = U[`${t}/continual`].psnr;
    g += `<text x="0" y="${y + 5}" class="lab">${TN[t]}</text><line x1="${X(a) + 8}" x2="${X(b) - 11}" y1="${y}" y2="${y}" stroke="var(--ae)" stroke-width="2.5" marker-end="url(#ah2)"/>`;
    g += `<circle cx="${X(a)}" cy="${y}" r="7" fill="var(--mute)" stroke="var(--bg)" stroke-width="2"><title>Before: ${a.toFixed(2)} dB</title></circle><circle cx="${X(b)}" cy="${y}" r="8" fill="var(--ae)" stroke="var(--bg)" stroke-width="2"><title>After: ${b.toFixed(2)} dB</title></circle>`;
    g += `<text x="${X(b) + 14}" y="${y + 5}" class="lab">+${(b - a).toFixed(1)}</text>`;
  });
  s.innerHTML = `<defs><marker id="ah2" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L8 4 L0 8z" fill="var(--ae)"/></marker></defs>` + g;
}
const roDaily = new ResizeObserver(drawDaily); roDaily.observe($('#dailyFig svg'));
