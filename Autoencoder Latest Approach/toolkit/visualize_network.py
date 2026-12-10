"""Look inside a trained autoencoder: feature maps, first-layer filters, skip-connection ablation.

For each photo the network runs on a 512-px-wide copy. For every block (enc1..enc5,
dec5..dec2, output) the eight channels whose smoothed response varies most across the photo are saved as a
2 x 4 grid of greyscale maps (white = strong response). The 32 learned 3x3 colour filters
of the first layer are exported with their BatchNorm folded in, so the browser can
apply them live. A second pass replaces every skip connection with zeros to show what
the decoder makes from the bottleneck alone.

    python toolkit/visualize_network.py --images hires_test/originals --ids 1080,517,106,34 \
        --type d --out ../docs/img/net --json ../docs/net.json
"""
import argparse
import json
import os

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

import cvd_model as cm

LAYERS = ["enc1", "enc2", "enc3", "enc4", "enc5", "dec5", "dec4", "dec3", "dec2"]


def forward_all(m, x, skips=True):
    z = (lambda t: t) if skips else torch.zeros_like
    e1 = m.enc1(x); e2 = m.enc2(e1); e3 = m.enc3(e2); e4 = m.enc4(e3); e5 = m.enc5(e4)
    d5 = m.dec5(e5)
    d4 = m.dec4(torch.cat([d5, z(e4)], 1))
    d3 = m.dec3(torch.cat([d4, z(e3)], 1))
    d2 = m.dec2(torch.cat([d3, z(e2)], 1))
    out = m.dec1(torch.cat([d2, z(e1)], 1))
    return dict(zip(LAYERS, [e1, e2, e3, e4, e5, d5, d4, d3, d2])), out


def grid(act, n=8, cols=4, tile_w=176, gap=3):
    a = act[0]
    smooth = F.avg_pool2d(a[None], 2)[0] if min(a.shape[1:]) >= 32 else a  # ignore checkerboard texture
    idx = smooth.flatten(1).std(1).argsort(descending=True)[:n]
    h, w = a.shape[1:]
    th = round(tile_w * h / w)
    rows = (n + cols - 1) // cols
    canvas = np.full((rows * th + (rows - 1) * gap, cols * tile_w + (cols - 1) * gap), 255, np.uint8)
    for k, c in enumerate(idx.tolist()):
        ch = a[c]
        ch = (ch - ch.min()) / (ch.max() - ch.min() + 1e-8)
        t = F.interpolate(ch[None, None], size=(th, tile_w), mode="nearest")[0, 0].numpy()
        r, q = divmod(k, cols)
        canvas[r * (th + gap):r * (th + gap) + th, q * (tile_w + gap):q * (tile_w + gap) + tile_w] = (t * 255).astype(np.uint8)
    return Image.fromarray(canvas), idx.tolist()


def save(arr01, path):
    Image.fromarray((arr01.clamp(0, 1)[0].permute(1, 2, 0).numpy() * 255 + 0.5).astype(np.uint8)).save(path, quality=86)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--ids", required=True)
    ap.add_argument("--type", default="d")
    ap.add_argument("--width", type=int, default=512)
    ap.add_argument("--out", required=True)
    ap.add_argument("--json", required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    m = cm.load_model(a.type, None, "cpu")
    meta = {"type": cm.TYPES[cm.short_type(a.type)], "width": a.width, "photos": {}}
    for pid in a.ids.split(","):
        x = cm.load_image(os.path.join(a.images, f"{pid}.jpg"))
        h = round(x.shape[2] * a.width / x.shape[3] / 32) * 32
        x = F.interpolate(x, size=(h, a.width), mode="bilinear", antialias=True, align_corners=False)
        with torch.no_grad():
            acts, out = forward_all(m, x * 2 - 1)
            _, out_noskip = forward_all(m, x * 2 - 1, skips=False)
        save(x, os.path.join(a.out, f"{pid}_input.jpg"))
        save((out + 1) / 2, os.path.join(a.out, f"{pid}_output.jpg"))
        save((out_noskip + 1) / 2, os.path.join(a.out, f"{pid}_noskip.jpg"))
        save(cm.daltonize(x, a.type), os.path.join(a.out, f"{pid}_target.jpg"))
        info = {}
        for name, act in acts.items():
            img, chans = grid(act)
            img.save(os.path.join(a.out, f"{pid}_{name}.png"), optimize=True)
            info[name] = {"shape": list(act.shape[1:]), "channels": chans}
        meta["photos"][pid] = {"input": [a.width, h], "layers": info}
        print(pid, {k: v["shape"] for k, v in info.items()})
    # first-layer filters with BatchNorm folded: y = relu(sum(w * x) + b), x in [-1, 1]
    conv, bn = m.enc1[0], m.enc1[1]
    s = bn.weight / torch.sqrt(bn.running_var + bn.eps)
    w = (conv.weight * s[:, None, None, None]).detach()
    b = ((conv.bias - bn.running_mean) * s + bn.bias).detach()
    meta["enc1"] = {"weights": np.round(w.numpy(), 5).tolist(), "bias": np.round(b.numpy(), 5).tolist()}
    meta["params"] = {n: sum(p.numel() for p in getattr(m, n).parameters()) for n in LAYERS + ["dec1"]}
    with open(a.json, "w") as f:
        json.dump(meta, f)


if __name__ == "__main__":
    main()
