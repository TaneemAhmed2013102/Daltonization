/* ================= try the model ================= */
const tryC = makeCmp($('#tryCmp'));
$('#trySamples').innerHTML = HI.slice(0, 8).map(id => `<button data-i="${id}" aria-label="Sample photo ${id}"><img src="img/hires/${id}_orig.jpg" alt="" loading="lazy"></button>`).join('');
let tryOut = null;
function setTryImage(src, label) { st.tryImg = {src, label}; tryOut = null; renderTry(); $('#tryStatus').textContent = `${label} loaded. Run the model to daltonize it.`; }
$('#trySamples').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTryImage(`img/hires/${b.dataset.i}_orig.jpg`, 'Sample photo'); });
const takeFile = f => { if (!f || !f.type.startsWith('image/')) { $('#tryStatus').textContent = 'That file is not an image.'; return; } const r = new FileReader(); r.onload = () => setTryImage(r.result, `“${f.name}”`); r.readAsDataURL(f); };
$('#tryFile').addEventListener('change', e => takeFile(e.target.files[0]));
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); takeFile(e.dataTransfer.files[0]); });
onSeg('#tryMode', b => { st.tryMode = b.dataset.m; renderTry(); });
onSeg('#tryView', b => { st.tryView = b.dataset.v; renderTry(); });
function renderTry() {
  press('#tryMode','m',st.tryMode); press('#tryView','v',st.tryView);
  $$('#trySamples button').forEach(b => b.setAttribute('aria-pressed', String(!!st.tryImg && st.tryImg.src === `img/hires/${b.dataset.i}_orig.jpg`)));
  const k = TK[st.type], f = st.tryView === 'sim' ? `url(#sim-${k})` : 'none';
  const src = st.tryImg ? st.tryImg.src : `img/hires/${HI[0]}_orig.jpg`, ran = tryOut && tryOut.type === st.type && tryOut.from === src;
  tryC.set({src, filter:f}, {src: ran ? tryOut.src : src, filter:f}, ['Original', ran ? `Autoencoder (${st.type})` : 'Not run yet'], st.tryView === 'sim' ? `Both halves as a viewer with ${st.type} would see them` : '');
}
$('#tryRun').addEventListener('click', async () => {
  const btn = $('#tryRun'), status = $('#tryStatus'), prog = $('#tryProg'), type = st.type;
  if (!st.tryImg) setTryImage(`img/hires/${HI[0]}_orig.jpg`, 'Sample photo');
  const from = st.tryImg.src;
  btn.disabled = true; prog.hidden = false;
  try {
    await getSession(type, (p, got, phase) => { prog.firstChild.style.width = (p*100).toFixed(0) + '%'; status.textContent = phase === 'script' ? `Downloading the ${type} model (27 MB)…` : phase ? 'Starting the runtime…' : `Downloading the ${type} model: ${(got/1e6).toFixed(1)} of 26.9 MB`; });
    status.textContent = 'Running the network…';
    await new Promise(r => setTimeout(r, 30));
    const img = await loadImg(from), W = img.naturalWidth, H = img.naturalHeight, t0 = performance.now();
    let out;
    if (st.tryMode === 'full') {
      const s = Math.min(1, 768 / Math.max(W, H)), w = Math.max(32, Math.round(W*s/32)*32), h = Math.max(32, Math.round(H*s/32)*32);
      const res = await runNet(type, drawTo(img, w, h));
      const c = canvasOf(Math.round(W*s), Math.round(H*s)), tmp = canvasOf(w, h); tmp.getContext('2d').putImageData(res, 0, 0); c.getContext('2d').drawImage(tmp, 0, 0, c.width, c.height);
      out = {src: c.toDataURL('image/jpeg', 0.92), note: `${c.width}×${c.height}`};
    } else {
      const small = drawTo(img, 256, 256), res = await runNet(type, small), M = fitColour(small, res);
      const s = Math.min(1, 4096 / Math.max(W, H)), full = drawTo(img, Math.round(W*s), Math.round(H*s));
      out = {src: dataURL(applyColour(full, M)), note: `${full.width}×${full.height}`};
    }
    tryOut = {src: out.src, type, from};
    status.textContent = `Done: ${out.note} in ${((performance.now() - t0)/1000).toFixed(2)} s in this browser (${st.tryMode === 'full' ? 'fully convolutional' : 'colour-fit'}).`;
    renderTry();
  } catch (e) { status.textContent = 'The model could not run here: ' + e.message; }
  finally { btn.disabled = false; prog.hidden = true; }
});
