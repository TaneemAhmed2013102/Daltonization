# Daltonization toolkit

Scripts to use the trained autoencoders (`../best_model_<type>.pth`) on any image, keep them learning from new images every day, and publish them to the browser.

Run every command from `Autoencoder Latest Approach/`. Requirements: Python 3.9+, `torch`, `pillow`, `numpy`, `pytorch_msssim`; `scikit-image` for `hires_eval.py`; `onnx` for `export_onnx.py`. A CUDA GPU or Apple-silicon GPU (MPS) is used automatically; `--device cpu` forces CPU.

| Script | What it does |
|---|---|
| `cvd_model.py` | Shared code: the autoencoder, model loading, a PyTorch port of `daltonize/daltonize.py`, and the four inference modes |
| `daltonize_any.py` | Daltonize any image or folder, at any size |
| `continual_train.py` | Daily fine-tuning with replay, a fixed holdout set, a promotion gate and versioning |
| `hires_eval.py` | Scores every inference mode against the formula at full resolution |
| `export_onnx.py` | Exports a model to ONNX (any input size, `[0,1]` RGB in and out) for browsers and other runtimes |

## Daltonize any image

```bash
python toolkit/daltonize_any.py photo.jpg                      # deuteranopia, saved to ./daltonized
python toolkit/daltonize_any.py photos/ --type all --simulate  # all three types, plus "as seen" previews
python toolkit/daltonize_any.py big.tif --type p --mode colorfit
```

Inference modes (`--mode`):

| Mode | How it works | When to use it |
|---|---|---|
| `full` (default) | The network is fully convolutional, so it runs on the whole image at native size (padded to a multiple of 32) | Best fidelity to the formula; about 0.2 s for a 2400-px photo on an M-series GPU |
| `colorfit` | Runs the network at 256 px, fits the colour mapping it applied (a 4×3 affine map in linear RGB) and applies that to every full-size pixel | Fastest, keeps every edge of the original; good for very large images or a CPU |
| `residual` | Runs at 256 px and adds the upscaled change to the full-size original | Middle ground |
| `lowres` | Squashes to 256 px and back, as the training notebook does | Only for comparison: it blurs |

Images larger than `--max-side` (default 4096) are downscaled in `full` mode to fit in memory.

## Keep the model learning, day by day

```bash
python toolkit/continual_train.py --root continual
```

Layout under `--root`:

```
continual/
  inbox/      put new images here (any size, jpg/png/webp/tif/bmp)
  holdout/    filled on the first run; a fixed set that is never trained on
  replay/     earlier images, mixed into every later round so the model does not forget
  models/p|d|t/current.pth   the latest promoted model per type
  models/p|d|t/v0001.pth ... every candidate, promoted or not
  history.jsonl              one line per type per run
```

Each run fine-tunes each type for `--steps` steps (default 400) on batches that mix new and replayed images (`--replay-ratio 0.5`). Targets come from the daltonize formula on the fly, from whole images or random crops. BatchNorm layers are frozen, because small daily batches corrupt their statistics. The candidate replaces `current.pth` only if its holdout 1 − MS-SSIM is no worse (`--tolerance`, default 0) and its full-resolution holdout PSNR drops by no more than 0.05 dB. The original `best_model_*.pth` files are never modified.

Add `--export-onnx ../docs/models` to re-export promoted models for the website. To use the latest model elsewhere, pass `--weights continual/models/d/current.pth` to `daltonize_any.py` or `export_onnx.py`.

A `.lock` file stops two runs overlapping; delete it if a run crashed.

Use a holdout of at least 20–50 images: the gate is only as trustworthy as the holdout. The first run takes 15% of the inbox (at most 48 images) when the inbox has at least 5 images.

### Schedule it

**macOS or Linux, cron** (`crontab -e`), every day at 03:00:

```cron
0 3 * * * cd "/path/to/Daltonization/Autoencoder Latest Approach" && /path/to/python toolkit/continual_train.py --root continual --export-onnx ../docs/models >> continual/log.txt 2>&1
```

**macOS, launchd** (runs a missed job when the Mac wakes). Save as `~/Library/LaunchAgents/com.daltonization.continual.plist`, then run `launchctl load ~/Library/LaunchAgents/com.daltonization.continual.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.daltonization.continual</string>
  <key>WorkingDirectory</key><string>/path/to/Daltonization/Autoencoder Latest Approach</string>
  <key>ProgramArguments</key><array>
    <string>/path/to/python</string><string>toolkit/continual_train.py</string>
    <string>--root</string><string>continual</string>
    <string>--export-onnx</string><string>../docs/models</string>
  </array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>3</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>/tmp/daltonization-continual.log</string>
  <key>StandardErrorPath</key><string>/tmp/daltonization-continual.log</string>
</dict></plist>
```

**Windows, Task Scheduler** (one command in a terminal):

```bat
schtasks /Create /SC DAILY /ST 03:00 /TN "Daltonization continual training" ^
  /TR "cmd /c cd /d \"C:\path\to\Daltonization\Autoencoder Latest Approach\" && python toolkit\continual_train.py --root continual --export-onnx ..\docs\models >> continual\log.txt 2>&1"
```

## Test at high resolution

```bash
python toolkit/hires_eval.py --images hires_test/originals --out hires_test/results --web ../docs/img/hires
```

Writes `results.json` (PSNR, SSIM and time per image, type and mode) and, with `--web`, 1400-px copies for the website.

## Export for the browser

```bash
python toolkit/export_onnx.py --out ../docs/models                     # all three types
python toolkit/export_onnx.py --out ../docs/models --types d --weights continual/models/d/current.pth
```

The export checks that ONNX and PyTorch outputs agree, and also writes `ae_<type>.js`, the same model as base64, which is what the website loads. The model takes and returns `[1, 3, H, W]` RGB in `[0, 1]`, with H and W multiples of 32; the `[-1, 1]` scaling used in training is built in.

Then rebuild the site data with `python3 ../docs/_build_site.py`.
