/* ================= ONNX runtime: the real autoencoder in the browser ================= */
const sessions = {}, loading = {}; let wasmReady = null;
async function getSession(type, onProg) {
  if (sessions[type]) return sessions[type];
  if (!window.ort) throw new Error('the ONNX runtime did not load.');
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
  if (!wasmReady) wasmReady = (async () => {
    /* a sandboxed viewer refuses fetch() of the page's own files; then the runtime's .wasm comes from a script as a blob: URL */
    try { const r = await fetch('ort/ort-wasm-simd.wasm', {method:'HEAD'}); if (!r.ok) throw 0; ort.env.wasm.wasmPaths = 'ort/'; }
    catch (e) {
      onProg && onProg(0, 0, 'script');
      await loadScript('ort/ort-wasm-simd.js');
      const bin = atob(window.ORT_WASM), u8 = new Uint8Array(bin.length); window.ORT_WASM = null;
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      ort.env.wasm.wasmPaths = {'ort-wasm-simd.wasm': URL.createObjectURL(new Blob([u8], {type:'application/wasm'}))};
    }
  })().catch(e => { wasmReady = null; throw e; });
  await wasmReady;
  if (!loading[type]) loading[type] = (async () => {
    /* the ONNX file is shipped as base64 inside a .js data file; fetched as text for a progress bar */
    let b64;
    try {
      const res = await fetch(`models/ae_${type}.js`);
      if (!res.ok) throw new Error('model file not found.');
      const total = 26929271, rd = res.body.getReader(), parts = []; let got = 0;
      for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; onProg && onProg(Math.min(1, got / total), got); }
      const raw = new Uint8Array(got); { let o = 0; for (const p of parts) { raw.set(p, o); o += p.length; } }
      const a = raw.indexOf(34) + 1, b = raw.lastIndexOf(34);
      b64 = new TextDecoder().decode(raw.subarray(a, b));
    } catch (e) {
      /* fetch refused (sandboxed viewer): load the same file as a script instead, without a byte count */
      onProg && onProg(0, 0, 'script');
      delete scriptCache[`models/ae_${type}.js`];
      await loadScript(`models/ae_${type}.js`); b64 = window.AE_MODEL; window.AE_MODEL = null;
      if (!b64) throw new Error('model file not found.');
    }
    onProg && onProg(1, 0, 'start');
    const bin = atob(b64), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return sessions[type] = await ort.InferenceSession.create(buf, {executionProviders:['wasm'], graphOptimizationLevel:'all'});
  })().catch(e => { delete loading[type]; throw e; });
  return loading[type];
}
async function runNet(type, img) { /* ImageData with width, height multiples of 32 -> ImageData */
  const {width:w, height:h, data:d} = img, n = w*h, f = new Float32Array(3*n);
  for (let i = 0; i < n; i++) { f[i] = d[4*i]/255; f[n+i] = d[4*i+1]/255; f[2*n+i] = d[4*i+2]/255; }
  const s = await getSession(type);
  const res = await s.run({[s.inputNames[0]]: new ort.Tensor('float32', f, [1,3,h,w])});
  const out = res[s.outputNames[0]].data;
  const r = new ImageData(w, h);
  for (let i = 0; i < n; i++) { r.data[4*i] = out[i]*255 + .5; r.data[4*i+1] = out[n+i]*255 + .5; r.data[4*i+2] = out[2*n+i]*255 + .5; r.data[4*i+3] = 255; }
  return r;
}
function fitColour(src, dst) { /* affine map in linear RGB, least squares over unclipped pixels -> 4x3 */
  const A = Array.from({length:4}, () => new Float64Array(4)), B = Array.from({length:4}, () => new Float64Array(3));
  const s = src.data, d = dst.data;
  for (let i = 0; i < s.length; i += 4) {
    const y = [LIN[d[i]], LIN[d[i+1]], LIN[d[i+2]]]; if (y.some(v => v < 0.002 || v > 0.998)) continue;
    const x = [LIN[s[i]], LIN[s[i+1]], LIN[s[i+2]], 1];
    for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) A[a][b] += x[a]*x[b]; for (let c = 0; c < 3; c++) B[a][c] += x[a]*y[c]; }
  }
  for (let a = 0; a < 4; a++) A[a][a] += 1e-6;
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c+1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = 0; r < 4; r++) if (r !== c) { const q = A[r][c] / A[c][c]; for (let k = 0; k < 4; k++) A[r][k] -= q*A[c][k]; for (let k = 0; k < 3; k++) B[r][k] -= q*B[c][k]; } }
  return B.map((row, r) => Array.from(row, v => v / A[r][r]));
}
function applyColour(src, M) {
  const out = new ImageData(src.width, src.height), a = src.data, o = out.data;
  for (let i = 0; i < a.length; i += 4) { const r = LIN[a[i]], g = LIN[a[i+1]], b = LIN[a[i+2]];
    for (let c = 0; c < 3; c++) o[i+c] = enc(r*M[0][c] + g*M[1][c] + b*M[2][c] + M[3][c]); o[i+3] = 255; }
  return out;
}
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const drawTo = (src, w, h) => { const c = canvasOf(w, h), x = c.getContext('2d', {willReadFrequently:true}); x.fillStyle = '#fff'; x.fillRect(0,0,w,h); x.drawImage(src, 0, 0, w, h); return x.getImageData(0, 0, w, h); };
const dataURL = img => { const c = canvasOf(img.width, img.height); c.getContext('2d').putImageData(img, 0, 0); return c.toDataURL('image/jpeg', 0.92); };
