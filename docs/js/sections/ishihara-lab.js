/* ================= Ishihara lab ================= */
const CHIPS = ['74','12','29','5','AB','R','?','CVD'];
$('#plateChips').innerHTML = CHIPS.map(c => `<button data-c="${c}">${c}</button>`).join('');
$('#plateChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('#plateText').value = b.dataset.c; st.plate.text = b.dataset.c; drawPlates(); } });
$('#plateText').addEventListener('input', e => { st.plate.text = e.target.value.toUpperCase().slice(0, 4); st.plate.text2 = ''; drawPlates(); });
const otherNumber = t => { let o; do o = String(12 + Math.floor(Math.random() * 87)).replace(/0/g, '5').slice(0, Math.max(1, t.length)); while (o === t || o.length !== Math.max(1, Math.min(2, t.length))); return o; };
onSeg('#schemeSeg', b => { st.plate.scheme = b.dataset.s; if (b.dataset.s === 'transform') st.plate.text2 = otherNumber(st.plate.text); if (b.dataset.s === 'classify' && st.plate.text.length !== 2) { st.plate.text = '26'.replace(/./g, () => String(2 + Math.floor(Math.random() * 8))); $('#plateText').value = st.plate.text; } dotLabels(); drawPlates(); });
['#figCol','#bgCol'].forEach(s => $(s).addEventListener('input', () => { st.plate.scheme = 'custom'; drawPlates(); }));
/* ready-made pairs for "My colours": [number, background, what it shows] */
const MYPAIRS = [['#d4602e','#8aa64e','Orange on olive'],['#c0504d','#7a8c3a','Red on moss'],['#d9688a','#7f8fa8','Pink on grey-blue'],['#3a7bd5','#8a5fbf','Blue on violet'],['#e3b43a','#a9c25a','Yellow on lime'],['#2c8c8c','#8c8c8c','Teal on grey']];
$('#myPairs').innerHTML = MYPAIRS.map(([f, b, n]) => `<button data-f="${f}" data-b="${b}" title="${n}" aria-label="${n}" style="background:linear-gradient(135deg,${f} 50%,${b} 50%)"></button>`).join('');
$('#myPairs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#figCol').value = b.dataset.f; $('#bgCol').value = b.dataset.b; drawPlates(); });
$('#myHide').addEventListener('click', () => { const r = partnerFor(TK[st.type], linOfHex($('#figCol').value)); $('#figCol').value = hexOf(r.A); $('#bgCol').value = hexOf(r.B); drawPlates(); });
function renderScheme(k) {
  const P = st.plate, B = PLATE_BASE[k], v = Li.map(r => r[MISSING[k]]);
  const cf = k === 't' ? hexOf(triColour(true, 1, 1)) : hexOf(B.base.map((b, i) => b + B.k * v[i])), cb = k === 't' ? hexOf(TRI_GREY) : hexOf(B.base.map((b, i) => b - B.k * v[i]));
  $('#ss_cf').style.background = cf; $('#ss_cb').style.background = cb;
  $('#ss_mf').style.background = $('#figCol').value; $('#ss_mb').style.background = $('#bgCol').value;
  $('#customColors').hidden = P.scheme !== 'custom';
  const D = {confusion: `The number and the dots around it differ only in the signal that ${st.type} removes. With normal vision you see the number, and the second plate shows it disappearing for the viewer. That is how a real screening plate works. Compare the last two plates to see how much of the number each method brings back.`,
    transform: `A transformation plate, as in the standard Ishihara test. With normal vision the number ${P.text} stands out in red against green. With red–green deficiency that hue difference disappears, and a second number, ${P.text2}, drawn as a faint blue–yellow shift, is read instead. Compare the first two plates. (Tritanopia keeps the red–green difference, so both numbers show.)`,
    classify: `A classification plate, as in the standard Ishihara test. Both digits differ from the background in red. The first digit${P.text.length > 1 ? ` (${P.text[0]})` : ''} vanishes for protanopia, the second${P.text.length > 1 ? ` (${P.text[1]})` : ''} for deuteranopia. Normal vision reads both, a protan reads only the second, a deutan only the first. Switch the deficiency above to watch the other digit disappear.`,
    classic: `Orange dots on olive green, close to the look of a real Ishihara plate. The two colours also differ in brightness, so most viewers with ${st.type} can still read the number. Use it as a baseline before trying the hidden test.`,
    custom: 'Choose any colour for the number and for the background, or start from a pair below. The line under the pickers tells you how readable your plate is, with and without colour vision deficiency.'};
  $('#schemeDesc').textContent = D[P.scheme];
  if (P.scheme === 'custom') {
    const f = linOfHex($('#figCol').value), b = linOfHex($('#bgCol').value), n = dE(f, b), sd = dE(simC(k, f), simC(k, b)), dd = dE(simC(k, dalC(k, f)), simC(k, dalC(k, b)));
    const lvl = sd < 3 ? ['hidden', 'Hidden from them', `Clear with normal vision (ΔE ${n.toFixed(1)}), but nearly identical for ${st.type} (ΔE ${sd.toFixed(1)}).`]
      : sd < 10 ? ['hard', 'Hard for them', `ΔE ${n.toFixed(1)} with normal vision, only ${sd.toFixed(1)} for ${st.type}.`]
      : ['easy', 'Easy for them', `ΔE ${n.toFixed(1)} with normal vision and still ${sd.toFixed(1)} for ${st.type}. Press “Hide the number from this viewer” to turn it into a real test.`];
    const col = {hidden:'var(--ae)', hard:'var(--mute)', easy:'var(--ink)'}[lvl[0]];
    $('#myVerdict').innerHTML = `<span class="vtag" style="color:${col}">${lvl[1]}</span>${lvl[2]}${n < 3 ? ' The two colours are too close for anyone to read; pick colours further apart.' : ` After the daltonize formula: ΔE ${dd.toFixed(1)} for them.`}`;
  }
}
const DOTCTL = [['#dotSize','size','o_size',v => v + ' px',1],['#dotVariety','variety','o_variety',v => Math.round(v*100) + '%',1],['#dotGap','gap','o_gap',v => v + ' px',1],['#jitter','jitter','o_jitter',v => '±' + Math.round(v*80) + '%',0],['#hueJitter','hue','o_hue',v => '±' + v + '°',0],['#satJitter','sat','o_sat',v => '±' + Math.round(v*100) + '%',0]];
/* one standard dot layout for every plate on the page: dot radius 8 px (±45%), gap 1.8 px, on a 512 px plate */
const STD_DOTS = {size:8, variety:0.6, gap:1.8};
const DOTDEF = {...STD_DOTS, jitter:0.28, hue:0, sat:0};
function dotLabels() {
  for (const [, k, o, f] of DOTCTL) $('#' + o).textContent = f(st.plate[k]);
  const P = st.plate, warn = P.scheme === 'confusion' && (P.hue > 0 || P.sat > 0);
  $('#dotHint').textContent = warn ? 'Hue and saturation jitter move dots off the confusion line, so the hidden figure starts to show through for the dichromat too. Watch the simulated ΔE rise.' : 'Lightness jitter hides the figure from anyone who would read it by brightness alone; real Ishihara plates use it for the same reason.';
}
for (const [sel, k, , , geo] of DOTCTL) $(sel).addEventListener('input', e => { st.plate[k] = +e.target.value; if (geo) dotsCache = null; dotLabels(); drawPlates(); });
$('#dotReset').addEventListener('click', () => { Object.assign(st.plate, DOTDEF); for (const [sel, k] of DOTCTL) $(sel).value = DOTDEF[k]; dotsCache = null; dotLabels(); drawPlates(); });
dotLabels();
$('#reseed').addEventListener('click', () => { st.plate.seed = (st.plate.seed * 48271) % 2147483647; dotsCache = null; drawPlates(); });
let dotsCache = null;
function plateDots() { return dotsCache || (dotsCache = genDots(st.plate, st.plate.seed)); }
function genDots(P, seed) {
  let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const rmax = P.size * (1 + 0.75 * P.variety), G = Math.max(32, Math.ceil(2 * rmax + P.gap + 1)), C = 256, RAD = 244;
  const want = Math.min(9000, Math.round(0.95 * Math.PI * RAD * RAD / (Math.PI * (P.size + P.gap / 2) ** 2)));
  const dots = [], grid = new Map();
  for (let n = 0; n < want * 8 && dots.length < want; n++) {
    const r = Math.max(1.5, P.size * (1 + (rnd() * 2 - 1) * 0.75 * P.variety)), a = rnd()*Math.PI*2, d = Math.sqrt(rnd()) * (RAD - r);
    const cx = C + d*Math.cos(a), cy = C + d*Math.sin(a), gx = Math.floor(cx/G), gy = Math.floor(cy/G);
    let ok = true;
    for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (const o of grid.get((gx+i)+','+(gy+j)) || []) if (Math.hypot(o.cx-cx, o.cy-cy) < o.r + r + P.gap) { ok = false; break; }
    if (!ok) continue;
    const dot = {cx, cy, r, u: rnd(), v: rnd(), w: rnd(), z: rnd()}; dots.push(dot);
    const key = gx+','+gy; (grid.get(key) || grid.set(key, []).get(key)).push(dot);
  }
  /* fill: small dots in the holes left between the big ones, as on printed plates */
  if (P.fill) for (let n = 0; n < 60000 && dots.length < 14000; n++) {
    const r = P.fill[0] + rnd() * (P.fill[1] - P.fill[0]), a = rnd()*Math.PI*2, d = Math.sqrt(rnd()) * (RAD - r);
    const cx = C + d*Math.cos(a), cy = C + d*Math.sin(a), gx = Math.floor(cx/G), gy = Math.floor(cy/G);
    let ok = true;
    for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (const o of grid.get((gx+i)+','+(gy+j)) || []) if (Math.hypot(o.cx-cx, o.cy-cy) < o.r + r + P.gap) { ok = false; break; }
    if (!ok) continue;
    const dot = {cx, cy, r, u: rnd(), v: rnd(), w: rnd(), z: rnd()}; dots.push(dot);
    const key = gx+','+gy; (grid.get(key) || grid.set(key, []).get(key)).push(dot);
  }
  return dots;
}
function textMask(text) {
  const c = canvasOf(512, 512), x = c.getContext('2d', {willReadFrequently:true});
  const t = text.trim() || ' ';
  x.font = 'bold 300px "Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif';
  const w = x.measureText(t).width, size = Math.min(300, 300 * 360 / Math.max(w, 1));
  x.font = `bold ${size}px "Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
  x.fillText(t, 256, 270);
  return x.getImageData(0, 0, 512, 512).data;
}
/* Plate types of a standard screening test, as colour rules (linear RGB).
   RG_V: number vs background differ in hue at equal brightness: ΔE 20 for normal vision; for protan and
   deutan viewers almost only a brightness step is left (chroma ΔE 4.4), which strong lightness noise hides.
   VB: a blue–yellow step that red–green dichromats keep (the second number of a transformation plate).
   CL_V: one digit per red–green type, each invisible to exactly one of them (classification plates). */
const RG_BASE = [0.2, 0.2, 0.1], RG_V = [0.1993, -0.0673, 0.0021];
const scaleToDE = (base, v, target) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, a = base.map((b, j) => b + m * v[j] / 2), c = base.map((b, j) => b - m * v[j] / 2); if (dE(a, c) < target) lo = m; else hi = m; } return v.map(x => x * lo); };
const VB = scaleToDE(RG_BASE, Li.map(r => r[2]), 7.5);
const CL_V = {p: Li.map(r => r[0] * 0.124), d: Li.map(r => r[1] * -0.15)};
/* Tritan plates follow the HRR test: a neutral grey background of varying lightness, and a blue-violet number whose
   colours lie exactly on the tritan confusion line through that grey (grey + t·v_t), so a tritanope sees only grey. */
const TRI_GREY = [0.2, 0.2, 0.2];
const TRI_V = (() => { const v = Li.map(r => r[2]); let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dE(TRI_GREY.map((g, j) => g + m * v[j]), TRI_GREY) < 16) lo = m; else hi = m; } return v.map(x => x * lo); })();
const triColour = (inside, s, f) => TRI_GREY.map((g, i) => Math.min(1, Math.max(0, f * (g + (inside ? s * TRI_V[i] : 0)))));

/* the colour of one dot: reg says which shapes the dot falls in (a: the number, b: the second number, c: one flag per character) */
function specColour(dot, reg, sp) {
  const f = 1 + (dot.u - 0.5) * 2 * sp.jitter * 0.8, sg = reg.a ? 1 : -1, s = sp.s == null ? 1 : sp.s;
  let c;
  if (sp.type === 'demo') { const pal = reg.a ? CLASSIC.fig : CLASSIC.bg, q = linOfHex(pal[Math.floor(dot.v * pal.length)]), Y = 0.2126*q[0] + 0.7152*q[1] + 0.0722*q[2]; return q.map(x => Math.min(1, x * 0.24 / Y * f)); }
  if (sp.type === 'vanish' && sp.k === 't') return triColour(reg.a, s, f);
  if (sp.type === 'vanish') { const B = PLATE_BASE[sp.k], v = Li.map(r => r[MISSING[sp.k]]); c = B.base.map((b, i) => b + sg * s * B.k * v[i]); }
  else if (sp.type === 'rg') c = RG_BASE.map((b, i) => b + sg * s * RG_V[i]);
  else if (sp.type === 'transform') { const sb = reg.b ? 0.5 : -0.5; c = RG_BASE.map((b, i) => b + sg * s * RG_V[i] + sb * VB[i]); }
  else if (sp.type === 'classify') { c = RG_BASE.slice(); (reg.c || []).forEach((on, j) => { if (on && sp.ord[j]) { const v = CL_V[sp.ord[j]]; c = c.map((x, i) => x + v[i]); } }); }
  return c.map(x => Math.min(1, Math.max(0, f * x)));
}
/* masks for the whole text and for each character, laid out exactly like textMask */
function charMasks(text) {
  const t = (text || '').trim() || ' ', c = canvasOf(512, 512), x = c.getContext('2d', {willReadFrequently:true});
  x.font = 'bold 300px "Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif';
  const w = x.measureText(t).width, size = Math.min(300, 300 * 360 / Math.max(w, 1));
  x.font = `bold ${size}px "Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif`; x.textBaseline = 'middle'; x.textAlign = 'left';
  const W = x.measureText(t).width, x0 = 256 - W / 2, out = [];
  for (let i = 0; i < t.length; i++) {
    x.clearRect(0, 0, 512, 512); x.fillStyle = '#000'; x.fillText(t[i], x0 + x.measureText(t.slice(0, i)).width, 270);
    out.push(x.getImageData(0, 0, 512, 512).data);
  }
  return out;
}
function dotRegion(dt, masks, maskB) {
  const i = (Math.min(511, Math.round(dt.cy)) * 512 + Math.min(511, Math.round(dt.cx))) * 4 + 3, c = masks.map(m => m[i] > 128);
  return {a: c.some(Boolean), b: maskB ? maskB[i] > 128 : false, c};
}
function drawSpecPlate(cv, sp) {
  const x = cv.getContext('2d'), dots = genDots({...STD_DOTS, gap:0.8, fill:[2.2, 4.5]}, sp.seed), masks = charMasks(sp.text), mB = sp.text2 ? charMasks(sp.text2).reduce((a, m) => { for (let i = 3; i < m.length; i += 4) if (m[i] > a[i]) a[i] = m[i]; return a; }, new Uint8ClampedArray(512 * 512 * 4)) : null;
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#f7f4ec'; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill();
  for (const dt of dots) { x.fillStyle = hexOf(specColour(dt, dotRegion(dt, masks, mB), sp)); x.beginPath(); x.arc(dt.cx, dt.cy, dt.r, 0, 7); x.fill(); }
}
const CLASSIC = {fig:['#e0703a','#d5582f','#ec8f45','#c94b2b','#f09a55','#d86a3e'], bg:['#8fae5a','#a9bb63','#7d9c4c','#b8c36e','#98b062','#6f8f45']};
const PLATE_BASE = {p:{base:[0.22,0.2,0.1], k:0.062}, d:{base:[0.2,0.2,0.1], k:-0.075}, t:{base:[0.26,0.22,0.14], k:0.1}};
function dotColour(dot, reg, k) {
  const c = baseDotColour(dot, reg, k), P = st.plate;
  if (!P.hue && !P.sat) return c;
  const L = oklab(c), th = (dot.w - 0.5) * 2 * P.hue * Math.PI / 180, sc = Math.max(0, 1 + (dot.z - 0.5) * 2 * P.sat), co = Math.cos(th), si = Math.sin(th);
  return unoklab([L[0], (L[1]*co - L[2]*si) * sc, (L[1]*si + L[2]*co) * sc]).map(x => Math.min(1, Math.max(0, x)));
}
function baseDotColour(dot, reg, k) {
  const P = st.plate, f = 1 + (dot.u - 0.5) * 2 * P.jitter * 0.8;
  if (P.scheme === 'transform') return specColour(dot, reg, {type:'transform', jitter: Math.max(P.jitter, 0.48)});
  if (P.scheme === 'classify') return specColour(dot, reg, {type:'classify', ord:['p','d'], jitter: P.jitter});
  const inside = reg.a;
  if (P.scheme === 'classic') { const pal = inside ? CLASSIC.fig : CLASSIC.bg, c = linOfHex(pal[Math.floor(dot.v * pal.length)]), Y = 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]; return c.map(x => Math.min(1, x * 0.24 / Y * f)); }
  if (P.scheme === 'custom') return linOfHex(inside ? $('#figCol').value : $('#bgCol').value).map(x => Math.min(1, x*f));
  if (k === 't') return triColour(inside, 1, f);
  const B = PLATE_BASE[k], v = Li.map(r => r[MISSING[k]]), sg = inside ? 1 : -1;
  return B.base.map((b,i) => Math.min(1, Math.max(0, f * (b + sg*B.k*v[i]))));
}
let plateBase = null, plateMask = null, plateTimer = 0, aeTok = 0, aeWanted = false;
function regionDiff(img) { /* OKLab difference of mean figure vs mean background pixel colour */
  const d = img.data, m = plateMask, A = [0,0,0,0], B = [0,0,0,0];
  for (let i = 0; i < d.length; i += 4) { const t = m[i] > 200 ? A : m[i+1] > 200 ? B : null; if (!t) continue; t[0] += LIN[d[i]]; t[1] += LIN[d[i+1]]; t[2] += LIN[d[i+2]]; t[3]++; }
  if (!A[3] || !B[3]) return null;
  return dE(A.slice(0,3).map(v => v/A[3]), B.slice(0,3).map(v => v/B[3]));
}
const putCanvas = (id, img) => $(id).getContext('2d').putImageData(img, 0, 0);
function drawPlates() {
  press('#schemeSeg','s',st.plate.scheme);
  if (st.plate.scheme === 'transform' && !st.plate.text2) st.plate.text2 = otherNumber(st.plate.text);
  const k = TK[st.type], dots = plateDots(), masks = charMasks(st.plate.text), mB = st.plate.scheme === 'transform' ? charMasks(st.plate.text2).reduce((a, m) => { for (let i = 3; i < m.length; i += 4) if (m[i] > a[i]) a[i] = m[i]; return a; }, new Uint8ClampedArray(512 * 512 * 4)) : null;
  renderScheme(k); $$('.typeName').forEach(el => el.textContent = st.type);
  const c = canvasOf(512, 512), x = c.getContext('2d', {willReadFrequently:true}), mc = canvasOf(512, 512), mx = mc.getContext('2d', {willReadFrequently:true});
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#f7f4ec'; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill();
  mx.fillStyle = '#000'; mx.fillRect(0, 0, 512, 512);
  for (const dt of dots) {
    const reg = dotRegion(dt, masks, mB), inside = reg.a;
    x.fillStyle = hexOf(dotColour(dt, reg, k)); x.beginPath(); x.arc(dt.cx, dt.cy, dt.r, 0, 7); x.fill();
    mx.fillStyle = inside ? '#ff0000' : '#00ff00'; mx.beginPath(); mx.arc(dt.cx, dt.cy, Math.max(1, dt.r - 1.5), 0, 7); mx.fill();
  }
  plateBase = x.getImageData(0, 0, 512, 512); plateMask = mx.getImageData(0, 0, 512, 512).data;
  const views = [plateBase, transformPixels(plateBase, k, 'sim'), transformPixels(plateBase, k, 'ds')];
  views[4] = transformPixels(plateBase, k, 'dal');
  views.forEach((v, i) => { if (!v) return; putCanvas('#pc' + i, v); const r = regionDiff(v); $('#pd' + i).textContent = r == null ? '' : `ΔE ${r.toFixed(1)}`; });
  clearTimeout(plateTimer);
  if (aeWanted) for (const j of [3, 5]) { $('#pc' + j).getContext('2d').clearRect(0, 0, 512, 512); $('#pd' + j).textContent = ''; }
  if (aeWanted) plateTimer = setTimeout(runPlateAE, 250); else showAEPrompt();
}
function showAEPrompt() {
  for (const j of [3, 5]) { $('#pc' + j).getContext('2d').clearRect(0, 0, 512, 512); $('#pd' + j).textContent = ''; }
  $('#aeOvl2').innerHTML = '';
  $('#aeOvl').innerHTML = `<div><button class="btn" id="aeLoad">Run the autoencoder</button><p class="small mute" style="margin:8px 0 0">Downloads the ${st.type} model (27 MB) once.</p></div>`;
  $('#aeLoad').addEventListener('click', () => { aeWanted = true; runPlateAE(); });
}
async function runPlateAE() {
  const tok = ++aeTok, type = st.type, k = TK[type], base = plateBase;
  const ovl = $('#aeOvl'); if (!sessions[type]) $('#aeOvl2').innerHTML = '<p class="small mute">Loading the model…</p>';
  if (!sessions[type]) ovl.innerHTML = `<div style="width:80%"><span class="small" id="aeMsg">Loading the ${type} model…</span><div class="prog"><i id="aeBar"></i></div></div>`;
  try {
    await getSession(type, (p, got, phase) => { const b = $('#aeBar'), m = $('#aeMsg'); if (b) b.style.width = (p*100).toFixed(0) + '%'; if (m) m.textContent = phase === 'script' ? `Downloading the ${type} model (27 MB)…` : phase ? 'Starting the runtime…' : `Loading the ${type} model… ${(got/1e6).toFixed(1)} of 26.9 MB`; });
    if (tok !== aeTok) return;
    ovl.innerHTML = '';
    const out = await runNet(type, base);
    if (tok !== aeTok) return;
    const seen = transformPixels(out, k, 'sim');
    putCanvas('#pc3', seen); const r = regionDiff(seen); $('#pd3').textContent = r == null ? '' : `ΔE ${r.toFixed(1)}`;
    putCanvas('#pc5', out); const r5 = regionDiff(out); $('#pd5').textContent = r5 == null ? '' : `ΔE ${r5.toFixed(1)}`; $('#aeOvl2').innerHTML = '';
  } catch (e) { if (tok === aeTok) ovl.innerHTML = `<p class="small">The model could not run here: ${esc(e.message)}</p>`; }
}

/* ---------- tap to reveal ---------- */
const SPARK = ['#E69F00', '#56B4E9', '#0072B2', '#F0E442', '#CC79A7', '#009E73'];
function revealFig(f, rx = 50, ry = 50) {
  if (!f || !f.classList.contains('hid')) return;
  if (!reduced) {
    f.style.setProperty('--rx', rx + '%'); f.style.setProperty('--ry', ry + '%');
    if (!f.querySelector('.shine')) f.insertAdjacentHTML('beforeend', '<span class="shine" aria-hidden="true"></span>');
    f.classList.remove('revealing'); void f.offsetWidth; f.classList.add('revealing');
    clearTimeout(f._rvT); f._rvT = setTimeout(() => f.classList.remove('revealing'), 1900);
    burst(f, rx, ry);
  }
  f.classList.remove('hid');
  if ((f.dataset.r === '3' || f.dataset.r === '5') && !aeWanted) { aeWanted = true; $('#aeOvl').innerHTML = ''; runPlateAE(); }
}
/* the top-row autoencoder plate stays revealed: run the model the first time the plates scroll into view */
if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); if (!aeWanted) { aeWanted = true; $('#aeOvl').innerHTML = ''; runPlateAE(); } } }, {rootMargin:'200px'}); io.observe($('#plateGrid')); }
function hidePlates() { $$('#plateGrid figure[data-r]').forEach(f => f.classList.add('hid')); }
/* dots fly out from the tap point, in the colour-blind-safe palette */
function burst(f, rx, ry) {
  const w = f.querySelector('canvas').offsetWidth, x0 = w * rx / 100, y0 = w * ry / 100;
  const rp = document.createElement('span'); rp.className = 'ripple'; rp.style.cssText = `left:${x0}px;top:${y0}px;--w:${w}px`; f.appendChild(rp);
  rp.animate([{transform:'scale(.05)', opacity:.95}, {transform:'scale(1.2)', opacity:0}], {duration:850, easing:'ease-out'}).onfinish = () => rp.remove();
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('span'), a = Math.random() * Math.PI * 2, r = w * (0.22 + Math.random() * 0.34), s = 5 + Math.random() * 9;
    d.className = 'spark'; d.style.cssText = `left:${x0}px;top:${y0}px;--s:${s}px;background:${SPARK[i % SPARK.length]}`;
    f.appendChild(d);
    d.animate([{transform:'translate(0,0) scale(.4)', opacity:1}, {transform:`translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(1)`, opacity:.9, offset:.6},
      {transform:`translate(${Math.cos(a) * r * 1.25}px,${Math.sin(a) * r * 1.25 + 14}px) scale(.2)`, opacity:0}],
      {duration:700 + Math.random() * 400, easing:'cubic-bezier(.15,.7,.3,1)'}).onfinish = () => d.remove();
  }
}
$('#plateGrid').addEventListener('click', e => {
  const c = e.target.closest('.cover'); if (!c) return;
  const r = c.getBoundingClientRect(), keyb = !e.clientX && !e.clientY;
  revealFig(c.closest('figure'), keyb ? 50 : Math.round(100 * (e.clientX - r.left) / r.width), keyb ? 50 : Math.round(100 * (e.clientY - r.top) / r.width));
});
$('#revealAll').addEventListener('click', () => $$('#plateGrid figure[data-r]').forEach((f, i) => setTimeout(() => revealFig(f), reduced ? 0 : i * 180)));
$('#hideAll').addEventListener('click', hidePlates);

/* ---------- random plate with a guess ---------- */
let plateSecret = false;
const randText = () => Math.random() < 0.25 ? String(2 + Math.floor(Math.random() * 8)) : String(12 + Math.floor(Math.random() * 87)).replace(/0/g, () => String(2 + Math.floor(Math.random() * 8)));
function endSecret() { plateSecret = false; $('#guessRow').hidden = true; $('#plateText').placeholder = ''; }
$('#randPlate').addEventListener('click', () => {
  st.plate.text = randText(); st.plate.seed = 1 + Math.floor(Math.random() * 2147483000); dotsCache = null;
  plateSecret = true; $('#plateText').value = ''; $('#plateText').placeholder = 'hidden';
  $('#guessRow').hidden = false; $('#guessIn').value = ''; $('#guessMsg').textContent = '';
  hidePlates(); drawPlates(); $('#guessIn').focus({preventScroll:true});
});
function checkGuess(show) {
  const ans = st.plate.text, g = $('#guessIn').value.trim().toUpperCase();
  const msg = show ? `It was ${ans}.` : g === ans ? `Right, it is ${ans}. Now tap the other plates to see what a viewer with ${st.type} would read.` : g ? `Not quite: it was ${ans}. Does the first plate look different now you know?` : `It was ${ans}.`;
  $('#guessMsg').innerHTML = `<b style="color:${g === ans && !show ? 'var(--ae)' : 'inherit'}">${esc(msg)}</b>`;
  $('#plateText').value = ans; plateSecret = false; $('#plateText').placeholder = '';
}
$('#guessCheck').addEventListener('click', () => checkGuess(false));
$('#guessShow').addEventListener('click', () => checkGuess(true));
$('#guessIn').addEventListener('keydown', e => { if (e.key === 'Enter') checkGuess(false); });
$('#plateText').addEventListener('input', endSecret);
$('#plateChips').addEventListener('click', endSecret);
