"""Continual ("day by day") training for the daltonization autoencoders.

Drop new images of any size into <root>/inbox/ whenever you like, and run this script
once a day (see toolkit/README.md for cron, launchd and Windows Task Scheduler). Each run:

1. moves a few images to <root>/holdout/ the first time, a fixed set that is never trained on;
2. for each deficiency, fine-tunes the current model on the new images mixed with a
   replay sample of earlier images (so it does not forget), with daltonize.py targets
   made on the fly;
3. scores the candidate on the holdout set and promotes it to current.pth only if it is
   no worse than the model it would replace;
4. moves the new images into the replay pool (capped by reservoir sampling) and appends
   one line per deficiency to <root>/history.jsonl.

Your original best_model_<type>.pth files are never modified: they are only the starting point.

    python toolkit/continual_train.py --root continual
    python toolkit/continual_train.py --root continual --steps 600 --export-onnx ../docs/models
"""
import argparse
import datetime as dt
import glob
import json
import os
import random
import shutil
import time

import torch
import torch.nn.functional as F
from pytorch_msssim import MS_SSIM

import cvd_model as cm

EXTS = (".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff")


def images_in(folder):
    return sorted(f for f in glob.glob(os.path.join(folder, "*")) if f.lower().endswith(EXTS))


def load_small(path, long_side=1024):
    x = cm.load_image(path)
    h, w = x.shape[-2:]
    if max(h, w) > long_side:
        x = F.interpolate(x, scale_factor=long_side / max(h, w), mode="bilinear", antialias=True, align_corners=False)
    return x


def sample_patch(x, size=256):
    """Half the time the whole image squashed to size x size (the original training regime),
    half the time a random crop at a random scale (teaches higher-resolution statistics)."""
    h, w = x.shape[-2:]
    if random.random() < 0.5 or min(h, w) < size:
        p = F.interpolate(x, size=(size, size), mode="bilinear", antialias=True, align_corners=False)
    else:
        s = random.randint(size, min(h, w))
        i, j = random.randint(0, h - s), random.randint(0, w - s)
        p = F.interpolate(x[..., i:i + s, j:j + s], size=(size, size), mode="bilinear", antialias=True, align_corners=False)
    return p.flip(-1) if random.random() < 0.5 else p


@torch.no_grad()
def evaluate(model, holdout, cb, dev, msssim):
    model.eval()
    loss = psnr = 0.0
    for x in holdout:
        x = x.to(dev)
        small = F.interpolate(x, size=(256, 256), mode="bilinear", antialias=True, align_corners=False)
        out = cm.run_net(model, small)
        loss += float(1 - msssim(out * 2 - 1, cm.daltonize(small, cb) * 2 - 1))
        full = cm.infer(model, x, "full")
        mse = float(((full - cm.daltonize(x, cb)) ** 2).mean())
        psnr += 10 * torch.log10(torch.tensor(1.0 / max(mse, 1e-10))).item()
    return {"loss256": round(loss / len(holdout), 5), "psnr_full": round(psnr / len(holdout), 3)}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default="continual")
    ap.add_argument("--types", default="pdt")
    ap.add_argument("--steps", type=int, default=400)
    ap.add_argument("--batch", type=int, default=8)
    ap.add_argument("--lr", type=float, default=2e-5)
    ap.add_argument("--replay-ratio", type=float, default=0.5, help="share of each batch drawn from older images")
    ap.add_argument("--replay-cap", type=int, default=5000)
    ap.add_argument("--holdout-frac", type=float, default=0.15)
    ap.add_argument("--holdout-max", type=int, default=48)
    ap.add_argument("--tolerance", type=float, default=0.0, help="allowed relative holdout-loss increase when promoting")
    ap.add_argument("--export-onnx", help="export promoted models to this folder")
    ap.add_argument("--device", default="auto")
    ap.add_argument("--seed", type=int, default=None)
    args = ap.parse_args()

    if args.seed is not None:
        random.seed(args.seed)
        torch.manual_seed(args.seed)
    root = os.path.abspath(args.root)
    dirs = {k: os.path.join(root, k) for k in ("inbox", "replay", "holdout", "models")}
    for d in dirs.values():
        os.makedirs(d, exist_ok=True)
    lock = os.path.join(root, ".lock")
    if os.path.exists(lock) and time.time() - os.path.getmtime(lock) < 6 * 3600:
        print("another run is in progress (remove .lock if it crashed)")
        return
    open(lock, "w").close()
    history = os.path.join(root, "history.jsonl")
    try:
        new = images_in(dirs["inbox"])
        stamp = dt.datetime.now().isoformat(timespec="seconds")
        if not new:
            print("inbox is empty, nothing to learn today")
            return
        if not images_in(dirs["holdout"]):
            random.shuffle(new)
            k = min(args.holdout_max, max(1, int(len(new) * args.holdout_frac))) if len(new) >= 5 else 0
            for f in new[:k]:
                shutil.move(f, dirs["holdout"])
            new = new[k:]
            print(f"set aside {k} image(s) as the fixed holdout set")
        hold_files = images_in(dirs["holdout"])
        if not hold_files or not new:
            print("need both holdout and new images; add more to the inbox")
            return
        dev = cm.pick_device(args.device)
        msssim = MS_SSIM(data_range=2.0).to(dev)
        new_x = [load_small(f) for f in new]
        replay_files = images_in(dirs["replay"])
        replay_x = [load_small(f) for f in random.sample(replay_files, min(len(replay_files), 400))]
        hold_x = [load_small(f) for f in hold_files]

        for cb in args.types:
            name = cm.TYPES[cb]
            mdir = os.path.join(dirs["models"], cb)
            os.makedirs(mdir, exist_ok=True)
            current = os.path.join(mdir, "current.pth")
            base = current if os.path.exists(current) else None
            model = cm.load_model(cb, base, dev)
            before = evaluate(model, hold_x, cb, dev, msssim)

            opt = torch.optim.Adam([q for q in model.parameters() if q.requires_grad], lr=args.lr)
            t0 = time.time()
            n_replay = int(round(args.batch * args.replay_ratio)) if replay_x else 0
            running = 0.0
            for m in model.modules():  # freeze BatchNorm: small daily batches would corrupt its statistics
                if isinstance(m, torch.nn.BatchNorm2d):
                    for q in m.parameters():
                        q.requires_grad_(False)
            for step in range(args.steps):
                model.train()
                for m in model.modules():
                    if isinstance(m, torch.nn.BatchNorm2d):
                        m.eval()
                picks = random.choices(new_x, k=args.batch - n_replay) + (random.choices(replay_x, k=n_replay) if n_replay else [])
                x = torch.cat([sample_patch(p) for p in picks]).to(dev)
                y = cm.daltonize(x, cb)
                out = model(x * 2 - 1)
                loss = 1 - msssim(out, y * 2 - 1)
                opt.zero_grad(set_to_none=True)
                loss.backward()
                opt.step()
                running = 0.95 * running + 0.05 * loss.item() if step else loss.item()
            after = evaluate(model, hold_x, cb, dev, msssim)
            promote = (after["loss256"] <= before["loss256"] * (1 + args.tolerance)
                       and after["psnr_full"] >= before["psnr_full"] - 0.05)
            version = len(glob.glob(os.path.join(mdir, "v*.pth"))) + 1
            vpath = os.path.join(mdir, f"v{version:04d}.pth")
            torch.save(model.state_dict(), vpath)
            if promote:
                shutil.copyfile(vpath, current)
                if args.export_onnx:
                    import export_onnx
                    export_onnx.export(cb, args.export_onnx, current)
            rec = {"time": stamp, "type": name, "version": version, "started_from": "current.pth" if base else "best_model",
                   "new_images": len(new), "replay_pool": len(replay_files), "holdout": len(hold_files),
                   "steps": args.steps, "batch": args.batch, "lr": args.lr, "train_loss_end": round(running, 5),
                   "before": before, "after": after, "promoted": promote, "seconds": round(time.time() - t0, 1),
                   "device": str(dev)}
            with open(history, "a") as f:
                f.write(json.dumps(rec) + "\n")
            print(f"{name}: holdout 1-MS-SSIM {before['loss256']:.4f} -> {after['loss256']:.4f}, "
                  f"full-res PSNR {before['psnr_full']:.2f} -> {after['psnr_full']:.2f} dB, "
                  f"{'promoted' if promote else 'kept previous model'} (v{version:04d})")

        # new images join the replay pool; keep it at most replay_cap (reservoir sampling)
        pool = replay_files[:]
        for f in new:
            dst = os.path.join(dirs["replay"], os.path.basename(f))
            if len(pool) < args.replay_cap:
                shutil.move(f, dst)
                pool.append(dst)
            else:
                j = random.randrange(len(pool) + 1)
                if j < args.replay_cap:
                    os.remove(pool[j])
                    shutil.move(f, dst)
                    pool[j] = dst
                else:
                    os.remove(f)
    finally:
        os.remove(lock)


if __name__ == "__main__":
    main()
