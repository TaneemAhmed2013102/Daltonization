"""Daltonize any image, or a whole folder of images, with the trained autoencoder.

    python toolkit/daltonize_any.py photo.jpg --type d
    python toolkit/daltonize_any.py ~/Pictures/holiday --type all --out daltonized/ --simulate
    python toolkit/daltonize_any.py scan.png --type p --mode full --weights continual/models/p/current.pth

Any size works. The default mode, ``full``, runs the fully convolutional network at the
image's own resolution (highest PSNR in hires_test/results). ``colorfit`` runs the network at
256 px and transfers its colour mapping to every pixel: about 5x faster and the sharpest.
"""
import argparse
import glob
import os

import cvd_model as cm

EXTS = (".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp")


def collect(inputs):
    files = []
    for p in inputs:
        if os.path.isdir(p):
            for f in sorted(glob.glob(os.path.join(p, "**", "*"), recursive=True)):
                if f.lower().endswith(EXTS):
                    files.append(f)
        elif os.path.isfile(p):
            files.append(p)
        else:
            print(f"skipping {p}: not found")
    return files


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inputs", nargs="+", help="image files and/or folders")
    ap.add_argument("--type", default="d", help="p, d, t (or full names) or 'all'")
    ap.add_argument("--mode", default="full", choices=cm.MODES)
    ap.add_argument("--out", default="daltonized", help="output folder")
    ap.add_argument("--weights", help="checkpoint to use instead of best_model_<type>.pth (single type)")
    ap.add_argument("--max-side", type=int, default=4096, help="downscale larger images in full mode to fit memory")
    ap.add_argument("--simulate", action="store_true", help="also save how a viewer with the deficiency sees the result")
    ap.add_argument("--device", default="auto")
    args = ap.parse_args()

    dev = cm.pick_device(args.device)
    types = "pdt" if args.type == "all" else cm.short_type(args.type)
    models = {t: cm.load_model(t, args.weights, dev) for t in types}
    files = collect(args.inputs)
    print(f"{len(files)} image(s), device {dev}, mode {args.mode}")
    for f in files:
        x = cm.load_image(f, dev)
        h, w = x.shape[-2:]
        if args.mode == "full" and max(h, w) > args.max_side:
            s = args.max_side / max(h, w)
            x = cm.F.interpolate(x, scale_factor=s, mode="bilinear", antialias=True, align_corners=False)
        stem = os.path.splitext(os.path.basename(f))[0]
        for t, model in models.items():
            out, sec = cm.timed(lambda: cm.infer(model, x, args.mode), dev)
            dst = os.path.join(args.out, f"{stem}_{cm.TYPES[t]}.png")
            cm.save_image(out, dst)
            if args.simulate:
                cm.save_image(cm.simulate(out, t), os.path.join(args.out, f"{stem}_{cm.TYPES[t]}_as_seen.png"))
                cm.save_image(cm.simulate(x, t), os.path.join(args.out, f"{stem}_{cm.TYPES[t]}_original_as_seen.png"))
            print(f"  {dst}  ({w}x{h}, {sec*1000:.0f} ms)")


if __name__ == "__main__":
    main()
