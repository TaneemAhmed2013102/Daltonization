# Daltonization Autoencoder

**A convolutional autoencoder that recolours images for people with colour vision deficiency, compared with EnChroma and VINO colour-correcting glasses.**

About 1 in 12 men and 1 in 200 women have a colour vision deficiency (CVD). For them, colours that differ only in the signal of a missing cone type look the same: a ripe tomato and its leaves, a red and a green line on a chart. *Daltonization* finds that lost colour information and moves it into colours the viewer can still tell apart.

This project trains a convolutional autoencoder to perform that transformation for protanopia, deuteranopia and tritanopia. It then compares the result with two commercial colour-correcting glasses. The trained network daltonizes a 2400-pixel photo in about 0.2 s on a laptop GPU, runs in the browser through ONNX Runtime Web, and can keep learning from new images every day.

The first model is Daltonization, which simulates the perception of color by different kinds of CVD and hence can create image transformations that specifically cater to one’s eye problems. Secondly, our proposed CNN-based Autoencoder model, trains on various images taken under normal vision color conditions and daltonized color vision deficiency (CVD) conditions. Therefore, the aim is to create an autoencoder that will convert any image into a better-colored one that is visible to individuals suffering from CVDs. The triumph of this task is determined by how well it performs in terms of two criteria.

Quantitative measurements allow for an analysis of the degree to which the latest picture reproduces original images through performance metric like SSIM (Structural Similarity Index Measure), MS-SSIM (Multi Scale SSIM), PSNR (Peak Signal-to-Noise Ratio) and LPIPS (Learned Perceptual Image Patch Similarity).

I further validated our approach through comprehensive comparison with traditional glass-based correction methods, demonstrating significant improvements in color distinguishability (22.9% increase in distinct colors against vino) and reduction in color confusion (29% improvement in CCI against enchroma-cx1) while maintaining real-time processing capabilities. User testing and feedback obtained from people suffering from CVD constitute quality appraisals for verifying the acceptability of changes made to their visual perception


📄 **[Research report (PDF)](Research_Documentation.pdf)**: methods, experiments and results in full.
🌐 **[Interactive site](https://taneemahmed2013102.github.io/Daltonization/)**: try the model, build Ishihara-style plates, take a quick colour vision check, and look inside the network.

> **Research title:** *Autoencoder-Based Enhancement of Daltonized Images for Colour Vision Deficiency (CVD): A Comparative Study with Glass-Based Correction.*

---

## Contents

- [How it works](#how-it-works)
- [Architecture](#architecture)
- [Results](#results)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [The interactive site](#the-interactive-site)
- [Limitations](#limitations)
- [Credits](#credits)
- [Author](#author)

---

## How it works

1. **The formula (teacher).** [`daltonize/daltonize.py`](daltonize/daltonize.py) simulates how a dichromat sees an image (Viénot, Brettel & Mollon, 1999). It subtracts that simulation from the original to find the information the viewer loses. It then adds that error back through a fixed matrix into the colour channels the viewer still has (error shifting, Fidaner, Lin & Ozguven, 2005). This produces the training targets.
2. **The network (student).** A fully convolutional encoder–decoder with skip connections (about 5.05 M weights per deficiency). It learns to map each original image to its daltonized version. Nobody tells it about colour spaces or cone types; it learns them from 29,670 image pairs.
3. **Training.** Each image pair is a photo from a subset of the MIT Places scene dataset (205 categories) and its daltonized target, at 256 px. The loss is 1 − MS-SSIM, optimised with Adam (learning rate 1e-4) in batches of 16, with early stopping. There is one model per deficiency.
4. **Evaluation.**
   - **Fidelity to the formula:** SSIM, MS-SSIM, PSNR and LPIPS.
   - **Accessibility for a simulated colour-blind viewer:** ΔE, Colour Confusion Index (CCI), contrast, colour variance and distinct colours. These are measured for the autoencoder and for simulated EnChroma CX1 and VINO lenses.

---

## Architecture

This section explains how the parts of the repository fit together, from the formula that makes the training data to the model running in a web browser.

### System overview

The project has four layers. Each one uses what the layer before it produces.

```mermaid
flowchart LR
    A["MIT Places photos<br/>(original)"] --> B["daltonize/daltonize.py<br/>simulate + error shift"]
    B --> C["Daltonized targets<br/>(p / d / t)"]
    A --> D["LMDB pairs<br/>256 × 256"]
    C --> D
    D --> E["Training notebook<br/>Autoencoder (U-Net style)"]
    E --> F["best_model_{type}.pth"]
    F --> G["toolkit/cvd_model.py<br/>shared model + PyTorch formula"]
    G --> H["daltonize_any.py<br/>inference CLI"]
    G --> I["continual_train.py<br/>daily fine-tuning"]
    G --> J["hires_eval.py / hires_glasses_eval.py<br/>glasses.py · evaluation"]
    G --> K["export_onnx.py"]
    I --> K
    K --> L["docs/models/ae_{type}.onnx + .js"]
    L --> M["docs/ website<br/>ONNX Runtime Web (WASM)"]
```

| Layer | Where | What it does |
|---|---|---|
| **1. Teacher (formula)** | `daltonize/` | NumPy version of the Viénot–Brettel–Mollon simulation and the Fidaner error-shifting correction. It makes the ground-truth targets. |
| **2. Training** | `Autoencoder Latest Approach/*.ipynb`, `Colab Notebook (Autoencoder Model)/` | Packs image pairs into LMDB, trains one autoencoder per deficiency and saves `best_model_<type>.pth`. |
| **3. Toolkit (runtime)** | `Autoencoder Latest Approach/toolkit/` | Command-line tools around one shared module (`cvd_model.py`) for inference, evaluation, glasses simulation, continual learning and ONNX export. |
| **4. Delivery (web)** | `docs/` | A static site that loads the exported ONNX models and runs them in the browser with ONNX Runtime Web. It has no server. |

### 1. The teacher: daltonization formula

[`daltonize/daltonize.py`](daltonize/daltonize.py) applies three 3 × 3 matrix steps to every pixel:

```
           RGB2LMS            CB[type]              LMS2RGB
 RGB  ───────────────►  LMS ───────────────► LMS' ───────────────►  RGB_sim     (how a dichromat sees it)

 error     = RGB − RGB_sim                                                     (information the viewer loses)
 shifted   = ERR2MOD · error        ERR2MOD = [[0,0,0],[0.7,1,0],[0.7,0,1]]    (move it to channels they still see)
 output    = clip(RGB + shifted, 0, 1)
```

- `CB[type]` is a projection matrix that rebuilds the missing cone response (L for protanopia, M for deuteranopia, S for tritanopia) from the two cones that remain.
- The CLI (`-s` to simulate, `-d` to daltonize, `-t=p|d|t`) decodes sRGB gamma, works in linear RGB and encodes the result again.
- [`daltonize/customdataset.py`](daltonize/customdataset.py) runs the CLI over a whole folder to build the `original/` → `<type>/` target folders used for training.
- The transform matrices are derived in [`doc/Compute Transform Matrices.ipynb`](<doc/Compute Transform Matrices.ipynb>).

The formula is a fixed, per-pixel linear map. The network's job is to learn it from examples, so that the same approach can later be trained against other targets (see *Next steps*).

### 2. Training pipeline

```
original/*.jpg ─┐                                  ┌─► temp_train_<type>.lmdb ─┐
                ├─► resize 256×256 ─► uint8 bytes ─┤                           ├─► DataLoader (batch 16)
<type>/*.jpg ───┘     (ThreadPool, 6 workers)      └─► temp_val_<type>.lmdb ───┘         │
                                                                                         ▼
                        Normalize to [-1, 1]  ─►  Autoencoder  ─►  loss = 1 − MS-SSIM(output, target)
                                                                     Adam lr 1e-4, mixed precision (GradScaler)
                                                                     early stopping (patience 5, Δ 0.001)
                                                                     checkpoint_<type>.pth  →  best_model_<type>.pth
```

- **Storage.** Image pairs are stored in LMDB under the keys `original_<i>` and `<type>_<i>` as raw 256 × 256 × 3 bytes. This avoids decoding JPEGs in every epoch, and each DataLoader worker opens its own read-only LMDB environment.
- **One model per deficiency.** The loop runs once each for protanopia, deuteranopia and tritanopia, so the weights are kept as three separate files.
- **Monitoring.** Each epoch logs train and validation loss, PSNR and LPIPS (AlexNet). Sample triplets (original / target / generated) are saved to `training_samples/`. `docs/_build_site.py` later parses these logs for the site's training curves.
- **Resumable.** If `checkpoint_<type>.pth` exists, training continues from it.

### 3. The network

A fully convolutional encoder–decoder with U-Net-style skip connections. It has no fully connected layers, so it accepts any input whose height and width are multiples of 32 (2⁵, from five stride-2 stages).

```
Input 3×256×256   (values in [-1, 1])
│
├─ enc1  Conv 3×3 s2 → BN → ReLU     32 × 128 × 128 ───────────────────────┐ skip
├─ enc2  Conv 3×3 s2 → BN → ReLU     64 ×  64 ×  64 ─────────────────┐     │
├─ enc3  Conv 3×3 s2 → BN → ReLU    128 ×  32 ×  32 ───────────┐     │     │
├─ enc4  Conv 3×3 s2 → BN → ReLU    256 ×  16 ×  16 ─────┐     │     │     │
├─ enc5  Conv 3×3 s2 → BN → ReLU    512 ×   8 ×   8      │     │     │     │   (bottleneck)
│                                                        │     │     │     │
├─ dec5  ConvT 4×4 s2 → BN → ReLU   256 ×  16 ×  16 ⊕ ◄──┘     │     │     │   → 512 ch
├─ dec4  ConvT 4×4 s2 → BN → ReLU   128 ×  32 ×  32 ⊕ ◄────────┘     │     │   → 256 ch
├─ dec3  ConvT 4×4 s2 → BN → ReLU    64 ×  64 ×  64 ⊕ ◄──────────────┘     │   → 128 ch
├─ dec2  ConvT 4×4 s2 → BN → ReLU    32 × 128 × 128 ⊕ ◄────────────────────┘   →  64 ch
└─ dec1  ConvT 4×4 s2 → Tanh          3 × 256 × 256   (values in [-1, 1])

⊕ = channel concatenation with the matching encoder output
```

- About **5.05 M** parameters per model.
- The **encoder** compresses the image into a coarse 8 × 8 × 512 representation of colour and context. The **decoder** upsamples it again.
- The **skip connections** pass fine spatial detail straight to the decoder, so the network only has to learn the colour change and not how to redraw edges. `toolkit/visualize_network.py` includes an ablation that switches them off to show their effect.
- The final **Tanh** keeps outputs in [-1, 1]. The toolkit and the ONNX wrapper convert to and from [0, 1].

The class is defined identically in the training notebook and in [`toolkit/cvd_model.py`](<Autoencoder Latest Approach/toolkit/cvd_model.py>), so the saved `.pth` weights load without conversion.

### 4. Toolkit: shared core and tools

`cvd_model.py` is the single shared module. Every other script imports it.

| Component in `cvd_model.py` | Purpose |
|---|---|
| `Autoencoder`, `load_model()` | The architecture above. Loads `best_model_<type>.pth` or a continual-training checkpoint. |
| `simulate()`, `daltonize()` | A PyTorch port of the formula (with sRGB ⇄ linear gamma), so targets can be made on the GPU during fine-tuning and evaluation. |
| `infer(model, x, mode)` | Runs the 256-px-trained network on an image of any size (see below). |
| `pick_device()` | Chooses CUDA, then Apple MPS, then CPU. |
| `load_image()`, `save_image()`, `timed()` | I/O and synchronised GPU timing. |

**Inference modes** for images of any resolution:

| Mode | How it works | Trade-off |
|---|---|---|
| `full` | Pads to a multiple of 32 and runs the network at native resolution | Highest PSNR against the formula; uses the most memory |
| `colorfit` | Runs at 256 px, fits a least-squares 4 × 3 affine colour map (linear RGB, clipped pixels ignored) between input and output, and applies it to every full-resolution pixel | About 5× faster and perfectly sharp; one global colour map |
| `residual` | Runs at 256 px and adds the upsampled change (output − input) to the sharp original | Keeps detail; local colour shifts are blurred |
| `lowres` | Squashes to 256 px, runs, and resizes back (the training regime) | Baseline; loses detail |

The tools built on it:

```
                       ┌── daltonize_any.py ........ batch inference (+ "as seen" simulations)
                       ├── hires_eval.py ........... scores each mode against the formula at full resolution
cvd_model.py ──────────┼── hires_glasses_eval.py ... autoencoder vs simulated lenses on hi-res photos
  (model + formula)    ├── visualize_network.py .... feature maps, first-layer filters, skip ablation
                       ├── continual_train.py ...... daily fine-tuning (below)
                       └── export_onnx.py .......... PyTorch → ONNX (+ base64 .js for the website)

glasses.py ............ lens transmittance (EnchromaCX1Dataset.csv / VinoDataset.csv)
                        → CIE 1931 XYZ under D65 → L,M,S gains → applied in Hunt–Pointer–Estevez LMS
```

### 5. Glasses comparison

The glasses are simulated, not measured. `glasses.py` (and the `glassEffectFinal*.ipynb` notebooks it reproduces) integrates each lens's spectral transmittance under illuminant D65 with the CIE 1931 2° observer. It normalises the result to Y = 1 and uses the three ratios as gains on the image's LMS cone signals. The `evaluate_daltonization_vs_glassLast_*.ipynb` notebooks then pass the original, the autoencoder output and the glasses output through the same CVD simulation and compute ΔE, CCI, contrast, colour variance and distinct-colour counts. Results are written to the `comparison_*` and `test_results_glass/` folders.

### 6. Continual learning loop

`continual_train.py` lets the models keep improving without overwriting the originals:

```
continual/
├── inbox/      new images you drop in
├── holdout/    fixed evaluation set, taken from the first inbox and never trained on
├── replay/     earlier images, capped by reservoir sampling (default 5,000)
├── models/<p|d|t>/v0001.pth, v0002.pth, …, current.pth
└── history.jsonl   one record per run and deficiency
```

Each run:
1. Takes a `.lock` file so that two runs never overlap.
2. Loads `current.pth`, or `best_model_<type>.pth` on the first run, and scores it on the holdout set.
3. Fine-tunes for N steps (default 400, lr 2e-5). Each batch mixes new images with replay images to avoid catastrophic forgetting, and patches are either whole images squashed to 256 px or random-scale crops. Targets are made on the fly with the PyTorch formula. **BatchNorm is frozen**, because small daily batches would corrupt its running statistics.
4. Scores the candidate again and **promotes** it to `current.pth` only if the 256-px 1 − MS-SSIM is no worse and the full-resolution PSNR has not dropped by more than 0.05 dB. Every candidate is still saved as a numbered version.
5. Optionally re-exports the promoted model to ONNX for the website, then moves the inbox images into the replay pool.

### 7. Web delivery

`docs/` is a static site with no build step at view time.

```
export_onnx.py
  └─ Wrapped(net): x∈[0,1] → net(2x−1) → clamp → [0,1]     (scaling is built into the graph)
     dynamic H, W · opset 17 · parity check vs PyTorch (max error < 1e-3)
     → docs/models/ae_<type>.onnx  and  ae_<type>.js  (base64, for hosts that do not serve .onnx)

Browser
  index.html ─► js/main.js ─► js/core/{state, util, colour, model, compare-slider}.js
                            └► js/sections/*.js   (hero, how-it-works, try-it, ishihara-lab, network, glasses, …)
  js/core/model.js
     ├─ loads ort/ (ONNX Runtime Web, WASM SIMD; blob-URL fallback in sandboxed viewers)
     ├─ streams models/ae_<type>.js with a progress bar → InferenceSession (cached per type)
     └─ two modes, as in the toolkit:
          "full"     – resize to ≤ 768 px (multiple of 32) and run the network
          "colorfit" – run at 256 px, fit the 4×3 colour map in JS, apply it at up to 4096 px
```

- `docs/_build_site.py` (standard library only) parses notebook outputs, CSVs and toolkit results into `docs/data.js`, which holds every number and table shown on the site.
- `docs/_build_px.py` packs the example images into `docs/img/px/*.js` so the pages work even when opened from the file system.
- `docs/cones.json` (cone fundamentals) and `docs/net.json` (layer data for the network view) feed the interactive sections.

### End-to-end data flow

```
photo ─► [formula] ─► target          (offline, once)
photo + target ─► [training] ─► best_model_<type>.pth
new photos ─► [continual_train] ─► current.pth  (only if no worse on the holdout set)
.pth ─► [export_onnx] ─► .onnx / .js ─► browser ─► daltonized image for the viewer
.pth ─► [daltonize_any] ─► daltonized images on disk
.pth + glasses.py ─► [evaluation notebooks / hires_*] ─► metrics, plots, docs/data.js
```

---

## Results

### Fidelity on the held-out test set (2,967 images per type, 256 px)

| Deficiency | PSNR (dB) | SSIM | LPIPS ↓ | 1 − MS-SSIM ↓ | Epochs to early stop |
|---|---|---|---|---|---|
| Protanopia | 28.39 | 0.913 | 0.048 | 0.011 | 26 |
| Deuteranopia | **29.51** | **0.917** | **0.038** | **0.011** | 32 |
| Tritanopia | 27.98 | 0.904 | 0.039 | 0.016 | 28 |

Throughput is about 300 images per second at 256 px on a 4 GB GTX 1650 Ti. Each training epoch took about 18.5 minutes; the three models took about 26 hours together.

### High-resolution photos (12 photos, 2400 px wide)

The network was trained at 256 px but is fully convolutional, so it runs directly on large photos. On these photos it matches the formula *better* than on its own test set.

| Deficiency | Native resolution PSNR / SSIM | Squashed to 256 px and back | Time per photo |
|---|---|---|---|
| Protanopia | 32.1 dB / 0.921 | 24.2 dB / 0.673 | 0.24 s |
| Deuteranopia | **32.9 dB / 0.922** | 24.4 dB / 0.669 | 0.20 s |
| Tritanopia | 30.0 dB / 0.842 | 22.9 dB / 0.605 | 0.20 s |

Timings were measured on an Apple M5 laptop GPU.

### Versus colour-correcting glasses

On the paper's evaluation (100 test images at 256 px), the autoencoder improved:
- **distinct colours by 22.9 %** over VINO glasses,
- **the Colour Confusion Index by 29 %** over EnChroma CX1,

while still running in real time. On the 12 high-resolution photos the picture is more mixed. Methods that change the image little score well on ΔE and SSIM, while methods that change it more score well on contrast and variance. See the report and the site for the full tables.

### Daily training

[`continual_train.py`](<Autoencoder Latest Approach/toolkit/continual_train.py>) fine-tunes the models on new images with a replay buffer and a fixed holdout set. A new version is promoted only if it is no worse on the holdout set. After two short rounds on 48 new photos, all three models improved on 12 unseen high-resolution photos:

| Deficiency | Before | After two rounds |
|---|---|---|
| Protanopia | 32.1 dB | 33.9 dB |
| Deuteranopia | 32.9 dB | 34.1 dB |
| Tritanopia | 30.0 dB | 33.1 dB |

---

## Repository layout

```
├── Research_Documentation.pdf            the research report
├── daltonize/                            the daltonize formula (simulation + correction); makes the training targets
├── Colab Notebook (Autoencoder Model)/   the original Colab training notebook and loss curves
├── Autoencoder Latest Approach/
│   ├── Autoencoder_Modified_Trained_Model_PSNR_LPIPS_New.ipynb   data pipeline, model, training, test metrics
│   ├── evaluate_daltonization_vs_glassLast_*.ipynb               autoencoder vs EnChroma CX1 / VINO (photos and Ishihara plates)
│   ├── glassEffectFinal*.ipynb                                   lens simulation from transmittance curves
│   ├── best_model_<type>.pth                                     trained weights (p, d, t)
│   ├── toolkit/                                                  command-line tools (below)
│   └── test_results*/, comparison_*/                             saved outputs and metrics
├── doc/                                  transform-matrix derivation, project report
└── docs/                                 the interactive website
```

### Toolkit

All tools are in `Autoencoder Latest Approach/toolkit/`. Run them from `Autoencoder Latest Approach/`. Full options are in the [toolkit README](<Autoencoder Latest Approach/toolkit/README.md>).

| Script | What it does |
|---|---|
| `daltonize_any.py` | Daltonize any image or folder, at any size |
| `continual_train.py` | Daily fine-tuning with replay, holdout gate and versioning |
| `hires_eval.py` | Scores every inference mode against the formula at full resolution |
| `glasses.py` | Simulated EnChroma CX1 and VINO lenses, as in the paper |
| `hires_glasses_eval.py` | Autoencoder vs glasses on high-resolution photos |
| `visualize_network.py` | Feature maps, first-layer filters and the skip-connection ablation |
| `export_onnx.py` | Exports models to ONNX for browsers and other runtimes |
| `cvd_model.py` | Shared code: the model, loading, a PyTorch port of the formula |

---

## Getting started

```bash
git clone https://github.com/TaneemAhmed2013102/Daltonization.git
cd Daltonization
pip install torch pillow numpy pytorch_msssim scikit-image onnx
```

The toolkit uses a CUDA GPU or Apple-silicon GPU automatically; add `--device cpu` to force the CPU.

**Daltonize your own images with the trained model:**

```bash
cd "Autoencoder Latest Approach"
python toolkit/daltonize_any.py photo.jpg                       # deuteranopia, saved to ./daltonized
python toolkit/daltonize_any.py photos/ --type all --simulate   # all three types, plus "as seen" previews
```

**Use the formula on its own:**

```bash
cd daltonize
python daltonize.py -d -t=p input.jpg output.jpg                # -t: p (protan), d (deutan), t (tritan)
```

**Keep the model learning from new images** (drop images into `continual/inbox/`, then schedule this once a day):

```bash
python toolkit/continual_train.py --root continual --export-onnx ../docs/models
```

The original `best_model_*.pth` files are never overwritten; each promoted improvement becomes a new version under `continual/models/`.

---

## The interactive site

The [`docs/`](docs/) folder is a static website with no build step and no server. Everything, including the neural network, runs in the browser. Open `docs/index.html`, serve it with `python3 -m http.server -d docs`, or publish it with GitHub Pages from the `/docs` folder.

It includes:
- **Before/after comparisons** on 24 high-resolution photos, viewed with normal vision or simulated CVD.
- **The maths**: the simulation and correction as live, interactive equations.
- **An Ishihara lab**: build your own plate and see it six ways (original, formula, autoencoder; normal and simulated).
- **A quick colour vision check** modelled on the standard Ishihara sequence. It is a screening game, not a diagnosis.
- **Try it**: run the trained autoencoder on your own image, entirely in the browser.
- **Inside the network**: real activations, the learned first-layer filters, and a tiny model learning live.
- **Versus glasses, training curves, daily training and notes** on what the numbers do and do not show.

It uses a colour-blind-safe palette (Okabe–Ito), light and dark themes, and respects reduced-motion settings.

---

## Limitations

- **The network inherits its teacher.** Fidelity scores measure how closely the network reproduces the daltonize formula, not whether colour-blind viewers see better. Where the formula is weak, as for tritanopia, the network is weak too.
- **Simulations, not people.** Every "as seen" view uses a model of complete dichromacy, and the glasses are modelled from transmittance curves rather than measured on wearers. Most colour-blind people have the milder anomalous trichromacy.
- **Small sets where noted.** The high-resolution tests use 12 photos and the daily-training demo a 3-photo holdout, so treat those figures as indicative.
- **Trained small, run large.** The models were trained at 256 px. Retraining on high-resolution data is planned.

**Next steps:** train on high-resolution images; train against what viewers can distinguish rather than against the formula; validate with colour-blind participants on real tasks.

---

## Credits

- Daltonization code adapted from [joergdietrich/daltonize](https://github.com/joergdietrich/daltonize) by Jörg Dietrich, MIT License ([`doc/COPYING`](doc/COPYING)). Modified by Taneem Ahmed (2025) for integration and experimental analysis.
- Training images: a subset of the [MIT Places](http://places.csail.mit.edu/) scene dataset.
- High-resolution test photos: [Unsplash](https://unsplash.com/).
- In-browser inference: [ONNX Runtime Web](https://onnxruntime.ai/) (MIT).
- Cone fundamentals: Stockman & Sharpe (2000).

---

## Author

**Taneem Ahmed**, MSc in Data Science, Technische Universität Dortmund; BSc in Computer Science and Engineering, North South University.

[LinkedIn](https://www.linkedin.com/in/taneem-ahmed-248149215/) · [ahmedtaneem.de@gmail.com](mailto:ahmedtaneem.de@gmail.com) · [taneem.ahmed@tu-dortmund.de](mailto:taneem.ahmed@tu-dortmund.de)

If you use this work, please cite the research report:

```bibtex
@misc{ahmed2025daltonization,
  author = {Ahmed, Taneem},
  title  = {Autoencoder-Based Enhancement of Daltonized Images for Colour Vision Deficiency (CVD):
            A Comparative Study with Glass-Based Correction},
  year   = {2025},
  url    = {https://github.com/TaneemAhmed2013102/Daltonization}
}
```

© 2025–2026 Taneem Ahmed.
