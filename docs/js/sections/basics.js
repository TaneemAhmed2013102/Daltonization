/* ================= vision basics ================= */
const DEFS = [
 ['Normal (trichromatic) vision', 'The eye has three kinds of colour-sensing cells, called cones. The long-wavelength (L) cones respond most to reddish light, the medium (M) cones to greenish light and the short (S) cones to bluish light, with peaks near 570, 545 and 445 nm. Every colour you see is the brain comparing those three signals, which is why it is called trichromatic vision. Two lights look identical only when all three signals match.'],
 ['Colour vision deficiency (CVD)', 'Usually called colour blindness, although almost nobody with it sees in black and white. Some colours that look different to most people look the same, because a cone type is missing or its sensitivity has shifted. About 1 in 12 men and 1 in 200 women have it. The red–green forms are inherited on the X chromosome, which is why men are affected far more often.'],
 ['Dichromat', 'A person with only two of the three cone types working. They still see colour, but with two signals instead of three, colour has one dimension fewer: whole families of colours that differ only in the missing cone’s signal fall on a single <i>confusion line</i> and look identical. Protanopes, deuteranopes and tritanopes are the three kinds of dichromat, and they are the viewers this project designs for.'],
 ['Protanopia', 'The L (red-sensitive) cones are missing. Reds, oranges, browns and greens are confused, because the difference between the L and M signals is gone. Long-wavelength light also looks dimmer, so a red traffic light or a ripe tomato looks darker than it does to most people. Around 1% of men.'],
 ['Deuteranopia', 'The M (green-sensitive) cones are missing. Reds and greens are confused in the same way as in protanopia, but brightness looks almost normal, because the L cones still respond to long wavelengths. John Dalton, after whom daltonization is named, described his own deuteranopia in 1794. Around 1% of men.'],
 ['Tritanopia', 'The S (blue-sensitive) cones are missing. Blues are confused with greens and yellows with violets and pinks, because the blue–yellow signal, S compared with L+M, is gone. It is very rare, about 1 in 10,000 people, and the inherited form affects men and women equally.'],
 ['Anomalous trichromacy', 'The milder and more common form: all three cone types work, but one is shifted towards another, so some colour differences shrink without disappearing (protanomaly, deuteranomaly, tritanomaly). This project models the complete, dichromatic case, which is the hardest one.'],
 ['Simulated view', 'A picture recoloured to show which colours collapse together for a dichromat. It converts the image to cone signals, rebuilds the missing cone from the other two so that greys and one anchor colour (blue, or red for tritanopia) stay the same, and converts back (Viénot, Brettel & Mollon 1999, in <code>daltonize.py</code>). It shows what a viewer can and cannot tell apart, not what their experience feels like.'],
 ['Daltonized image', 'A picture recoloured so that the differences a dichromat would miss move into colours they can still see. The formula subtracts the simulated view from the original, which leaves exactly the lost information, and adds that error back through a fixed matrix into the remaining channels (error shifting, Fidaner, Lin & Ozguven 2005). The autoencoder learns to produce the same result.']
];
function renderDefs() {
  $('#defs').innerHTML = DEFS.map(([t, a]) => `<div><dt>${t}</dt><dd>${a}</dd></div>`).join('');
  $('#learn').innerHTML = LEARN.map(([t, a]) => `<div><h4>${t}</h4><p>${a}</p></div>`).join('');
}
st.cone = 'n';
onSeg('#coneSeg', b => { st.cone = b.dataset.c; drawCones(); });
function drawCones() {
  press('#coneSeg','c',st.cone);
  const s = $('#coneFig svg'), W = s.clientWidth, H = s.clientHeight, C = D.cones; if (W < 50) return;
  const m = {l:36, r:W < 520 ? 12 : 70, t:12, b:50}, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const X = w => m.l + (w - 390) / 310 * iw, Y = v => m.t + (1 - v) * ih;
  let g = '';
  for (let v = 0; v <= 1.001; v += 0.5) g += `<line x1="${m.l}" x2="${m.l + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let w = 390; w < 700; w += 5) g += `<rect x="${X(w)}" y="${H - m.b + 6}" width="${iw/62 + 0.6}" height="10" fill="${wl2rgb(w + 2.5)}"/>`;
  for (let w = 400; w <= 700; w += W < 520 ? 100 : 50) g += `<text x="${X(w)}" y="${H - m.b + 32}" text-anchor="middle">${w}</text>`;
  g += `<text x="${m.l + iw}" y="${H - 4}" text-anchor="end">Wavelength, nm</text>`;
  const miss = {p:'L', d:'M', t:'S'}[st.cone], dash = {L:'', M:'7 4', S:'2 3'}, name = {L:'L (red-sensitive)', M:'M (green-sensitive)', S:'S (blue-sensitive)'};
  for (const c of ['S','M','L']) {
    const gone = c === miss, pts = C.wl.map((w,i) => `${X(w).toFixed(1)} ${Y(C[c][i]).toFixed(1)}`).join(' L');
    g += `<path d="M${pts}" fill="none" stroke="${gone ? 'var(--mute)' : 'var(--ink)'}" stroke-width="${gone ? 1.5 : 2.5}" stroke-dasharray="${gone ? '2 5' : dash[c]}" opacity="${gone ? 0.6 : 1}"/>`;
    const i = C[c].indexOf(Math.max(...C[c])), lx = X(C.wl[i]), ly = Y(1) - 4;
    g += `<text x="${lx + (c === 'L' ? 6 : c === 'M' ? -6 : 0)}" y="${ly + (c === 'S' ? 0 : 0)}" text-anchor="${c === 'L' ? 'start' : c === 'M' ? 'end' : 'middle'}" class="lab halo">${c}${gone ? ' (missing)' : ''}</text>`;
  }
  s.innerHTML = g;
  $('#coneNote').textContent = st.cone === 'n'
    ? 'Normalised sensitivity of the three cone types (Stockman & Sharpe 2000): S (blue-sensitive), M (green-sensitive) and L (red-sensitive). Every colour you see is the ratio of these three responses.'
    : `In ${({p:'protanopia',d:'deuteranopia',t:'tritanopia'})[st.cone]} the ${name[miss]} cones are missing, so colours that differ only in that cone's response cannot be told apart.`;
}
const roCone = new ResizeObserver(drawCones); roCone.observe($('#coneFig svg'));
