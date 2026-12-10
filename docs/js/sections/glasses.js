/* ================= glasses ================= */
function wl2rgb(w) {
  let r = 0, g = 0, b = 0;
  if (w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = (510 - w) / 20; } else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = (645 - w) / 65; } else r = 1;
  const f = w < 420 ? 0.3 + 0.7 * (w - 380) / 40 : w > 680 ? 0.3 + 0.7 * (700 - w) / 20 : 1;
  return `rgb(${[r,g,b].map(c => Math.round(255 * Math.pow(c * f, 0.8))).join(',')})`;
}
function drawSpec() {
  const s = $('#specFig svg'), W = s.clientWidth, H = s.clientHeight, m = {l:44, r:W < 520 ? 16 : 92, t:16, b:52}, iw = W - m.l - m.r, ih = H - m.t - m.b;
  if (W < 50) return;
  const X = w => m.l + (w - 380) / 320 * iw, Y = v => m.t + (1 - v) * ih;
  let g = '';
  for (let v = 0; v <= 1.001; v += 0.25) g += `<line x1="${m.l}" x2="${m.l + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v*100)}%</text>`;
  for (let w = 380; w < 700; w += 4) g += `<rect x="${X(w)}" y="${H - m.b + 6}" width="${iw/80 + 0.6}" height="10" fill="${wl2rgb(w + 2)}"/>`;
  for (let w = 400; w <= 700; w += W < 520 ? 100 : 50) g += `<text x="${X(w)}" y="${H - m.b + 32}" text-anchor="middle">${w}</text>`;
  g += `<text x="${m.l + iw}" y="${H - 4}" text-anchor="end">Wavelength, nm</text>`;
  [['S cone',420],['M',534],['L',564]].forEach(([n,w]) => g += `<line x1="${X(w)}" x2="${X(w)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--mute)" stroke-dasharray="1 4"/><text x="${X(w) + (n === 'M' ? -4 : 4)}" y="${m.t + 12}" text-anchor="${n === 'M' ? 'end' : 'start'}" class="halo">${n}</text>`);
  const line = (pts, dash) => `<path d="M${pts.filter(p => p[0] <= 700).map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' L')}" fill="none" stroke="var(--gl)" stroke-width="2.5"${dash ? ' stroke-dasharray="6 4"' : ''}/>`;
  g += line(D.spectra.enchroma) + line(D.spectra.vino, true);
  if (W >= 520) { const e = D.spectra.enchroma.filter(p => p[0] <= 700).at(-1), v = D.spectra.vino.filter(p => p[0] <= 700).at(-1); const ey = Y(e[1]), vy = Y(v[1]), sep = Math.abs(ey - vy) < 18 ? 9 : 0;
    g += `<text x="${X(e[0]) + 6}" y="${ey + 4 - sep}" class="lab">EnChroma</text><text x="${X(v[0]) + 6}" y="${vy + 4 + sep}" class="lab">VINO</text>`; }
  s.innerHTML = g;
}
const roSpec = new ResizeObserver(drawSpec); roSpec.observe($('#specFig svg'));
st.gview = 'normal';
const GH = D.glasses_hires;
$('#gainText').textContent = `EnChroma multiplies the L, M and S signals by ${GH.gains.enchroma.map(v => v.toFixed(2)).join(', ')} and VINO by ${GH.gains.vino.map(v => v.toFixed(2)).join(', ')}; each colour channel is then rescaled to its maximum`;
onSeg('#gViewSeg', b => { st.gview = b.dataset.v; renderFive(); });
function renderFive() {
  const k = TK[st.type], sim = st.gview === 'sim';
  press('#gViewSeg','v',st.gview);
  const P = [['Original','orig'],['Daltonize formula','dal'],['Autoencoder','ae'],['EnChroma CX1','enchroma'],['VINO','vino']];
  $('#five').innerHTML = P.map(([n, m]) => {
    const src = m === 'orig' ? origSrc() : methodSrc(m), f = m === 'orig' ? (sim ? `url(#sim-${k})` : 'none') : methodFilter(m, sim, k);
    return `<figure><img src="${src}" style="filter:${f}" alt="${n}${sim ? ', simulated ' + st.type : ''}" loading="lazy"><figcaption>${n}${sim ? ', as seen' : ''}</figcaption></figure>`;
  }).join('');
}
const GM = [['DeltaE','ΔE 2000 to the simulated original','low',2],['CCI','Colour confusion index','low',4],['SSIM','SSIM to the simulated original','high',3],['Contrast','Michelson contrast','high',3],['Color_Variance','Colour variance (CVD-weighted)','high',0],['Distinct_Colors','Distinct colours (DBSCAN)','high',2]];
const GMETH = [['formula','Formula'],['autoencoder','Autoencoder'],['enchroma','EnChroma CX1'],['vino','VINO']];
function renderGTable() {
  const S = GH.summary, t = st.type, wins = {};
  let h = `<thead><tr><th>${TN[t]}</th><th>Better when</th>${GMETH.map(([, n]) => `<th class="r">${n}</th>`).join('')}</tr></thead><tbody>`;
  for (const [key, label, dir, dp] of GM) {
    const vals = GMETH.map(([m]) => S[`${t}/${m}`][key]), best = dir === 'low' ? Math.min(...vals) : Math.max(...vals);
    GMETH.forEach(([m], i) => { if (vals[i] === best) wins[m] = (wins[m] || []).concat(label.split(' (')[0].replace(' to the simulated original', '')); });
    h += `<tr><td>${label}</td><td class="mute">${dir === 'low' ? 'lower' : 'higher'}</td>${vals.map(v => `<td class="r num"${v === best ? ' style="font-weight:700"' : ''}>${v.toFixed(dp)}</td>`).join('')}</tr>`;
  }
  $('#gTable').innerHTML = h + '</tbody>';
  const list = GMETH.filter(([m]) => wins[m]).map(([m, n]) => `${n} on ${wins[m].join(', ')}`).join('; ');
  $('#gFinding').textContent = `For ${t}, the best scores go to: ${list}. The autoencoder's scores sit close to the formula's, as expected from a network trained to imitate it. EnChroma changes the photos least for the red–green types, which the closeness metrics reward; VINO's strong tint raises contrast at a large cost in ΔE and SSIM.`;
}
