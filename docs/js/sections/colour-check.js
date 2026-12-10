/* ---------- quick colour vision check ----------
   each test plate hides its number along one deficiency's confusion direction, so it vanishes for exactly that viewer */
/* Standard order, as in the Ishihara screening test: demonstration, transformation, vanishing and
   classification plates; then blue–yellow plates in the style of the HRR test, which Ishihara lacks. */
const QT_FULL = {p:'protanopia', d:'deuteranopia', t:'tritanopia'};
let qt = null;
const qtDraw = (cv, pl) => drawSpecPlate(cv, pl);
const digit = () => String(2 + Math.floor(Math.random() * 8));
function qtStart() {
  const used = new Set(), num = (len = 2) => { let t; do t = len === 1 ? digit() : digit() + digit(); while (used.has(t)); used.add(t); return t; };
  const seed = () => 1 + Math.floor(Math.random() * 2147483000), P = [];
  P.push({type:'demo', group:'demo', text:num(), jitter:0.28});
  for (let i = 0; i < 3; i++) P.push({type:'transform', group:'rg', text:num(), text2:num(), jitter:0.48});
  [1, 0.9, 0.8, 0.7].forEach(sv => P.push({type:'rg', group:'rg', s:sv, text:num(Math.random() < 0.3 ? 1 : 2), jitter:0.55}));
  for (let i = 0; i < 2; i++) { let t; do t = digit() + digit(); while (t[0] === t[1] || used.has(t)); used.add(t); P.push({type:'classify', group:'cls', text:t, ord: Math.random() < 0.5 ? ['p','d'] : ['d','p'], jitter:0.3}); }
  [1, 0.8, 0.65].forEach(sv => P.push({type:'vanish', group:'t', k:'t', s:sv, text:num(), jitter:0.28}));
  qt = {plates: P.map(p => ({...p, seed:seed()})), i:0, ans:[]}; qtShow();
}
const QT_LABEL = {demo:'demonstration', transform:'transformation', rg:'vanishing', classify:'classification', vanish:'blue–yellow'};
/* ---------- second round: the missed plates, daltonized ---------- */
const qtPlateK = p => p.group === 't' ? 't' : qt.kRG;
async function qtDalImage(i, method) {
  const r = qt.r2, key = i + method;
  if (r.cache[key]) return r.cache[key];
  const p = qt.plates[i], k = qtPlateK(p), c = canvasOf(512, 512); drawSpecPlate(c, p);
  const img = c.getContext('2d').getImageData(0, 0, 512, 512);
  const out = method === 'formula' ? transformPixels(img, k, 'dal') : await runNet(QT_FULL[k], img);
  return r.cache[key] = out;
}
async function qtDalShow() {
  const r = qt.r2, list = qt.missed, i = list[r.j], p = qt.plates[i], k = qtPlateK(p), n = list.length;
  p.choices = p.choices || qtChoices(p.text, p);
  const prev = r.ans[r.method][i];
  $('#qtBody').innerHTML = `<div class="qt-run"><div class="qt-stage" style="position:relative"><canvas width="512" height="512" id="qtCv" class="in-r" role="img" aria-label="Daltonized plate"></canvas><div class="ovl" id="qtDalOvl"></div></div>
    <div><div class="seg" id="qtMeth" style="margin-bottom:12px"><button data-m="formula" aria-pressed="${r.method === 'formula'}">Daltonize formula</button><button data-m="ae" aria-pressed="${r.method === 'ae'}">Autoencoder</button></div>
    <div class="qt-dots" aria-hidden="true">${list.map((_, j) => `<i class="${j < r.j ? 'done' : j === r.j ? 'now' : ''}"></i>`).join('')}</div>
    <div class="small mute">Missed plate ${r.j + 1} of ${n} (plate ${i + 1}, ${QT_LABEL[p.type]}) · recoloured for ${QT_FULL[k]}</div>
    <p class="qt-ask">Can you see a number now?</p>
    <div class="qt-pick" role="group" aria-label="Your answer">${p.choices.map((c, j) => `<button data-v="${c}" aria-pressed="${prev === c}"><kbd>${j + 1}</kbd>${c}</button>`).join('')}
      <button data-v="" class="none" aria-pressed="${prev === ''}"><kbd>5</kbd>Still no number</button></div>
    <p class="small mute" style="margin:12px 0 0">Your first answer was ${qt.ans[i] ? `“${esc(qt.ans[i])}”` : '“I don’t see a number”'}. Switch between the formula and the autoencoder to compare them on the same plate.</p>
    <div class="toolbar" style="margin-top:12px"><button class="btn ghost" id="qtDalBack" ${r.j ? '' : 'disabled'}>← Back</button><button class="btn ghost" id="qtDalSkip">Show the summary</button></div></div></div>`;
  const cv = $('#qtCv'), tok = r.tok = (r.tok || 0) + 1;
  $('#qtMeth').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.m !== r.method) { r.method = b.dataset.m; qtDalShow(); } });
  $('#qtDalBack').addEventListener('click', () => { if (r.j) { r.j--; qtDalShow(); } });
  $('#qtDalSkip').addEventListener('click', qtDalSummary);
  const choose = btn => {
    if (r.busy) return; r.busy = true;
    $$('#qtBody .qt-pick button').forEach(x => x.setAttribute('aria-pressed', String(x === btn))); btn.classList.add('chosen');
    r.ans[r.method][i] = btn.dataset.v; cv.classList.add('out');
    setTimeout(() => { r.busy = false; r.j++; r.j < n ? qtDalShow() : qtDalSummary(); }, reduced ? 0 : 380);
  };
  qt.choose = choose;
  $('#qtBody .qt-pick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(b); });
  const pick = $$('#qtBody .qt-pick button'); pick.forEach(b => b.disabled = true);
  if (r.method === 'ae' && !sessions[QT_FULL[k]]) $('#qtDalOvl').innerHTML = `<div style="width:80%;background:var(--panel);padding:14px;border-radius:10px"><span class="small" id="qtDalMsg">Loading the ${QT_FULL[k]} model (27 MB, once)…</span><div class="prog"><i id="qtDalBar"></i></div></div>`;
  try {
    if (r.method === 'ae') await getSession(QT_FULL[k], (pr, got, phase) => { const b = $('#qtDalBar'); if (b) b.style.width = (pr * 100).toFixed(0) + '%'; });
    const img = await qtDalImage(i, r.method);
    if (tok !== r.tok) return;
    $('#qtDalOvl').innerHTML = ''; cv.getContext('2d').putImageData(img, 0, 0); pick.forEach(b => b.disabled = false);
  } catch (e) { if (tok === r.tok) { $('#qtDalOvl').innerHTML = `<p class="small" style="background:var(--panel);padding:12px;border-radius:8px">The autoencoder could not run here: ${esc(e.message)}. Switch to the formula.</p>`; } }
}
function qtDalSummary() {
  const r = qt.r2, list = qt.missed, P = qt.plates;
  qt.choose = null;
  const score = m => list.filter(i => r.ans[m][i] === P[i].text).length, tried = m => list.filter(i => i in r.ans[m]).length;
  const line = (m, nm) => tried(m) ? `<div><div class="small mute">${nm}</div><div class="n">${score(m)} of ${tried(m)}</div><div class="qt-bar"><i style="width:${score(m) / tried(m) * 100}%"></i></div><div class="small mute" style="margin-top:4px">missed plates you could read after it</div></div>` : `<div><div class="small mute">${nm}</div><div class="n">not tried</div><div class="small mute" style="margin-top:4px">switch to it on any plate to compare</div></div>`;
  const rows = list.map(i => { const p = P[i], cell = m => !(i in r.ans[m]) ? '<td class="mute">–</td>' : `<td class="${r.ans[m][i] === p.text ? 'ok' : 'no'}">${esc(r.ans[m][i] || 'none')} ${r.ans[m][i] === p.text ? '✓' : ''}</td>`;
    return `<tr><td>${i + 1}. ${QT_LABEL[p.type]}</td><td>${esc(p.text)}</td><td class="no">${esc(qt.ans[i] || 'none')}</td>${cell('formula')}${cell('ae')}</tr>`; }).join('');
  $('#qtBody').innerHTML = `<p class="qt-verdict">Daltonized plates: ${score('formula') || score('ae') ? 'daltonization brought some of the hidden numbers back.' : 'the hidden numbers stayed hidden.'}</p>
    <p class="caution small" role="note"><span aria-hidden="true">⚠</span><span>Not a medical diagnosis. Please do not label yourself colour blind from this preliminary screen: see an eye doctor for an accurate test.</span></p><div class="qt-res">${line('formula', 'Daltonize formula')}${line('ae', 'Autoencoder')}<div><div class="small mute">What this shows</div><p class="small" style="margin:6px 0 0">Daltonization moves the colour difference you cannot see into one you can. A plate that becomes readable is information given back. For tritan plates the formula sends the difference back into blue, so expect little there.</p></div></div>
    <div style="overflow-x:auto"><table class="qt-tab"><thead><tr><th>Plate</th><th>Number</th><th>First answer</th><th>Formula</th><th>Autoencoder</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="toolbar" style="margin-top:14px"><button class="btn" id="qtDalRe">Go through them again</button><button class="btn ghost" id="qtDalRes">Back to the results</button><button class="btn ghost" id="qtAgain2">Take the check again</button></div>`;
  $('#qtDalRe').addEventListener('click', () => { r.j = 0; r.method = tried('ae') < list.length && tried('formula') === list.length ? 'ae' : r.method; qtDalShow(); });
  $('#qtDalRes').addEventListener('click', qtResult);
  $('#qtAgain2').addEventListener('click', qtStart);
}
function qtIntro() {
  $('#qtBody').innerHTML = `<button class="btn" id="qtGo">Start the check (about one minute)</button>`;
  $('#qtGo').addEventListener('click', qtStart);
}
function qtChoices(ans, pl) {
  if (pl && pl.type === 'transform') return qtFill([ans, pl.text2], ans);
  if (pl && pl.type === 'classify') return qtFill([ans, ans[0], ans[1]], ans);
  return qtFill([ans], ans);
}
function qtFill(start, ans) {
  const set = new Set(start);
  while (set.size < 4) { const t = ans.length === 1 ? String(2 + Math.floor(Math.random() * 8)) : randText(); if (t.length === ans.length || Math.random() < 0.3) set.add(t); }
  return [...set].sort(() => Math.random() - 0.5);
}
let qtKeyRef = null;
function qtShow(dir = 1) {
  const pl = qt.plates[qt.i], n = qt.plates.length;
  pl.choices = pl.choices || qtChoices(pl.text, pl);
  const dots = qt.plates.map((_, j) => `<i class="${j < qt.i ? 'done' : j === qt.i ? 'now' : ''}"></i>`).join('');
  const prev = qt.ans[qt.i];
  $('#qtBody').innerHTML = `<div class="qt-run"><div class="qt-stage"><canvas width="512" height="512" id="qtCv" class="${dir > 0 ? 'in-r' : 'in-l'}" role="img" aria-label="Test plate ${qt.i + 1} of ${n}"></canvas></div>
    <div><div class="qt-dots" aria-hidden="true">${dots}</div><div class="small mute">Plate ${qt.i + 1} of ${n} · ${QT_LABEL[pl.type]} plate</div>
    <p class="qt-ask">${pl.type === 'demo' ? 'Everyone should read this one. Which number is it?' : 'Which number do you see?'}</p>
    <div class="qt-pick" role="group" aria-label="Your answer">${pl.choices.map((c, j) => `<button data-v="${c}" aria-pressed="${prev === c}"><kbd>${j + 1}</kbd>${c}</button>`).join('')}
      <button data-v="" class="none" aria-pressed="${prev === ''}"><kbd>5</kbd>I don’t see a number</button></div>
    <p class="small mute" style="margin:12px 0 0">Not sure? Pick “I don’t see a number”: an honest answer gives a better result than a guess. Keys 1 to 5 work too.</p>
    <div class="toolbar" style="margin-top:12px"><button class="btn ghost" id="qtBack" ${qt.i ? '' : 'disabled'}>← Back</button><button class="btn ghost" id="qtStop">Stop the check</button></div></div></div>`;
  qtDraw($('#qtCv'), pl);
  const choose = btn => {
    if (qt.busy) return; qt.busy = true;
    $$('#qtBody .qt-pick button').forEach(x => x.setAttribute('aria-pressed', String(x === btn)));
    btn.classList.add('chosen');
    qt.ans[qt.i] = btn.dataset.v;
    $('#qtCv').classList.add('out');
    setTimeout(() => { qt.busy = false; qt.i++; qt.i < n ? qtShow(1) : qtResult(); }, reduced ? 0 : 380);
  };
  qt.choose = choose;
  $('#qtBody .qt-pick').addEventListener('click', e => { const btn = e.target.closest('button'); if (btn) choose(btn); });
  $('#qtBack').addEventListener('click', () => { if (qt.i && !qt.busy) { qt.i--; qtShow(-1); } });
  $('#qtStop').addEventListener('click', () => { qt = null; qtIntro(); });
  if (!qtKeyRef) { qtKeyRef = e => { if (!qt || !qt.choose || !$('#qtBody .qt-pick') || e.target.closest('input,textarea')) return; const k = +e.key; if (k >= 1 && k <= 5) { const btns = $$('#qtBody .qt-pick button'); if (btns[k - 1]) { e.preventDefault(); qt.choose(btns[k - 1]); } } }; document.addEventListener('keydown', qtKeyRef); }
  if (qt.i === 0 && dir > 0) $('#qtBody .qt-pick button').focus({preventScroll:true});
}
function qtResult() {
  const P = qt.plates, A = qt.ans;
  const demoOK = A[0] === P[0].text;
  let rgRead = 0, rgN = 0, rgB = 0, votes = {p:0, d:0}, clsFull = 0, tRead = 0, tBold = false;
  P.forEach((p, i) => {
    if (p.group === 'rg') { rgN++; if (A[i] === p.text) rgRead++; if (p.type === 'transform' && A[i] === p.text2) rgB++; }
    if (p.type === 'classify') { if (A[i] === p.text) clsFull++; else if (A[i] === p.text[1]) votes[p.ord[0]]++; else if (A[i] === p.text[0]) votes[p.ord[1]]++; }
    if (p.group === 't') { if (A[i] === p.text) tRead++; else if (p.s === 1) tBold = true; }
  });
  const rgErr = rgN - rgRead, tMiss = 3 - tRead;
  const rgDef = rgErr >= 3, rgMaybe = rgErr === 2, triDef = tMiss >= 2;
  const rgType = votes.p > votes.d ? 'p' : votes.d > votes.p ? 'd' : null;
  const rgStrong = rgErr >= 5 || rgB >= 2 || votes.p + votes.d >= 2;
  let verdict, setType = null;
  if (!demoOK) verdict = 'You missed the demonstration plate, which everyone with normal or colour-deficient vision can read. This run is not reliable: check the screen settings and take the check again.';
  else if (!rgDef && !triDef) verdict = rgMaybe ? `No clear sign of a colour vision deficiency. You missed 2 of the ${rgN} red–green plates, which is borderline: in the standard test a few errors can happen with normal vision. Take the check again to be sure.` : 'No sign of a colour vision deficiency. You read the red–green plates and the blue–yellow plates like a person with normal colour vision.';
  else {
    const parts = [];
    if (rgDef) {
      const nm = rgType ? (rgType === 'p' ? 'protan' : 'deutan') : 'red–green';
      parts.push(`a <b>${nm} (${rgType ? (rgType === 'p' ? 'red' : 'green') + '-cone' : 'type unclear'}) deficiency</b>, ${rgStrong ? 'strong, close to the full dichromacy simulated on this page' : 'mild (anomalous trichromacy, the more common form)'}. You missed ${rgErr} of the ${rgN} red–green plates${rgB ? ` and read the red–green number on ${rgB} transformation plate${rgB > 1 ? 's' : ''}` : ''}${rgType ? `; the classification plates point to ${nm}` : '; the classification plates could not separate protan from deutan'}`);
      setType = rgType === 'p' ? 'protanopia' : 'deuteranopia';
    }
    if (triDef) { parts.push(`a <b>tritan (blue–yellow) deficiency</b>${tBold ? ', strong' : ''}. You missed ${tMiss} of the 3 blue–yellow plates`); if (!setType) setType = 'tritanopia'; }
    verdict = `You are closest to ${parts.join('. You also show ')}.`;
  }
  const clsTxt = votes.p > votes.d ? 'Points to protan' : votes.d > votes.p ? 'Points to deutan' : clsFull === 2 ? 'Both digits read' : 'No clear answer';
  const cards = [
    ['Red–green screening', `${rgRead} of ${rgN} read`, rgRead / rgN, `transformation and vanishing plates${rgB ? `; ${rgB} read as red–green` : ''}`, rgDef],
    ['Protan or deutan', clsTxt, clsFull / 2, `classification plates: ${clsFull} of 2 read in full`, rgDef && !!rgType],
    ['Blue–yellow (tritan)', `${tRead} of 3 read`, tRead / 3, 'HRR-style plates', triDef]
  ].map(([h, n, w, sub, top]) => `<div class="${top && demoOK ? 'top' : ''}"><div class="small mute">${h}</div><div class="n">${n}</div><div class="qt-bar"><i style="width:${w * 100}%"></i></div><div class="small mute" style="margin-top:4px">${sub}</div></div>`).join('');
  const cv = canvasOf(512, 512);
  const review = P.map((p, i) => { qtDraw(cv, p); const ok = A[i] === p.text; const exp = p.type === 'transform' ? `${p.text} (red–green: ${p.text2})` : p.type === 'classify' ? `${p.text} (${p.ord[0]} sees ${p.text[1]}, ${p.ord[1]} sees ${p.text[0]})` : p.text; return `<figure><img src="${cv.toDataURL('image/jpeg', 0.8)}" alt="Plate ${i + 1}"><div>${i + 1}. ${QT_LABEL[p.type]}</div><div class="${ok ? 'ok' : 'no'}">${esc(A[i] || '–')} ${ok ? '✓' : '→ ' + exp}</div></figure>`; }).join('');
  const missed = P.map((p, i) => i).filter(i => i > 0 && A[i] !== P[i].text);
  qt.kRG = rgType || 'd'; qt.missed = missed;
  const dalBox = missed.length ? `<div class="qt-dal"><div><b>${missed.length === 1 ? 'You missed one plate' : `You missed ${missed.length} plates`}${A.some((a, i) => i > 0 && a === '') ? ' or saw no number' : ''}.</b> Can daltonization bring ${missed.length === 1 ? 'it' : 'them'} back? See ${missed.length === 1 ? 'it' : 'each one'} again, recoloured for ${rgDef || !triDef ? QT_FULL[qt.kRG] : 'tritanopia'} by the formula or by the autoencoder.</div><button class="btn" id="qtDalGo">Try the daltonized plates</button></div>` : '';
  $('#qtBody').innerHTML = `<p class="qt-verdict">${verdict}</p><p class="caution small" role="note"><span aria-hidden="true">⚠</span><span>Not a medical diagnosis. Please do not label yourself colour blind from this preliminary screen: see an eye doctor for an accurate test.</span></p>${dalBox}<div class="qt-res">${cards}</div>
    <div class="toolbar">${setType && demoOK ? `<button class="btn" id="qtUse">Show this whole page for ${setType}</button>` : ''}<button class="btn ghost" id="qtAgain">Take the check again</button></div>
    <details style="margin-top:14px"><summary>Review every plate and your answers</summary><div class="qt-review">${review}</div></details>`;
  $('#qtAgain').addEventListener('click', qtStart);
  qt.choose = null; qt.resultHTML = $('#qtBody').innerHTML; qt.setType = setType;
  if ($('#qtDalGo')) $('#qtDalGo').addEventListener('click', () => { qt.r2 = {j:0, method:'formula', ans:{formula:{}, ae:{}}, cache:{}}; qtDalShow(); });
  if ($('#qtUse')) $('#qtUse').addEventListener('click', () => { st.type = setType; renderAll(); document.getElementById('plates').scrollIntoView({behavior: reduced ? 'auto' : 'smooth'}); });
}
qtIntro();

/* "Want to test?" badge: starts the check, and steps aside while a test is running */
{
  const box = $('#qtest'), want = $('#qtWant');
  const sync = () => box.classList.toggle('qt-running', !$('#qtGo'));
  new MutationObserver(sync).observe($('#qtBody'), {childList:true, subtree:true}); sync();
  want.addEventListener('click', () => {
    const go = $('#qtGo'); if (go) go.click();
    $('#qtBody').scrollIntoView({behavior:reduced ? 'auto' : 'smooth', block:'center'});
  });
}
