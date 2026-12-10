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
