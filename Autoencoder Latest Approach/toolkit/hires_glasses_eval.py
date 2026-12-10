"""Autoencoder vs simulated colour-correcting glasses on high-resolution photos.

For every photo and deficiency, four corrections are compared: the daltonize formula,
the autoencoder (fully convolutional, native resolution), and simulated EnChroma CX1
and VINO glasses (toolkit/glasses.py). Each result is passed through the dichromat
simulation and scored against the simulated original with the paper's CVD metrics
(Delta E 2000, colour confusion index, SSIM, Michelson contrast, CVD-weighted colour
variance, distinct colours by DBSCAN), using the definitions in
evaluate_daltonization_vs_glassLast_*.ipynb.

Differences from the notebooks, on purpose: the autoencoder gets correctly normalised
[-1, 1] input; the dichromat simulation is daltonize.py's (the one the targets were made
with) for every method; metrics are computed on a 1200-px-wide copy for speed.

    python toolkit/hires_glasses_eval.py --images hires_test/originals \
        --out hires_test/results --web ../docs/img/hires
"""
import argparse
import glob
import json
import os

import colour
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from skimage import color
from skimage.metrics import structural_similarity
from sklearn.cluster import DBSCAN
from sklearn.preprocessing import StandardScaler

import cvd_model as cm
import glasses

HPE = np.array([[0.4002, 0.7076, -0.0808], [-0.2263, 1.1653, 0.0457], [0.0, 0.0, 0.9182]])
CONFUSION = {"protanopia": [0.0, 2.02344, -2.52581], "deuteranopia": [0.0, 0.494207, 0.0], "tritanopia": [1.0, 0.0, 0.0]}
METHODS = ("formula", "autoencoder", "enchroma", "vino")


def metrics(ref, img, cvd, rng):
    lab_ref, lab = color.rgb2lab(ref), color.rgb2lab(img)
    de = float(np.mean(colour.difference.delta_E_CIE2000(lab_ref.reshape(-1, 3), lab.reshape(-1, 3))))
    cci = float(np.var((color.lab2rgb(lab).reshape(-1, 3) @ HPE.T) @ np.array(CONFUSION[cvd])))
    ssim = float(structural_similarity(ref, img, data_range=1.0, win_size=7, channel_axis=-1))
    g = color.rgb2gray(img)
    contrast = float((g.max() - g.min()) / max(g.max() + g.min(), 1e-10))
    prim = 2 if cvd != "tritanopia" else 1
    variance = float(0.7 * np.var(lab[..., prim]) + 0.3 * np.var(lab[..., 0]))
    px = img.reshape(-1, 3)
    px = px[rng.choice(len(px), 3000, replace=False)]
    w = color.rgb2lab(px).reshape(-1, 3)
    w[:, prim] *= 1.5
    w[:, 0] *= 1.2
    labels = DBSCAN(eps=0.3, min_samples=3).fit_predict(StandardScaler().fit_transform(w))
    distinct = max(len(set(labels)) - (1 if -1 in labels else 0), 1)
    return {"DeltaE": de, "CCI": cci, "SSIM": ssim, "Contrast": contrast, "Color_Variance": variance, "Distinct_Colors": distinct}


def np_img(x):
    return x[0].permute(1, 2, 0).clamp(0, 1).cpu().numpy().astype(np.float64)


def small(x, width=1200):
    h, w = x.shape[-2:]
    return F.interpolate(x, size=(round(h * width / w), width), mode="bilinear", antialias=True, align_corners=False)


def save_web(arr, path, long_side=1400):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8))
    im.thumbnail((long_side, long_side), Image.LANCZOS)
    im.save(path, quality=82, optimize=True, progressive=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--web", help="folder for web-sized glasses images (optional)")
    ap.add_argument("--device", default="auto")
    a = ap.parse_args()
    dev = cm.pick_device(a.device)
    models = {cb: cm.load_model(cb, None, dev) for cb in "pdt"}
    rng = np.random.default_rng(0)
    rows = []
    for path in sorted(glob.glob(os.path.join(a.images, "*.jpg"))):
        name = os.path.splitext(os.path.basename(path))[0]
        x = cm.load_image(path, dev)
        orig = np.asarray(Image.open(path).convert("RGB"), np.float64) / 255
        lens = {k: glasses.apply_glasses(orig, k) for k in ("enchroma", "vino")}
        if a.web:
            for k, v in lens.items():
                save_web(v, os.path.join(a.web, f"{name}_{k}.jpg"))
        lens_t = {k: torch.from_numpy(v).permute(2, 0, 1)[None].float().to(dev) for k, v in lens.items()}
        for cb in "pdt":
            cvd = cm.TYPES[cb]
            with torch.no_grad():
                out = {"formula": cm.daltonize(x, cb), "autoencoder": cm.infer(models[cb], x, "full"), **lens_t}
                ref = np_img(cm.simulate(small(x), cb))
                for m in METHODS:
                    sim = np_img(cm.simulate(small(out[m].clamp(0, 1)), cb))
                    rows.append({"image": name, "type": cvd, "method": m, **metrics(ref, sim, cvd, rng)})
            print(name, cvd, "done")
    summary = {}
    for cvd in cm.TYPES.values():
        for m in METHODS:
            sel = [r for r in rows if r["type"] == cvd and r["method"] == m]
            summary[f"{cvd}/{m}"] = {k: round(float(np.mean([r[k] for r in sel])), 4) for k in sel[0] if k not in ("image", "type", "method")}
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, "glasses_hires.json"), "w") as f:
        json.dump({"summary": summary, "rows": rows, "lens_gains": {k: [round(float(v), 4) for v in glasses.lens_ratios(k)] for k in ("enchroma", "vino")},
                   "note": "scored on 1200-px-wide copies against the simulated original; daltonize.py simulation"}, f, indent=1)
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
