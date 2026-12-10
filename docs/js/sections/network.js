/* ================= inside the network ================= */
const LEARN = [
 ['Supervised learning', 'The network learns from worked examples. It is shown a photo and the same photo daltonized by the formula, 29,670 such pairs per deficiency, and its weights are adjusted until its output matches the target. Nobody labelled anything by hand: the formula generates the answers, so the whole training set is synthetic.'],
 ['Image-to-image regression', 'The answer is not a label such as “cat” but a whole new picture, a 3 × H × W grid of colour values to predict. That makes this pixel-wise regression, also called image-to-image translation. Its error is measured with 1 − MS-SSIM, which compares local brightness, contrast and structure at five scales, closer to how people judge images than raw pixel differences.'],
 ['Learning from a teacher', 'The formula is the teacher, and the network is distilled from it: a hand-written algorithm turned into a neural network. Copying the teacher is only the first step. Because the network is differentiable, it can then keep learning from new photos every day, or from better targets, which a fixed matrix never can.'],
 ['Convolutional neural network (CNN)', 'Instead of looking at the whole picture at once, each layer slides small 3 × 3 filters across it, and the same filters are reused at every position. A detector learned in one corner works in every corner, and 5 million weights can process an image of any size. Each stride-2 layer halves the resolution, so deeper layers see wider patches of the input: 3, 7, 15, 31 and finally 63 pixels across.'],
 ['Encoder–decoder with skip connections', 'The encoder squeezes the picture through five Conv–BatchNorm–ReLU blocks into a small, rich summary at 1/32 of the size with 512 channels. The decoder rebuilds a full-size picture with five transposed-convolution blocks. Skip connections hand each encoder level’s detail straight across to the decoder, so nothing gets blurred: a U-Net-shaped convolutional autoencoder. Unlike a classic autoencoder, it is not trained to reproduce its input but to transform it.'],
 ['Training by gradient descent', 'After each batch of 16 photos the network measures how wrong it was. Backpropagation then works out how each of its 5,048,483 weights contributed, and the Adam optimiser nudges every weight a small step (learning rate 10⁻⁴) in the direction that reduces the error. Training ran with mixed precision for up to 50 epochs and stopped early once the validation loss had not improved for 5 epochs.']
];
const LAYER = {
  input:{t:'Input', p:'The photo as three grids of numbers, one per colour channel (red, green, blue), scaled to the range −1 to 1.'},
  enc1:{rf:3, p:'32 filters, each a 3×3 stencil, scan the photo every second pixel, so the maps are half as wide. Each responds to a particular colour or edge; several here separate sky from foliage by colour alone.'},
  enc2:{rf:7, p:'Combines the first layer’s responses into 64 new ones: colour regions and textures over 7×7-pixel patches.'},
  enc3:{rf:15, p:'128 channels, each pixel summarising a 15×15 patch. Maps start to look like masks of whole regions.'},
  enc4:{rf:31, p:'256 coarse channels. Resolution is being traded for context: what is around each spot, not exactly where edges are.'},
  enc5:{rf:63, p:'The bottleneck: 512 channels on a grid 32 times smaller than the input. A compact summary of what is where; most of the network’s weights live around here.'},
  dec5:{p:'The decoder starts rebuilding: transposed convolutions double the resolution. The fine grid patterns are typical of transposed convolutions (4×4 stamps placed every 2 pixels); later layers cancel them out.'},
  dec4:{p:'The upsampled maps are joined with enc4’s by a skip connection, so the decoder sees both the summary and the local detail at this scale.'},
  dec3:{p:'Joined with enc3 through a skip connection. The maps sharpen again as finer encoder detail is added back.'},
  dec2:{p:'Almost full resolution, joined with enc1. The last layer (dec1, 3,075 weights) mixes these 64 channels into the three colour channels of the output.'},
  output:{t:'Output', p:'The daltonized photo. Compare it with the formula’s target beside it.'}
};
const NPH = Object.keys(D.net.photos);
st.npid = NPH[1]; st.layer = 'enc3'; st.skip = 'on';
$('#thumbsN').innerHTML = NPH.map(id => `<button data-i="${id}" aria-label="Photo by ${esc(srcOf(id).author)}"><img src="img/net/${id}_input.jpg" alt=""></button>`).join('');
$('#thumbsN').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.npid = b.dataset.i; renderLayer(); loadScanImage(); } });
onSeg('#skipSeg', b => { st.skip = b.dataset.s; renderLayer(); });
function drawArch() {
  const s = $('#arch svg'), W = s.clientWidth, H = s.clientHeight, narrow = W < 620;
  if (W < 50) return;
  const enc0 = [[3,256,'Input','input'],[32,128,0,'enc1'],[64,64,0,'enc2'],[128,32,0,'enc3'],[256,16,0,'enc4'],[512,8,0,'enc5']], dec0 = [[256,16,0,'dec5'],[128,32,0,'dec4'],[64,64,0,'dec3'],[32,128,0,'dec2'],[3,256,'Output','output']];
  const cols = enc0.length + dec0.length, gap = W / cols, bw = Math.min(gap * 0.6, 50), top = 60, bot = H - 46;
  const hOf = px => 24 + (bot - top - 24) * Math.log2(px/8) / 5;
  const items = [...enc0.map((e,i) => ({c:e[0], px:e[1], lab:e[2], id:e[3], x:gap*(i+0.5), side:'e'})), ...dec0.map((e,i) => ({c:e[0], px:e[1], lab:e[2], id:e[3], x:gap*(enc0.length+i+0.5), side:'d'}))];
  let out = '';
  for (let i = 1; i <= 4; i++) { const a = items[i], b = items[cols - 1 - i], y = top + (bot - top - hOf(a.px)) / 2 - 8; out += `<path d="M${a.x} ${y + 6} V${6 + (i-1)*9} H${b.x} V${y + 6}" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="3 4" opacity="${st.skip === 'on' ? 1 : 0.2}"/>`; }
  items.forEach((it,i) => {
    const h = hOf(it.px), y = top + (bot - top - h) / 2, io = it.lab, anc = 'middle', tx = it.x;
    if (i < cols - 1) out += `<path d="M${it.x + bw/2 + 3} ${(top+bot)/2} H${items[i+1].x - bw/2 - 3}" stroke="var(--ink)" stroke-width="1.5" marker-end="url(#ah)"/>`;
    out += `<rect class="blk${st.layer === it.id ? ' sel' : ''}" data-l="${it.id}" tabindex="0" role="button" aria-label="${io || it.id}, ${it.c} channels" aria-pressed="${st.layer === it.id}" x="${it.x - bw/2}" y="${y}" width="${bw}" height="${h}" rx="3" fill="${io ? 'var(--bg)' : it.side === 'e' ? 'var(--ae)' : 'color-mix(in srgb,var(--ae) 55%,var(--bg))'}" stroke="${io ? 'var(--ink)' : 'none'}"/>`;
    if (!narrow || i % 2 === 0 || io) out += `<text x="${tx}" y="${bot + 18}" text-anchor="${anc}" class="lab">${io ? (narrow ? io.slice(0,io === 'Output' ? 3 : 2) : io) : it.c}</text><text x="${tx}" y="${bot + 36}" text-anchor="${anc}">${io ? '' : '÷' + (256/it.px)}</text>`;
  });
  if (!narrow) out += `<text x="${gap*3}" y="${top - 6}" text-anchor="middle" class="halo">encoder</text><text x="${gap*8}" y="${top - 6}" text-anchor="middle" class="halo">decoder</text>`;
  s.innerHTML = `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8z" fill="var(--ink)"/></marker></defs>` + out;
}
const pickLayer = el => { if (el && el.dataset.l) { st.layer = el.dataset.l; drawArch(); renderLayer(); } };
$('#arch').addEventListener('click', e => pickLayer(e.target.closest('rect.blk')));
$('#arch').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('rect.blk')) { e.preventDefault(); const id = e.target.dataset.l; pickLayer(e.target); const n = $(`#arch rect[data-l="${id}"]`); if (n) n.focus(); } });
const roArch = new ResizeObserver(drawArch); roArch.observe($('#arch svg'));
function renderLayer() {
  const pid = st.npid, L = st.layer, ph = D.net.photos[pid], info = LAYER[L];
  press('#skipSeg','s',st.skip);
  $$('#thumbsN button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.i === pid)));
  $('#nIn').src = `img/net/${pid}_input.jpg`; $('#nTgt').src = `img/net/${pid}_target.jpg`;
  $('#nOut').src = `img/net/${pid}_${st.skip === 'on' ? 'output' : 'noskip'}.jpg`;
  $('#nOutCap').textContent = st.skip === 'on' ? 'Network output' : 'Output, skips removed';
  $('#skipNote').textContent = st.skip === 'on'
    ? 'Switch the skip connections off to see what the decoder makes from the bottleneck alone.'
    : 'With every skip connection replaced by zeros, the decoder has only the bottleneck to work from, and the output collapses to a flat colour. This network carries the picture through its skip connections; the bottleneck mainly adds context.';
  drawArch();
  const lay = ph.layers[L];
  $('#layerTitle').textContent = info.t || `${L} (${L.startsWith('enc') ? 'encoder' : 'decoder'} block)`;
  $('#layerImg').src = lay ? `img/net/${pid}_${L}.png` : L === 'input' ? `img/net/${pid}_input.jpg` : `img/net/${pid}_${st.skip === 'on' ? 'output' : 'noskip'}.jpg`;
  $('#layerImg').alt = lay ? `Eight of ${lay.shape[0]} feature maps of ${L}` : info.t;
  const P = D.net.params[L];
  $('#layerFacts').textContent = lay ? `${lay.shape[0]} channels × ${lay.shape[1]}×${lay.shape[2]} positions for a ${ph.input[0]}×${ph.input[1]} input · ${P.toLocaleString('en')} learned weights${info.rf ? ` · each value sees a ${info.rf}×${info.rf}-pixel patch` : ''}` : L === 'input' ? `3 channels × ${ph.input[1]}×${ph.input[0]} pixels` : `3 channels × ${ph.input[1]}×${ph.input[0]} pixels · deuteranopia network`;
  $('#layerText').textContent = info.p;
}

/* live first-layer filters */
const K = D.net.enc1, NK = K.weights.length;
st.kernel = 0;
$('#kernels').innerHTML = K.weights.map((w, i) => `<button data-k="${i}" aria-label="Filter ${i + 1}"><canvas width="3" height="3"></canvas></button>`).join('');
$$('#kernels button').forEach((b, i) => {
  const w = K.weights[i], mx = Math.max(...w.flat(2).map(Math.abs)) || 1, x = b.firstChild.getContext('2d'), im = x.createImageData(3, 3);
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) for (let c = 0; c < 3; c++) im.data[(dy*3 + dx)*4 + c] = Math.round(255 * (0.5 + 0.5 * w[c][dy][dx] / mx));
  for (let j = 3; j < 36; j += 4) im.data[j] = 255;
  x.putImageData(im, 0, 0);
});
$('#kernels').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.kernel = +b.dataset.k; stopScan(); runKernel(); } });
let scanX = null, scanW = 512, scanH = 352, kOut = null, scanRaf = 0;
async function loadScanImage() {
  const img = await loadImg(`img/net/${st.npid}_input.jpg`);
  scanW = img.naturalWidth; scanH = img.naturalHeight;
  const cv = $('#scanIn'); cv.width = scanW; cv.height = scanH; $('#scanOut').width = scanW / 2; $('#scanOut').height = scanH / 2;
  const x = cv.getContext('2d', {willReadFrequently:true}); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, scanW, scanH).data; scanX = new Float32Array(3 * scanW * scanH);
  for (let i = 0, n = scanW * scanH; i < n; i++) for (let c = 0; c < 3; c++) scanX[c*n + i] = d[4*i + c] / 255 * 2 - 1;
  stopScan(); runKernel();
  resetMini();
}
function convolve(k) {
  const w = K.weights[k], b = K.bias[k], W2 = scanW / 2, H2 = scanH / 2, n = scanW * scanH, out = new Float32Array(W2 * H2);
  for (let oy = 0; oy < H2; oy++) for (let ox = 0; ox < W2; ox++) {
    let s = b;
    for (let dy = 0; dy < 3; dy++) { const y = 2*oy - 1 + dy; if (y < 0 || y >= scanH) continue;
      for (let dx = 0; dx < 3; dx++) { const x = 2*ox - 1 + dx; if (x < 0 || x >= scanW) continue; const p = y*scanW + x;
        s += w[0][dy][dx]*scanX[p] + w[1][dy][dx]*scanX[n + p] + w[2][dy][dx]*scanX[2*n + p]; } }
    out[oy*W2 + ox] = s > 0 ? s : 0;
  }
  return out;
}
function paintOut(rows) {
  const W2 = scanW / 2, H2 = scanH / 2, x = $('#scanOut').getContext('2d'), im = x.createImageData(W2, H2);
  let mx = 0; for (const v of kOut) if (v > mx) mx = v; mx = mx || 1;
  for (let i = 0; i < W2 * Math.min(rows, H2); i++) { const v = Math.round(255 * kOut[i] / mx); im.data[4*i] = im.data[4*i+1] = im.data[4*i+2] = v; im.data[4*i+3] = 255; }
  x.putImageData(im, 0, 0);
}
function runKernel() {
  if (!scanX) return;
  $$('#kernels button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.kernel)));
  kOut = convolve(st.kernel); paintOut(1e9);
  const ix = $('#scanIn').getContext('2d'); loadImg(`img/net/${st.npid}_input.jpg`).then(img => ix.drawImage(img, 0, 0));
  const w = K.weights[st.kernel], sum = c => w[c].flat().reduce((a, b) => a + b, 0);
  const dom = ['red','green','blue'].map((n, c) => [n, sum(c)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  let active = 0; for (const v of kOut) if (v > 0) active++;
  $('#kInfo').textContent = `Filter ${st.kernel + 1} of ${NK}: strongest weight on ${dom[0]} (${dom[1] > 0 ? 'positive' : 'negative'}); active (above zero after ReLU) on ${Math.round(100 * active / kOut.length)}% of positions.`;
}
function stopScan() { cancelAnimationFrame(scanRaf); scanRaf = 0; $('#scanPlay').textContent = 'Watch the filter slide across the image'; }
$('#scanPlay').addEventListener('click', () => {
  if (scanRaf) { stopScan(); return; }
  if (!kOut) return;
  $('#scanPlay').textContent = 'Stop';
  const H2 = scanH / 2, W2 = scanW / 2, ix = $('#scanIn').getContext('2d');
  let row = 0, col = 0;
  loadImg(`img/net/${st.npid}_input.jpg`).then(img => {
    const step = () => {
      col += reduced ? W2 : 32; if (col >= W2) { col = 0; row += reduced ? 8 : 2; }
      paintOut(row);
      ix.drawImage(img, 0, 0);
      ix.fillStyle = 'rgba(0,0,0,.45)'; ix.fillRect(0, 2*row + 2, scanW, scanH - 2*row - 2);
      const cx = 2*col, cy = 2*row; ix.strokeStyle = '#fff'; ix.lineWidth = 3; ix.strokeRect(cx - 7, cy - 7, 14, 14); ix.strokeStyle = '#000'; ix.lineWidth = 1; ix.strokeRect(cx - 9, cy - 9, 18, 18);
      if (row < H2) scanRaf = requestAnimationFrame(step); else { paintOut(1e9); ix.drawImage(img, 0, 0); stopScan(); }
    };
    scanRaf = requestAnimationFrame(step);
  });
});

/* mini training: 12 weights learning the formula by Adam */
const MINI = {N:3000};
function resetMini() {
  if (!scanX) return;
  stopMini();
  const k = TK[st.type], n = scanW * scanH, W2 = scanW / 2, H2 = scanH / 2;
  const lin = i => [0,1,2].map(c => toL((scanX[c*n + i] + 1) / 2));
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  MINI.X = []; MINI.Y = [];
  for (let j = 0; j < MINI.N; j++) { const v = lin(Math.floor(rnd() * n)); MINI.X.push(v); MINI.Y.push(dalC(k, v)); }
  MINI.P = []; for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) MINI.P.push(lin(2*y*scanW + 2*x));
  MINI.w = Array.from({length:12}, (_, i) => i < 9 ? (rnd() - 0.5) * 1.2 : 0);
  MINI.m = new Array(12).fill(0); MINI.v = new Array(12).fill(0); MINI.t = 0; MINI.loss = [];
  const tg = $('#miniTgt').getContext('2d'), im = tg.createImageData(W2, H2);
  MINI.P.forEach((p, i) => { const d = dalC(k, p); for (let c = 0; c < 3; c++) im.data[4*i + c] = enc(d[c]); im.data[4*i + 3] = 255; });
  $('#miniTgt').width = W2; $('#miniTgt').height = H2; $('#miniOut').width = W2; $('#miniOut').height = H2;
  $('#miniTgt').getContext('2d').putImageData(im, 0, 0);
  MINI.loss.push(miniLoss()); paintMini();
}
const pred = (w, x) => [0,1,2].map(r => w[3*r]*x[0] + w[3*r + 1]*x[1] + w[3*r + 2]*x[2] + w[9 + r]);
function miniLoss() { let L = 0; for (let j = 0; j < MINI.N; j++) { const p = pred(MINI.w, MINI.X[j]); for (let c = 0; c < 3; c++) L += (Math.min(1, Math.max(0, p[c])) - MINI.Y[j][c]) ** 2; } return L / (3 * MINI.N); }
function miniStep() {
  const g = new Array(12).fill(0), w = MINI.w, lr = Math.pow(10, +$('#miniLr').value);
  for (let j = 0; j < MINI.N; j++) { const x = MINI.X[j], p = pred(w, x);
    for (let r = 0; r < 3; r++) { const e = 2 * (p[r] - MINI.Y[j][r]) / (3 * MINI.N); g[3*r] += e*x[0]; g[3*r + 1] += e*x[1]; g[3*r + 2] += e*x[2]; g[9 + r] += e; } }
  MINI.t++;
  for (let i = 0; i < 12; i++) { MINI.m[i] = 0.9*MINI.m[i] + 0.1*g[i]; MINI.v[i] = 0.999*MINI.v[i] + 0.001*g[i]*g[i];
    const mh = MINI.m[i] / (1 - Math.pow(0.9, MINI.t)), vh = MINI.v[i] / (1 - Math.pow(0.999, MINI.t)); w[i] -= lr * mh / (Math.sqrt(vh) + 1e-8); }
}
function paintMini() {
  const W2 = $('#miniOut').width, H2 = $('#miniOut').height, x = $('#miniOut').getContext('2d'), im = x.createImageData(W2, H2);
  MINI.P.forEach((p, i) => { const q = pred(MINI.w, p); for (let c = 0; c < 3; c++) im.data[4*i + c] = enc(q[c]); im.data[4*i + 3] = 255; });
  x.putImageData(im, 0, 0);
  const s = $('#miniFig svg'), Wd = s.clientWidth, Hd = s.clientHeight, m = {l:44, r:10, t:8, b:24}; if (Wd < 50) return;
  const Ls = MINI.loss, lo = -5, hi = Math.max(-0.5, Math.log10(Math.max(...Ls))), n = Math.max(200, Ls.length);
  const X = i => m.l + i / n * (Wd - m.l - m.r), Y = v => m.t + (hi - Math.log10(Math.max(v, 1e-5))) / (hi - lo) * (Hd - m.t - m.b);
  let g = ''; for (let e = Math.ceil(lo); e <= hi; e++) g += `<line x1="${m.l}" x2="${Wd - m.r}" y1="${Y(10**e)}" y2="${Y(10**e)}" stroke="var(--rule)"/><text x="${m.l - 6}" y="${Y(10**e) + 4}" text-anchor="end">1e${e}</text>`;
  g += `<path d="M${Ls.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' L')}" fill="none" stroke="var(--ae)" stroke-width="2.5"/><text x="${m.l}" y="${Hd - 4}">training step</text><text x="${Wd - m.r}" y="${Hd - 4}" text-anchor="end">error (log)</text>`;
  s.innerHTML = g;
  const D3 = DAL[TK[st.type]], wf = MINI.w.slice(0, 9).map(v => v.toFixed(2)), df = D3.flat().map(v => v.toFixed(2));
  $('#miniStat').textContent = `Step ${MINI.t} · error ${Ls.at(-1).toExponential(2)} · learned matrix [${wf.join(' ')}] · formula's matrix [${df.join(' ')}]`;
}
let miniRaf = 0;
function stopMini() { cancelAnimationFrame(miniRaf); miniRaf = 0; $('#miniGo').textContent = 'Train'; }
$('#miniGo').addEventListener('click', () => {
  if (miniRaf) { stopMini(); return; }
  $('#miniGo').textContent = 'Pause';
  const loop = () => { for (let i = 0; i < 4; i++) { miniStep(); MINI.loss.push(miniLoss()); } paintMini();
    if (MINI.t < 1200) miniRaf = requestAnimationFrame(loop); else stopMini(); };
  miniRaf = requestAnimationFrame(loop);
});
$('#miniReset').addEventListener('click', resetMini);
const roMini = new ResizeObserver(() => MINI.loss && paintMini()); roMini.observe($('#miniFig svg'));
