#!/usr/bin/env python3
"""Build docs/data.js for the portfolio site from the notebooks, CSVs and toolkit results.

Run from the repository root:  python3 docs/_build_site.py   (standard library only)
Images come from the toolkit: hires_eval.py, hires_glasses_eval.py, visualize_network.py.
"""
import csv
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "Autoencoder Latest Approach")
OUT = os.path.join(ROOT, "docs")
TYPES = ["protanopia", "deuteranopia", "tritanopia"]


def notebook_text(name):
    nb = json.load(open(os.path.join(SRC, name)))
    out = []
    for c in nb["cells"]:
        for o in c.get("outputs", []):
            t = o.get("text") or o.get("data", {}).get("text/plain")
            if t:
                out.append("".join(t))
    return "\n".join(out)


# ---- 1. training curves + test results from the main notebook ----
log = notebook_text("Autoencoder_Modified_Trained_Model_PSNR_LPIPS_New.ipynb")
training = {}
for i, t in enumerate(TYPES):
    start = log.find(f"Preprocessing {t}")
    end = log.find(f"Preprocessing {TYPES[i + 1]}") if i + 1 < len(TYPES) else len(log)
    seg = log[start:end]
    rows = re.findall(r"\[Epoch (\d+)/50\] Train Loss: ([\d.]+), Val Loss: ([\d.]+), "
                      r"Train PSNR: ([\d.]+), Val PSNR: ([\d.]+), Train LPIPS: ([\d.]+), "
                      r"Val LPIPS: ([\d.]+)", seg)
    stop = re.search(r"Early stopping \w+ at epoch (\d+)", seg)
    samples = re.search(r"temp_train_\w+\.lmdb has (\d+) samples\s+temp_val_\w+\.lmdb has (\d+)", seg)
    keys = ["epoch", "train_loss", "val_loss", "train_psnr", "val_psnr", "train_lpips", "val_lpips"]
    training[t] = {
        "epochs": [dict(zip(keys, [int(r[0])] + [float(x) for x in r[1:]])) for r in rows],
        "early_stop": int(stop.group(1)) if stop else None,
        "n_train": int(samples.group(1)), "n_val": int(samples.group(2)),
    }

for t in TYPES:  # epoch of the saved (best) checkpoint, from best_results/<type>_e<N>_b0.png
    eps = sorted(int(m.group(1)) for f in os.listdir(os.path.join(SRC, "best_results"))
                 if (m := re.match(t + r"_e(\d+)_b0\.png$", f)))
    training[t]["saved"] = eps[-1] if eps else None

test = {}
for t in TYPES:
    m = re.search(t.upper() + r" Test Results:\s+- Avg MS-SSIM Loss: ([\d.]+)\s+- Avg SSIM: ([\d.]+)\s+"
                  r"- Avg PSNR: ([\d.]+) dB\s+- Avg LPIPS: ([\d.]+)\s+- Inference Speed: ([\d.]+) ms/batch \(([\d.]+) FPS\)", log)
    test[t] = dict(zip(["msssim_loss", "ssim", "psnr", "lpips", "ms_batch", "fps"], map(float, m.groups())))
test_batches = int(re.search(r"Testing protanopia: 100%\|[^|]*\| (\d+)/", log).group(1))

# ---- 2. autoencoder vs glasses (four evaluation runs) ----
RUNS = {
    "enchroma-natural": ("comparison_results_latest_enchroma", "evaluate_daltonization_vs_glassLast_EnchromaCX1.ipynb"),
    "vino-natural": ("comparison_results_latest_vino", "evaluate_daltonization_vs_glassLast_Vino.ipynb"),
    "enchroma-ishihara": ("comparison_results_latest_enchroma_Ishi", "evaluate_daltonization_vs_glassLast_EnchromaCX1_Ishi.ipynb"),
    "vino-ishihara": ("comparison_results_latest_vino_ishi", "evaluate_daltonization_vs_glassLast_Vino_Ishi.ipynb"),
}
comparisons = {}
for key, (folder, nbname) in RUNS.items():
    d = {}
    with open(os.path.join(SRC, folder, "detailed_results.csv")) as f:
        for r in csv.DictReader(f):
            method = "ae" if r["Method"] == "Autoencoder" else "glass"
            d.setdefault(r["CVD_Type"], {}).setdefault(r["Metric"], {})[method] = [
                round(float(r["Mean"]), 4), round(float(r["Std"]), 4)]
    n = re.findall(r"Processing original images: 100%\|[^|]*\| (\d+)/", notebook_text(nbname))
    comparisons[key] = {"by_type": d, "n_images": int(n[-1]) if n else None}

# ---- 3. glasses spectral transmittance ----
def spectrum(name):
    pts = []
    with open(os.path.join(SRC, name)) as f:
        for row in csv.reader(f):
            if len(row) >= 2:
                pts.append([round(float(row[0]), 2), round(float(row[1]), 4)])
    return pts

spectra = {"enchroma": spectrum("EnchromaCX1Dataset.csv"), "vino": spectrum("VinoDataset.csv")}

# ---- 5. high-resolution test, photo credits, continual-training demo (toolkit/ outputs) ----
HR = os.path.join(SRC, "hires_test")
hires = json.load(open(os.path.join(HR, "results", "results.json")))
sources = json.load(open(os.path.join(HR, "sources.json")))["hires"]
history = [json.loads(l) for l in open(os.path.join(HR, "results", "continual_demo_history.jsonl")) if l.strip()]
cont_eval = json.load(open(os.path.join(HR, "results", "continual_on_hires.json")))
gl = json.load(open(os.path.join(HR, "results", "glasses_hires.json")))    # toolkit/hires_glasses_eval.py
# shade-mixing photos (Wikimedia Commons): same two scripts, run on hires_test/shades -> results_shades
SH = os.path.join(HR, "results_shades")
sh_hires = json.load(open(os.path.join(SH, "results.json")))
sh_gl = json.load(open(os.path.join(SH, "glasses_hires.json")))
for s_ in sources:
    s_.setdefault("group", "everyday"); s_.setdefault("license", "Unsplash License"); s_.setdefault("site", "Unsplash")
sh_sources = json.load(open(os.path.join(HR, "shades_sources.json")))
for s_ in sh_sources:
    s_["site"] = "Wikimedia Commons"
group_of = {s_["id"]: s_["group"] for s_ in sources + sh_sources}

def mean_by(rows, key_fields, metrics):
    acc = {}
    for r in rows:
        acc.setdefault("/".join(str(r[k]) for k in key_fields), []).append(r)
    return {k: {m: round(float(sum(x[m] for x in v) / len(v)), 4) for m in metrics} for k, v in acc.items()}

GMET = ["DeltaE", "CCI", "SSIM", "Contrast", "Color_Variance", "Distinct_Colors"]
shades = {"psnr": {}, "glasses": {}}
for g in ("redgreen", "blueyellow"):
    shades["psnr"][g] = mean_by([r for r in sh_hires["rows"] if group_of[r["image"]] == g], ["type", "mode"], ["psnr", "ssim", "seconds"])
    shades["glasses"][g] = mean_by([r for r in sh_gl["rows"] if group_of[r["image"]] == g], ["type", "method"], GMET)
net = json.load(open(os.path.join(OUT, "net.json")))                        # toolkit/visualize_network.py
cones = json.load(open(os.path.join(OUT, "cones.json")))                    # Stockman & Sharpe, via colour-science

data = {"hires": {"summary": hires["summary"], "rows": hires["rows"] + sh_hires["rows"], "device": hires["device"], "sources": sources + sh_sources},
        "shades": shades,
        "continual": {"history": history, "unseen_hires": cont_eval},
        "training": training, "test": test, "test_batches": test_batches, "comparisons": comparisons,
        "spectra": spectra, "glasses_hires": {"summary": gl["summary"], "rows": gl["rows"] + sh_gl["rows"], "gains": gl["lens_gains"]}, "net": net, "cones": cones}
with open(os.path.join(OUT, "data.js"), "w") as f:
    f.write("// Generated by _build_site.py from the notebooks and CSVs in 'Autoencoder Latest Approach'.\n")
    f.write("window.DATA = " + json.dumps(data, separators=(",", ":")) + ";\n")
print("ok", {t: (len(training[t]["epochs"]), training[t]["early_stop"]) for t in TYPES},
      test_batches, {k: v["n_images"] for k, v in comparisons.items()})
