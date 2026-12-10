/* ================= hard cases: shade-mixing photos ================= */
const shade = makeCmp($('#shadeCmp'));
const SGRP = {redgreen:['protanopia','deuteranopia'], blueyellow:['tritanopia']};
const SNAME = {dal:'Daltonize formula', ae:'Autoencoder', enchroma:'EnChroma CX1', vino:'VINO'};
const sIds = g => D.hires.sources.filter(s => s.group === g).map(s => s.id);
st.sset = 'redgreen'; st.simg = sIds('redgreen')[0]; st.smeth = 'ae'; st.sview = 'sim';
function shadeThumbs() { $('#thumbsS').innerHTML = sIds(st.sset).map(thumbBtn).join(''); }
shadeThumbs();
$('#thumbsS').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.simg = b.dataset.i; renderShades(); } });
onSeg('#shadeSet', b => {
  st.sset = b.dataset.s; st.simg = sIds(st.sset)[0]; shadeThumbs();
  if (!SGRP[st.sset].includes(st.type)) { st.type = SGRP[st.sset].at(-1); renderAll(); } else renderShades();
});
onSeg('#shadeMeth', b => { st.smeth = b.dataset.m; renderShades(); });
onSeg('#shadeView', b => { st.sview = b.dataset.v; renderShades(); });
const shadeSrc = (id, m, k) => m === 'ae' ? `img/hires/${id}_${k}_full.jpg` : m === 'dal' ? `img/hires/${id}_orig.jpg` : `img/hires/${id}_${m}.jpg`;
const GMK = {dal:'formula', ae:'autoencoder', enchroma:'enchroma', vino:'vino'};
let shTok = 0;
async function renderShades() {
  const k = TK[st.type], id = st.simg, m = st.smeth, sim = st.sview === 'sim', src = srcOf(id);
  press('#shadeSet','s',st.sset); press('#shadeMeth','m',m); press('#shadeView','v',st.sview);
  $$('#thumbsS button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.i === id)));
  shade.set({src:`img/hires/${id}_orig.jpg`, filter: sim ? `url(#sim-${k})` : 'none'}, {src:shadeSrc(id, m, k), filter:methodFilter(m, sim, k)},
    ['Original', SNAME[m]], sim ? `Both halves as a viewer with ${st.type} would see them` : '');
  const off = !SGRP[st.sset].includes(st.type);
  $('#shadeCap').innerHTML = `${esc(src.title)}. Photo by <a href="${esc(src.url)}">${esc(src.author)}</a>, ${esc(src.license)}, via Wikimedia Commons.` + (off ? ` <b>This set was chosen for ${SGRP[st.sset].join(' and ')}</b>; for ${st.type} it is not a hard case.` : '');
  $('#gainCap').textContent = `Change delivered by ${SNAME[m] === 'Daltonize formula' ? 'the formula' : SNAME[m]}`;
  /* per-photo table */
  const R = GH.rows.filter(r => r.image === id && r.type === st.type), P = D.hires.rows.find(r => r.image === id && r.type === st.type && r.mode === 'full');
  const cols = [['formula','Formula'],['autoencoder','Autoencoder'],['enchroma','EnChroma'],['vino','VINO']];
  const mets = [['DeltaE','ΔE 2000 ↓',2,'low'],['CCI','Colour confusion index ↓',4,'low'],['SSIM','SSIM ↑',3,'high'],['Contrast','Michelson contrast ↑',3,'high']];
  let h = `<thead><tr><th></th>${cols.map(([c, n]) => `<th class="r"${GMK[m] === c ? ' style="color:var(--ae)"' : ''}>${n}</th>`).join('')}</tr></thead><tbody>`;
  for (const [key, label, dp, dir] of mets) {
    const v = cols.map(([c]) => (R.find(r => r.method === c) || {})[key]), ok = v.filter(x => x != null), best = dir === 'low' ? Math.min(...ok) : Math.max(...ok);
    h += `<tr><td>${label}</td>${v.map(x => `<td class="r num"${x === best ? ' style="font-weight:700"' : ''}>${x == null ? '–' : x.toFixed(dp)}</td>`).join('')}</tr>`;
  }
  if (P) h += `<tr><td>PSNR to the formula ↑</td><td></td><td class="r num">${P.psnr.toFixed(1)} dB</td><td></td><td></td></tr>`;
  $('#shadeTbl').innerHTML = h + '</tbody>';
  renderShadeSum();
  /* loss / gain maps, live */
  const tok = ++shTok;
  try {
    const [oi, mi] = await Promise.all([loadImg(`img/hires/${id}_orig.jpg`), loadImg(shadeSrc(id, m, k))]);
    if (tok !== shTok) return;
    const w = 360, hh = Math.round(w * oi.naturalHeight / oi.naturalWidth);
    const po = drawTo(oi, w, hh), ps = transformPixels(po, k, 'sim'), pm = m === 'dal' ? transformPixels(po, k, 'ds') : transformPixels(drawTo(mi, w, hh), k, 'sim');
    const n = w * hh, lost = new Float32Array(n), gain = new Float32Array(n), a = po.data, b = ps.data, c = pm.data;
    let sl = 0, sg = 0, sgl = 0, nl = 0;
    for (let i = 0; i < n; i++) {
      const j = 4*i, A = [LIN[a[j]], LIN[a[j+1]], LIN[a[j+2]]], B = [LIN[b[j]], LIN[b[j+1]], LIN[b[j+2]]], C = [LIN[c[j]], LIN[c[j+1]], LIN[c[j+2]]];
      lost[i] = dE(A, B); gain[i] = dE(B, C); sl += lost[i]; sg += gain[i];
      if (lost[i] > 8) { sgl += gain[i]; nl++; }
    }
    for (const [cv, arr] of [['#lossMap', lost], ['#gainMap', gain]]) {
      const el = $(cv); el.width = w; el.height = hh; const x = el.getContext('2d'), im = x.createImageData(w, hh);
      for (let i = 0; i < n; i++) { const v = Math.round(255 * Math.min(1, Math.sqrt(arr[i] / 30))); im.data[4*i] = im.data[4*i+1] = im.data[4*i+2] = v; im.data[4*i+3] = 255; }
      x.putImageData(im, 0, 0);
    }
    const share = Math.round(100 * nl / n), inLoss = sg > 0 ? Math.round(100 * sgl / sg) : 0;
    $('#lossTxt').innerHTML = `This viewer loses a noticeable amount of colour (ΔE above 8) on <b>${share}%</b> of the photo, ${(sl / n).toFixed(1)} on average. ${SNAME[m]} changes what they see by ${(sg / n).toFixed(1)} on average, and <b>${inLoss}%</b> of that change falls on those pixels. A change spread evenly over the photo would put only ${share}% there.`;
  } catch (e) { $('#lossTxt').textContent = ''; }
}
function renderShadeSum() {
  const g = st.sset, t = st.type, S = D.shades.glasses[g], Pn = D.shades.psnr[g][`${t}/full`];
  $('#shadeSumTitle').textContent = `Mean over the six ${g === 'redgreen' ? 'red–green' : 'blue–yellow'} photos, ${t}`;
  const cols = [['formula','Formula'],['autoencoder','Autoencoder'],['enchroma','EnChroma CX1'],['vino','VINO']];
  let h = `<thead><tr><th>Metric</th><th>Better when</th>${cols.map(([, n]) => `<th class="r">${n}</th>`).join('')}<th class="r">Everyday photos: best</th></tr></thead><tbody>`;
  const wins = {};
  for (const [key, label, dir, dp] of GM) {
    const v = cols.map(([c]) => S[`${t}/${c}`][key]), best = dir === 'low' ? Math.min(...v) : Math.max(...v);
    const ev = cols.map(([c]) => GH.summary[`${t}/${c}`][key]), eb = dir === 'low' ? Math.min(...ev) : Math.max(...ev);
    cols.forEach(([c, n], i) => { if (v[i] === best) (wins[n] = wins[n] || []).push(label.split(' (')[0].replace(' to the simulated original', '')); });
    h += `<tr><td>${label}</td><td class="mute">${dir === 'low' ? 'lower' : 'higher'}</td>${v.map(x => `<td class="r num"${x === best ? ' style="font-weight:700"' : ''}>${x.toFixed(dp)}</td>`).join('')}<td class="r mute">${cols[ev.indexOf(eb)][1]}</td></tr>`;
  }
  $('#shadeSum').innerHTML = h + '</tbody>';
  $('#shadeFinding').textContent = `Best on this set: ${Object.entries(wins).map(([n, l]) => `${n} on ${l.join(', ')}`).join('; ')}. The autoencoder reproduces the formula at ${Pn.psnr.toFixed(1)} dB PSNR on these photos.` + (S[`${t}/formula`].DeltaE < 2 ? ` The formula changes these photos very little for ${t} (ΔE ${S[`${t}/formula`].DeltaE.toFixed(1)}): its error matrix sends the lost information back into a channel this viewer cannot see, so the autoencoder, trained to copy it, inherits the weakness. Its good ΔE and SSIM scores here mean it barely changed the photo, not that it helped.` : '');
}
