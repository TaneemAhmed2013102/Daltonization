"""Test the trained autoencoders on high-resolution photographs.

For every image and deficiency, the daltonize formula at full resolution is the
reference. Each inference mode in cvd_model.infer is scored against it with
PSNR and SSIM, and timed. Web-sized copies of the outputs are written for the
portfolio site.

    python toolkit/hires_eval.py --images hires_test/originals --out hires_test/results \
        --web ../docs/img/hires
"""
import argparse
import glob
import json
import os

import numpy as np
import torch
from PIL import Image
from skimage.metrics import peak_signal_noise_ratio, structural_similarity

import cvd_model as cm


def to_np(x):
    return x[0].permute(1, 2, 0).cpu().numpy().astype(np.float64)


def web_copy(x, path, long_side):
    arr = (x[0].clamp(0, 1).permute(1, 2, 0).cpu().numpy() * 255 + 0.5).astype(np.uint8)
    im = Image.fromarray(arr)
    im.thumbnail((long_side, long_side), Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, quality=82, optimize=True, progressive=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--out", required=True, help="folder for results.json")
    ap.add_argument("--web", help="folder for web-sized images (optional)")
    ap.add_argument("--web-size", type=int, default=1400)
    ap.add_argument("--web-modes", default="colorfit,full")
    ap.add_argument("--device", default="auto")
    args = ap.parse_args()

    dev = cm.pick_device(args.device)
    paths = sorted(glob.glob(os.path.join(args.images, "*.jpg")) + glob.glob(os.path.join(args.images, "*.png")))
    models = {t: cm.load_model(t, device=dev) for t in "pdt"}
    web_modes = args.web_modes.split(",")
    # warm-up so the first timing is fair
    for m in models.values():
        cm.infer(m, torch.rand(1, 3, 512, 512, device=dev), "full")

    rows = []
    for p in paths:
        name = os.path.splitext(os.path.basename(p))[0]
        x = cm.load_image(p, dev)
        h, w = x.shape[-2:]
        if args.web:
            web_copy(x, os.path.join(args.web, f"{name}_orig.jpg"), args.web_size)
        for t, model in models.items():
            target = cm.daltonize(x, t)
            tn = to_np(target)
            for mode in cm.MODES:
                out, sec = cm.timed(lambda: cm.infer(model, x, mode), dev)
                on = to_np(out)
                rows.append({
                    "image": name, "w": w, "h": h, "type": cm.TYPES[t], "mode": mode,
                    "psnr": round(float(peak_signal_noise_ratio(tn, on, data_range=1.0)), 3),
                    "ssim": round(float(structural_similarity(tn, on, channel_axis=2, data_range=1.0)), 4),
                    "seconds": round(sec, 4),
                })
                if args.web and mode in web_modes:
                    web_copy(out, os.path.join(args.web, f"{name}_{t}_{mode}.jpg"), args.web_size)
                print(f"{name} {t} {mode:8s} psnr {rows[-1]['psnr']:6.2f}  ssim {rows[-1]['ssim']:.4f}  {sec*1000:7.1f} ms")
    os.makedirs(args.out, exist_ok=True)
    summary = {}
    for t in cm.TYPES.values():
        for mode in cm.MODES:
            r = [x for x in rows if x["type"] == t and x["mode"] == mode]
            summary[f"{t}/{mode}"] = {k: round(float(np.mean([x[k] for x in r])), 4) for k in ("psnr", "ssim", "seconds")}
    with open(os.path.join(args.out, "results.json"), "w") as f:
        json.dump({"device": str(dev), "rows": rows, "summary": summary}, f, indent=1)
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
