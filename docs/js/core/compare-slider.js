/* ================= reusable before/after slider ================= */
function makeCmp(root) {
  root.style.setProperty('--x', '50%');
  root.innerHTML = '<img class="L" alt=""><div class="right"><img class="R" alt=""></div><div class="bar"></div><div class="knob" aria-hidden="true">⇔</div><span class="tag l"></span><span class="tag r"></span><div class="vnote"></div><input type="range" min="0" max="100" value="50" aria-label="Move the divider between the two images">';
  const L = root.querySelector('.L'), Rr = root.querySelector('.R');
  root.querySelector('input').addEventListener('input', e => root.style.setProperty('--x', e.target.value + '%'));
  L.addEventListener('load', () => { if (L.naturalWidth) root.style.aspectRatio = `${L.naturalWidth} / ${L.naturalHeight}`; });
  return {
    set(left, right, tags, note) {
      if (L.getAttribute('src') !== left.src) L.src = left.src;
      if (Rr.getAttribute('src') !== right.src) Rr.src = right.src;
      L.style.filter = left.filter || 'none'; Rr.style.filter = right.filter || 'none';
      L.alt = tags[0]; Rr.alt = tags[1];
      root.querySelector('.tag.l').textContent = tags[0]; root.querySelector('.tag.r').textContent = tags[1];
      root.querySelector('.vnote').textContent = note || '';
    }
  };
}
