/* ================= how daltonization works ================= */
/* colours each viewer actually confuses: red–green families for protan/deutan, blue–yellow for tritan */
const PRESETS = {
  rg:[['#d1342c','Tomato red'],['#3f9b3f','Leaf green'],['#e8772e','Orange'],['#8f5a2a','Brown'],['#9bbf2e','Yellow-green'],['#d85c86','Pink'],['#7a4fa8','Purple'],['#2f6fd0','Blue']],
  t:[['#2f6fd0','Sky blue'],['#1fa39a','Teal'],['#47a447','Green'],['#f2c12e','Yellow'],['#8a5fbf','Violet'],['#e86fa8','Pink'],['#e8772e','Orange'],['#d1342c','Red']]
};
const presetSet = () => PRESETS[TK[st.type] === 't' ? 't' : 'rg'];
let colorEdited = false, presetKey = null;
$('#presets').innerHTML = '<span class="pbtns"></span><input type="color" id="pick" aria-label="Any colour">';
$('#pick').addEventListener('input', e => { st.color = e.target.value; colorEdited = true; markPresets(); renderPipe(); });
function markPresets() { document.querySelectorAll('#presets .pbtns button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === st.color))); }
function renderPresets() {
  /* the picker input is never rebuilt, so dragging inside it keeps working */
  const key = TK[st.type] === 't' ? 't' : 'rg', set = PRESETS[key];
  if (key !== presetKey) { presetKey = key; $('#presets .pbtns').innerHTML = set.map(([c, n]) => `<button style="background:${c}" data-c="${c}" aria-label="${n}" title="${n}"></button>`).join(''); }
  if (!colorEdited) st.color = set[0][0];
  if ($('#pick').value !== st.color) $('#pick').value = st.color;
  markPresets();
}
$('#presets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.color = b.dataset.c; colorEdited = true; renderPresets(); renderPipe(); } });
const swatch = v => `<div class="sw" style="background:${hexOf(v)}"></div><span class="hex">${hexOf(v).toUpperCase()}</span>`;
const swatch2 = (a, b, la, lb) => `<div class="sw2"><div><i style="background:${hexOf(a)}"></i><span>${la}</span></div><div><i style="background:${hexOf(b)}"></i><span>${lb}</span></div></div>`;
const bars = (names, vals, opts = {}) => `<div class="bars">${names.map((n,i) => {
  const v = vals[i], mx = opts.max || 1;
  const style = opts.signed ? (v >= 0 ? `left:50%;width:${Math.min(50, v/mx*50)}%` : `right:50%;width:${Math.min(50, -v/mx*50)}%`) : `left:0;width:${Math.min(100, Math.max(0, v)/mx*100)}%`;
  const cls = opts.miss === i ? ' class="miss"' : '';
  return `<span>${n}</span><span class="t${opts.signed ? ' sg' : ''}"><i${cls} style="${style}"></i></span><span class="v">${v.toFixed(3)}</span>`;
}).join('')}</div>`;
const MISSING = {p:0, d:1, t:2};
const REBUILD = {p:'L = 0.908 M + 0.008 S', d:'M = 1.101 L − 0.009 S', t:'S = −0.158 L + 1.195 M'};
function renderPipe() {
  const k = TK[st.type], lin = linOfHex(st.color);
  const lms = mv(R, lin), lmsS = mv(CB[k], lms), sim = clamp(mv(Li, lmsS));
  const err = lin.map((x,i) => x - sim[i]), shift = mv(E, err), dal = clamp(lin.map((x,i) => x + shift[i])), ds = simC(k, dal);
  const mx = Math.max(...lms, ...lmsS, 0.05), emx = Math.max(...err.map(Math.abs), ...shift.map(Math.abs), 0.05);
  const cone = ['L','M','S'][MISSING[k]];
  const cards = [
    ['Your colour', swatch(lin), 'As stored in the image (sRGB), decoded to linear light first.'],
    ['Cone signals', bars(['L','M','S'], lms, {max:mx}), 'How strongly each cone type responds (RGB → LMS).'],
    [`${cone} cone missing`, bars(['L','M','S'], lmsS, {max:mx, miss:MISSING[k]}), `The missing signal is rebuilt from the others: ${REBUILD[k]}.`],
    ['What they see', swatch2(lin, sim, 'Original', 'As they see it'), `Back to RGB: the colour a viewer with ${st.type} perceives. ΔE ${dE(lin, sim).toFixed(1)} from the original.`],
    ['Information lost', bars(['R','G','B'], err, {signed:true, max:emx}), 'Original minus simulation: exactly what the viewer cannot see.'],
    ['Moved where they can see it', bars(['R','G','B'], shift, {signed:true, max:emx}), 'Error × modification matrix: red error goes into green and blue at 70%.'],
    ['Daltonized colour', swatch2(lin, dal, 'Original', 'Daltonized'), 'Original plus the shifted error, clipped to the screen gamut.'],
    ['Daltonized, as they see it', swatch2(sim, ds, 'Before', 'After'), dE(sim, ds) >= 3 ? `ΔE ${dE(sim, ds).toFixed(1)} from what they saw before, so the hidden difference becomes a visible one.` : `Only ΔE ${dE(sim, ds).toFixed(1)} from what they saw before. ${k === 't' ? 'For tritanopia the formula pushes the lost information back into blue, which this viewer cannot see.' : 'This colour lost little to begin with.'}`]
  ];
  if ($('#mxWork')) queueMicrotask(renderMath);
  $('#pipe').innerHTML = cards.map(([h, body, p]) => `<div class="card"><h3>${h}</h3>${body}<p>${p}</p></div>`).join('');
}
function confusionPartner(k, lin) {
  /* move only along the missing cone's direction: find exactly how far the screen gamut allows each way, and keep the farther end */
  const v = Li.map(r => r[MISSING[k]]); let lo = -Infinity, hi = Infinity;
  v.forEach((d, i) => { const x = lin[i]; if (Math.abs(d) < 1e-9) return;
    const a = -x / d, b = (1 - x) / d; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); });
  if (!(hi > lo)) return lin.slice();
  const at = t => lin.map((x, i) => Math.min(1, Math.max(0, x + 0.97 * t * v[i])));
  const P = at(hi), N = at(lo);
  return dE(lin, P) >= dE(lin, N) ? P : N;
}
/* a vivid colour on the gamut edge may have no partner on screen: ease it toward grey until one exists */
function partnerFor(k, A) {
  for (let f = 0; f <= 0.6; f += 0.05) {
    const a = A.map(x => x * (1 - f) + 0.21 * f), B = confusionPartner(k, a);
    if (dE(a, B) >= 12 || f >= 0.6) return {A: a, B, moved: f > 0};
  }
}
/* the pair that shows the idea best: far apart in normal vision, identical to the dichromat, far apart again after daltonization */
function bestPairStart(k) {
  let best = null, bs = -1;
  for (let r = 0.04; r <= 0.96; r += 0.08) for (let g = 0.04; g <= 0.96; g += 0.08) for (let b = 0.04; b <= 0.96; b += 0.08) {
    const A = [r, g, b], B = confusionPartner(k, A), n = dE(A, B), sd = dE(simC(k, A), simC(k, B));
    if (sd > 1) continue;
    const dd = dE(simC(k, dalC(k, A)), simC(k, dalC(k, B))), sc = k === 't' ? n + 2 * dd : Math.min(n, 2 * dd);
    if (sc > bs) { bs = sc; best = A; }
  }
  return best;
}
const PAIRSTART = {};
let pairAEdited = false;
$('#bestPair').addEventListener('click', () => { pairAEdited = false; pairEdited = false; $('#pairNote').textContent = ''; resetPair(); renderPair(); });
function resetPair() {
  const k = TK[st.type];
  if (!pairAEdited) $('#pairA').value = hexOf(PAIRSTART[k] || (PAIRSTART[k] = bestPairStart(k)));
  if (!pairEdited) $('#pairB').value = hexOf(confusionPartner(k, linOfHex($('#pairA').value)));
  else setPartner(false);
}
function setPartner(note) {
  const k = TK[st.type], r = partnerFor(k, linOfHex($('#pairA').value));
  if (r.moved) $('#pairA').value = hexOf(r.A);
  $('#pairB').value = hexOf(r.B);
  if (note) {
    const n = $('#pairNote'), d = dE(r.A, r.B);
    n.textContent = r.moved ? `Colour A sat on the edge of what a screen can show, with no partner left on screen, so it was eased toward grey first. B is now ΔE ${d.toFixed(1)} from A and looks the same to a viewer with ${st.type}.`
      : `B is now ΔE ${d.toFixed(1)} from A and looks the same to a viewer with ${st.type}.`;
    $('#pair').classList.remove('flash'); void $('#pair').offsetWidth; $('#pair').classList.add('flash');
  }
}
$('#mkPair').addEventListener('click', () => { pairEdited = false; setPartner(true); renderPair(); });
let pairEdited = false;
$('#pairA').addEventListener('input', () => { pairAEdited = true; $('#pairNote').textContent = ''; if (!pairEdited) $('#pairB').value = hexOf(confusionPartner(TK[st.type], linOfHex($('#pairA').value))); renderPair(); });
$('#pairB').addEventListener('input', () => { pairEdited = true; $('#pairNote').textContent = 'B was picked by hand, so the two may no longer match for this viewer. Press "Make B a confusion partner of A" to rebuild it.'; renderPair(); });
function renderPair() {
  const k = TK[st.type], A = linOfHex($('#pairA').value), B = linOfHex($('#pairB').value);
  const cols = [['Normal vision', A, B, 'What most people see.'], ['As they see it', simC(k, A), simC(k, B), `A viewer with ${st.type}.`], ['Daltonized, as they see it', simC(k, dalC(k, A)), simC(k, dalC(k, B)), 'After the formula, same viewer.' + (k === 't' ? ' The formula returns little for tritanopia: it sends the lost information back into blue, which this viewer cannot see.' : '')]];
  $('#pair').innerHTML = cols.map(([h, a, b, p]) => `<div><h3>${h}</h3><div class="duo"><i data-l="A" style="background:${hexOf(a)}"></i><i data-l="B" style="background:${hexOf(b)}"></i></div><div class="big">ΔE ${dE(a, b).toFixed(1)}</div><p class="small mute" style="margin:2px 0 0">${p}</p></div>`).join('');
}
const vecH = (v, d = 3) => `<span class="vec">${v.map(x => `<span>${(Math.abs(x) < 5e-7 ? 0 : x).toFixed(d)}</span>`).join('')}</span>`;
function renderMath() {
  const k = TK[st.type], i = MISSING[k], o = [0,1,2].filter(j => j !== i), cn = ['L','M','S'];
  const w = mv(R, [1,1,1]), an2 = mv(R, k === 't' ? [1,0,0] : [0,0,1]), an2n = k === 't' ? 'red' : 'blue';
  const al = CB[k][i][o[0]], be = CB[k][i][o[1]], f = x => x.toFixed(4);
  $('#mxName').textContent = st.type;
  $('#mxHat').innerHTML = `<var>${cn[i]}̂</var> = <var>α</var> <var>${cn[o[0]]}</var> + <var>β</var> <var>${cn[o[1]]}</var>.`;
  $('#mxAnchor').innerHTML = `${f(w[i])} = <var>α</var>·${f(w[o[0]])} + <var>β</var>·${f(w[o[1]])} &nbsp;(white), &nbsp;&nbsp;${f(an2[i])} = <var>α</var>·${f(an2[o[0]])} + <var>β</var>·${f(an2[o[1]])} &nbsp;(${an2n}) &nbsp;&nbsp;⇒ &nbsp;<var>${cn[i]}̂</var> = ${al.toFixed(3)} <var>${cn[o[0]]}</var> ${be < 0 ? '−' : '+'} ${Math.abs(be).toFixed(3)} <var>${cn[o[1]]}</var>`;
  const v = Li.map(r => r[i]), u = mv(E, v), g = mv(SIM[k], u), nrm = a => Math.hypot(...a);
  $('#mxV').innerHTML = vecH(v); $('#mxU').innerHTML = vecH(u); $('#mxG').innerHTML = vecH(g);
  $('#mxLam').innerHTML = `<var>λ</var>(<b>c</b>) = <var>${cn[i]}</var> − (${al.toFixed(3)} <var>${cn[o[0]]}</var> ${be < 0 ? '−' : '+'} ${Math.abs(be).toFixed(3)} <var>${cn[o[1]]}</var>)`;
  const ratios = ['p','d','t'].map(kk => { const vv = Li.map(r => r[MISSING[kk]]); return nrm(mv(SIM[kk], mv(E, vv))) / nrm(vv); });
  $('#mxRatio').innerHTML = `‖<b>g</b>‖ / ‖<b>v</b>‖ = ${ratios[0].toFixed(2)} for protanopia, &nbsp;${ratios[1].toFixed(2)} for deuteranopia, &nbsp;${ratios[2].toFixed(2)} for tritanopia`;
  const c = linOfHex(st.color), q = mv(R, c), lam = q[i] - (al * q[o[0]] + be * q[o[1]]), sim = mv(SIM[k], c), e = c.map((x, j) => x - sim[j]);
  const dal = c.map((x, j) => x + lam * u[j]), dc = clamp(dal), seen0 = simC(k, c), seen1 = simC(k, dc);
  const clipped = dal.some(x => x < 0 || x > 1);
  const nw = x => `<span class="nw">${x}</span>`, sw = h => `<i style="display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;background:${h}"></i>`;
  $('#mxWork').innerHTML = `<p>${nw(`${sw(st.color)} <b>c</b>′ = ${st.color.toUpperCase()}`)} &nbsp;→&nbsp; ${nw(`linear <b>c</b> = ${vecH(c)}`)} &nbsp;→&nbsp; ${nw(`<b>q</b> = <b>M c</b> = ${vecH(q)}`)}</p>
    <p>${nw(`Lost signal <var>λ</var> = ${f(q[i])} − (${al.toFixed(3)}·${f(q[o[0]])} ${be < 0 ? '−' : '+'} ${Math.abs(be).toFixed(3)}·${f(q[o[1]])}) = <b>${lam.toFixed(4)}</b>`)} &nbsp;&nbsp; ${nw(`Error <b>e</b> = ${vecH(e)} = ${lam.toFixed(4)} · <b>v</b><sub><var>k</var></sub>`)}</p>
    <p>${nw(`<b>c</b><sub>dal</sub> = <b>c</b> + <var>λ</var> <b>u</b><sub><var>k</var></sub> = ${vecH(dal)}`)}${clipped ? ` ${nw(`→ clipped to ${vecH(dc)}`)} <span class="mute">(outside the screen gamut, so some gain is lost)</span>` : ''} ${nw(`= ${hexOf(dc).toUpperCase()} ${sw(hexOf(dc))}`)}</p>
    <p>${nw(`Predicted change for the viewer, unclipped: <var>λ</var> · <b>g</b><sub><var>k</var></sub> = ${vecH(g.map(x => x * lam))}`)} &nbsp;&nbsp; ${nw(`Measured: Δ<var>E</var> ${dE(seen0, seen1).toFixed(1)}, ${sw(hexOf(seen0))} → ${sw(hexOf(seen1))}`)}</p>`;
}
function renderMats() {
  const k = TK[st.type], t = m => `<tbody>${m.map(r => `<tr>${r.map(x => `<td>${(Math.abs(x) < 5e-7 ? 0 : x).toFixed(3)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('#mR').innerHTML = t(R); $('#mCB').innerHTML = t(CB[k]); $('#mE').innerHTML = t(E); $('#mD').innerHTML = t(DAL[k]);
  $('#cbRow').textContent = `${REBUILD.p} (protanopia), ${REBUILD.d} (deuteranopia) and ${REBUILD.t} (tritanopia)`;
}
/* scatter of a photo's pixels in OKLab a-b */
const SC = [['Original, normal vision','n'],['Formula output, normal vision','fd'],['Autoencoder output, normal vision','ad'],['Original, as seen','s'],['Formula output, as seen','f'],['Autoencoder output, as seen','a']];
$('#scat').innerHTML = SC.map(([n,m]) => `<figure id="fig_${m}"><img id="si_${m}" alt="${n}"><canvas width="560" height="560" id="sc_${m}" role="img" aria-label="${n} hue scatter"></canvas><figcaption><b>${n}</b> <span class="mute" id="sv_${m}"></span></figcaption></figure>`).join('');
const imgCache = {};
const imgEl = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/* Photos read back as pixels come as data: URIs inside small script files (img/px, made by _build_px.py):
   the viewer's sandboxed frame treats the page's own image files as cross-origin, which blocks canvas reads. */
const scriptCache = {};
const loadScript = src => scriptCache[src] || (scriptCache[src] = new Promise((ok, no) => {
  const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => { delete scriptCache[src]; no(new Error('could not load ' + src)); }; document.head.appendChild(el);
}));
const pxOf = src => { const m = /^img\/(hires|net)\/(.+)\.jpg$/.exec(src); return m ? `img/px/${m[1] === 'net' ? 'net_' : ''}${m[2]}.js` : null; };
const loadImg = src => imgCache[src] || (imgCache[src] = (async () => {
  const px = pxOf(src);
  if (px) { try { await loadScript(px); if (window.PX && PX[src]) return await imgEl(PX[src]); } catch (e) { /* fall back to the file itself */ } }
  return imgEl(src);
})().catch(e => { delete imgCache[src]; throw e; }));
const pixels = (img, size) => { const c = document.createElement('canvas'), s = size / Math.max(img.naturalWidth, img.naturalHeight); c.width = Math.round(img.naturalWidth*s); c.height = Math.round(img.naturalHeight*s); const x = c.getContext('2d', {willReadFrequently:true}); x.drawImage(img, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height); };
let scatTok = 0;
/* the six plots share one scale (half-width h, OKLab a-b units) and one pan offset (dx, dy).
   'own': each plot is centred on the middle of its own pixels, so zooming in keeps every cloud in view;
   'abs': every plot is centred on grey (0, 0), the whole hue range */
const SCFULL = 0.32, SCMAX = 40;
let scView = {mode:'abs', dx:0, dy:0, h:SCFULL}, scFit = null, scPts = null, scMid = {};
const scCentre = m => scView.mode === 'own' && scMid[m] ? [scMid[m][0] + scView.dx, scMid[m][1] + scView.dy] : [scView.dx, scView.dy];
const scLog = h => Math.log(SCFULL / h) / Math.log(SCMAX);
function setScView(v) {
  v.h = Math.min(SCFULL * 1.2, Math.max(SCFULL / SCMAX, v.h)); scView = v;
  $('#zoom').value = Math.max(0, scLog(v.h)); $('#zVal').textContent = (SCFULL / v.h).toFixed(SCFULL / v.h < 10 ? 1 : 0) + '×';
  paintScatter();
}
function paintScatter() {
  if (!scPts) return;
  const ink = getComputedStyle(document.body).color, {h} = scView;
  for (const [, m] of SC) {
    const [cx, cy] = scCentre(m), cv = $('#sc_' + m), x = cv.getContext('2d'), W = cv.width, P = scPts[m], half = W / 2 - 10;
    const X = a => W/2 + (a - cx) / h * half, Y = b => W/2 - (b - cy) / h * half;
    x.clearRect(0, 0, W, W);
    /* grid every 0.01, 0.02, 0.05 or 0.1 so roughly 4–10 lines are visible; the axes through grey are drawn stronger */
    const step = [0.005, 0.01, 0.02, 0.05, 0.1].find(st => h * 2 / st <= 10) || 0.1;
    x.strokeStyle = ink; x.lineWidth = 1; x.globalAlpha = 0.08; x.beginPath();
    for (let g = Math.ceil((cx - h) / step) * step; g <= cx + h; g += step) { x.moveTo(X(g), 0); x.lineTo(X(g), W); }
    for (let g = Math.ceil((cy - h) / step) * step; g <= cy + h; g += step) { x.moveTo(0, Y(g)); x.lineTo(W, Y(g)); }
    x.stroke(); x.globalAlpha = 0.35; x.beginPath(); x.moveTo(X(0), 0); x.lineTo(X(0), W); x.moveTo(0, Y(0)); x.lineTo(W, Y(0)); x.stroke(); x.globalAlpha = 1;
    const r = Math.max(2.4, Math.min(6, 3.2 * Math.sqrt(SCFULL / h) / 1.6));
    for (let i = 0; i < P.n; i++) {
      const px = X(P.a[i]), py = Y(P.b[i]); if (px < -8 || py < -8 || px > W + 8 || py > W + 8) continue;
      x.fillStyle = P.c[i]; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    x.fillStyle = ink; x.globalAlpha = 0.7; x.font = '22px system-ui, sans-serif';
    x.textAlign = 'right'; x.fillText('red →', W - 14, 30); x.textAlign = 'left'; x.fillText('← green', 14, 30);
    x.fillText('↑ yellow', 14, W - 44); x.fillText('↓ blue', 14, W - 16);
    x.textAlign = 'right'; x.fillText(`grid ${Math.round(step * 100)} ΔE`, W - 14, W - 16); x.globalAlpha = 1;
  }
}
async function drawScatter() {
  const tok = ++scatTok, k = TK[st.type], F = {n:'none', fd:`url(#dal-${k})`, ad:'none', s:`url(#sim-${k})`, f:`url(#ds-${k})`, a:`url(#sim-${k})`};
  for (const [, m] of SC) { const im = $('#si_' + m); im.src = m === 'a' || m === 'ad' ? aeSrc() : origSrc(); im.style.filter = F[m]; }
  try {
    const [o, a] = await Promise.all([loadImg(origSrc()), loadImg(aeSrc())]);
    if (tok !== scatTok) return;
    const po = pixels(o, 120), pa = pixels(a, 120);
    const sets = {n: po, fd: transformPixels(po, k, 'dal'), ad: pa, s: transformPixels(po, k, 'sim'), f: transformPixels(po, k, 'ds'), a: transformPixels(pa, k, 'sim')};
    const pts = {};
    for (const [, m] of SC) {
      const d = sets[m].data, n = Math.ceil(d.length / 8), A = new Float32Array(n), B = new Float32Array(n), C = new Array(n);
      let sa = 0, sb = 0, sa2 = 0, sb2 = 0, j = 0;
      for (let i = 0; i < d.length; i += 8, j++) {
        const L = oklab([LIN[d[i]], LIN[d[i+1]], LIN[d[i+2]]]);
        A[j] = L[1]; B[j] = L[2]; C[j] = `rgb(${d[i]},${d[i+1]},${d[i+2]})`;
        sa += L[1]; sb += L[2]; sa2 += L[1]*L[1]; sb2 += L[2]*L[2];
      }
      pts[m] = {a:A, b:B, c:C, n:j};
      const spread = Math.sqrt(Math.max(0, sa2/j - (sa/j)**2 + sb2/j - (sb/j)**2)) * 100;
      $('#sv_' + m).textContent = `spread ${spread.toFixed(1)}`;
    }
    scPts = pts;
    /* fit: centre each plot on the box holding 98% of its pixels; one scale, set by the widest box */
    const q = (arr, f) => arr[Math.floor(f * (arr.length - 1))]; let hw = 0;
    for (const [, m] of SC) {
      const P = pts[m], as = Array.from(P.a).sort((x, y) => x - y), bs = Array.from(P.b).sort((x, y) => x - y);
      const a0 = q(as, 0.01), a1 = q(as, 0.99), b0 = q(bs, 0.01), b1 = q(bs, 0.99);
      scMid[m] = [(a0 + a1) / 2, (b0 + b1) / 2]; hw = Math.max(hw, a1 - a0, b1 - b0);
    }
    scFit = {mode:'own', dx:0, dy:0, h:Math.max(0.012, hw / 2 * 1.15)};
    setScView({...scFit});
  } catch (e) { scPts = null; for (const [, m] of SC) $('#sv_' + m).textContent = 'the pixel plot could not be drawn in this browser'; }
}
{
  /* zoom by f about point (ax, ay) of plot m, keeping that point under the pointer */
  const zoomAt = (f, m, ax, ay) => { const {h} = scView, nh = Math.min(SCFULL * 1.2, Math.max(SCFULL / SCMAX, h / f)), k = 1 - nh / h;
    const v = {...scView, h: nh}; if (m) { const [cx, cy] = scCentre(m); v.dx += (ax - cx) * k; v.dy += (ay - cy) * k; } setScView(v); };
  $('#zoom').addEventListener('input', e => setScView({...scView, h: SCFULL / Math.pow(SCMAX, +e.target.value)}));
  $('#zIn').addEventListener('click', () => zoomAt(1.5)); $('#zOut').addEventListener('click', () => zoomAt(1 / 1.5));
  $('#zFit').addEventListener('click', () => scFit && setScView({...scFit}));
  $('#zFull').addEventListener('click', () => setScView({mode:'abs', dx:0, dy:0, h:SCFULL}));
  $('#zBig').addEventListener('click', e => { const on = $('#scat').classList.toggle('big'); e.currentTarget.setAttribute('aria-checked', String(on)); });
  /* canvas pixel → OKLab a-b */
  const toAB = (cv, ev) => { const r = cv.getBoundingClientRect(), W = cv.width, half = W / 2 - 10, px = (ev.clientX - r.left) / r.width * W, py = (ev.clientY - r.top) / r.height * W;
    const m = cv.id.slice(3), [cx, cy] = scCentre(m); return [m, cx + (px - W/2) / half * scView.h, cy - (py - W/2) / half * scView.h]; };
  const sc = $('#scat'); let drag = null;
  sc.addEventListener('pointerdown', e => { const cv = e.target.closest('canvas'); if (!cv) return; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); drag = {cv, x:e.clientX, y:e.clientY, v:{...scView}}; });
  sc.addEventListener('pointermove', e => { if (!drag) return; const r = drag.cv.getBoundingClientRect(), half = (drag.cv.width / 2 - 10) / drag.cv.width * r.width;
    setScView({...drag.v, dx: drag.v.dx - (e.clientX - drag.x) / half * drag.v.h, dy: drag.v.dy + (e.clientY - drag.y) / half * drag.v.h}); });
  const end = () => { if (drag) drag.cv.classList.remove('drag'); drag = null; };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  sc.addEventListener('dblclick', e => { const cv = e.target.closest('canvas'); if (!cv) return; const [m, a, b] = toAB(cv, e); zoomAt(e.shiftKey ? 1 / 2 : 2, m, a, b); });
  /* trackpad pinch arrives as a wheel event with ctrlKey; plain scrolling is left to the page */
  sc.addEventListener('wheel', e => { const cv = e.target.closest('canvas'); if (!cv || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [m, a, b] = toAB(cv, e); zoomAt(Math.exp(-e.deltaY * 0.01), m, a, b); }, {passive:false});
}
