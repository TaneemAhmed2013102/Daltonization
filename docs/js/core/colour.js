/* ================= colour science, ported from daltonize.py (linear RGB) ================= */
const R = [[0.3904725,0.54990437,0.00890159],[0.07092586,0.96310739,0.00135809],[0.02314268,0.12801221,0.93605194]];
const Li = [[2.8583111,-1.62870796,-0.0248186967],[-0.210434776,1.15841493,0.000320463334],[-0.0418895045,-0.118154333,1.06888657]];
const CB = {p:[[0,0.90822864,0.008192],[0,1,0],[0,0,1]], d:[[1,0,0],[1.10104433,0,-0.00901975],[0,0,1]], t:[[1,0,0],[0,1,0],[-0.15773032,1.19465634,0]]};
const E = [[0,0,0],[0.7,1,0],[0.7,0,1]];
const I3 = [[1,0,0],[0,1,0],[0,0,1]];
const mm = (a,b) => a.map(r => b[0].map((_,j) => r.reduce((s,v,k) => s + v*b[k][j], 0)));
const lin2 = (a,b,f) => a.map((r,i) => r.map((v,j) => f(v,b[i][j])));
const mv = (m,v) => m.map(r => r[0]*v[0] + r[1]*v[1] + r[2]*v[2]);
const clamp = v => v.map(x => Math.min(1, Math.max(0, x)));
const SIM = {}, DAL = {};
for (const k of ['p','d','t']) { SIM[k] = mm(Li, mm(CB[k], R)); DAL[k] = lin2(I3, mm(E, lin2(I3, SIM[k], (a,b)=>a-b)), (a,b)=>a+b); }
const fv = m => m.map(r => r.map(x => x.toFixed(6)).join(' ') + ' 0 0').join(' ') + ' 0 0 0 1 0';
const fm = m => `<feColorMatrix type="matrix" values="${fv(m)}"/>`;
$('#filters').innerHTML = ['p','d','t'].map(k =>
  `<filter id="sim-${k}" color-interpolation-filters="linearRGB">${fm(SIM[k])}</filter>` +
  `<filter id="dal-${k}" color-interpolation-filters="linearRGB">${fm(DAL[k])}</filter>` +
  `<filter id="ds-${k}" color-interpolation-filters="linearRGB">${fm(DAL[k])}${fm(SIM[k])}</filter>`).join('');
const toL = x => x > 0.04045 ? Math.pow((x + 0.055) / 1.055, 2.4) : x / 12.92;
const toS = x => x <= 0.0031308 ? 12.92*x : 1.055*Math.pow(x, 1/2.4) - 0.055;
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = toL(i/255);
const SRGB = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) SRGB[i] = Math.round(toS(i/4096) * 255);
const enc = x => SRGB[Math.round(Math.min(1, Math.max(0, x)) * 4096)];
const hexOf = v => '#' + v.map(x => Math.round(Math.min(1, Math.max(0, toS(Math.min(1, Math.max(0, x))))) * 255).toString(16).padStart(2,'0')).join('');
const linOfHex = h => [1,3,5].map(i => toL(parseInt(h.slice(i, i+2), 16) / 255));
const oklab = ([r,g,b]) => {
  const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b), m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b), s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
  return [0.2104542553*l + 0.793617785*m - 0.0040720468*s, 1.9779984951*l - 2.428592205*m + 0.4505937099*s, 0.0259040371*l + 0.7827717662*m - 0.808675766*s];
};
const unoklab = ([L,a,b]) => {
  const l = (L + 0.3963377774*a + 0.2158037573*b) ** 3, m = (L - 0.1055613458*a - 0.0638541728*b) ** 3, s = (L - 0.0894841775*a - 1.291485548*b) ** 3;
  return [4.0767416621*l - 3.3077115913*m + 0.2309699292*s, -1.2684380046*l + 2.6097574011*m - 0.3413193965*s, -0.0041960863*l - 0.7034186147*m + 1.707614701*s];
};
const dE = (a,b) => { const A = oklab(a), B = oklab(b); return Math.hypot(A[0]-B[0], A[1]-B[1], A[2]-B[2]) * 100; };
const simC = (k, v) => clamp(mv(SIM[k], clamp(v)));
const dalC = (k, v) => { const c = clamp(v), s = simC(k, c), e = mv(E, c.map((x,i) => x - s[i])); return clamp(c.map((x,i) => x + e[i])); };
/* per-pixel image transform, same clipping order as daltonize.py: 'sim' or 'ds' (daltonize, then simulate) */
function transformPixels(src, k, mode) {
  const out = new ImageData(src.width, src.height), a = src.data, o = out.data, S = SIM[k];
  for (let i = 0; i < a.length; i += 4) {
    let r = LIN[a[i]], g = LIN[a[i+1]], b = LIN[a[i+2]];
    if (mode === 'ds' || mode === 'dal') {
      const sr = Math.min(1, Math.max(0, S[0][0]*r + S[0][1]*g + S[0][2]*b)), sg = Math.min(1, Math.max(0, S[1][0]*r + S[1][1]*g + S[1][2]*b)), sb = Math.min(1, Math.max(0, S[2][0]*r + S[2][1]*g + S[2][2]*b));
      const er = r - sr, eg = g - sg, eb = b - sb;
      g = Math.min(1, Math.max(0, g + 0.7*er + eg)); b = Math.min(1, Math.max(0, b + 0.7*er + eb));
      if (mode === 'dal') { o[i] = enc(r); o[i+1] = enc(g); o[i+2] = enc(b); o[i+3] = a[i+3]; continue; }
    }
    const nr = S[0][0]*r + S[0][1]*g + S[0][2]*b, ng = S[1][0]*r + S[1][1]*g + S[1][2]*b, nb = S[2][0]*r + S[2][1]*g + S[2][2]*b;
    o[i] = enc(nr); o[i+1] = enc(ng); o[i+2] = enc(nb); o[i+3] = a[i+3];
  }
  return out;
}
