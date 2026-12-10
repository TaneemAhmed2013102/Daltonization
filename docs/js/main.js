/* ================= render ================= */
function renderAll() {
  $$('[data-ctl=type]').forEach(el => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === st.type))));
  $$('.simName').forEach(el => el.textContent = 'Simulated ' + st.type);
  resetPair(); renderPresets();
  renderHero(); renderPipe(); renderPair(); renderMats(); renderMath(); drawScatter(); drawPlates(); renderTry();
  drawHi(); renderCrops(); renderShades(); renderFive(); renderGTable(); drawTrain(); renderTest(); renderDaily(); resetMini();
}


/* ================= start ================= */
renderDefs(); renderHiTable(); renderLayer(); renderAll(); loadScanImage();
if (document.fonts) document.fonts.ready.then(() => drawPlates());
