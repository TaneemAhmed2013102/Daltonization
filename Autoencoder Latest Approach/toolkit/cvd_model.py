"""Shared code for the daltonization autoencoder toolkit.

* ``Autoencoder``: the exact architecture trained in
  Autoencoder_Modified_Trained_Model_PSNR_LPIPS_New.ipynb, so the saved
  ``best_model_<type>.pth`` weights load unchanged.
* A PyTorch port of ``daltonize/daltonize.py`` (simulation + daltonization),
  used to make training targets on the fly and to score outputs.
* ``infer``: runs a 256-px-trained network on an image of any size.

Images are float tensors shaped (N, 3, H, W) with values in [0, 1] (sRGB).
The network itself works in [-1, 1]; ``run_net`` handles that conversion.
"""
import os
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image

TYPES = {"p": "protanopia", "d": "deuteranopia", "t": "tritanopia"}
TOOLKIT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.dirname(TOOLKIT_DIR)  # where best_model_<type>.pth live
MODES = ("colorfit", "residual", "full", "lowres")


# --------------------------------------------------------------------------- model
class Autoencoder(nn.Module):
    def __init__(self):
        super().__init__()
        def enc(i, o):
            return nn.Sequential(nn.Conv2d(i, o, 3, stride=2, padding=1), nn.BatchNorm2d(o), nn.ReLU(True))

        def dec(i, o):
            return nn.Sequential(nn.ConvTranspose2d(i, o, 4, stride=2, padding=1), nn.BatchNorm2d(o), nn.ReLU(True))
        self.enc1, self.enc2, self.enc3, self.enc4, self.enc5 = enc(3, 32), enc(32, 64), enc(64, 128), enc(128, 256), enc(256, 512)
        self.dec5, self.dec4, self.dec3, self.dec2 = dec(512, 256), dec(512, 128), dec(256, 64), dec(128, 32)
        self.dec1 = nn.Sequential(nn.ConvTranspose2d(64, 3, 4, stride=2, padding=1), nn.Tanh())

    def forward(self, x):
        e1 = self.enc1(x)
        e2 = self.enc2(e1)
        e3 = self.enc3(e2)
        e4 = self.enc4(e3)
        e5 = self.enc5(e4)
        d5 = self.dec5(e5)
        d4 = self.dec4(torch.cat([d5, e4], 1))
        d3 = self.dec3(torch.cat([d4, e3], 1))
        d2 = self.dec2(torch.cat([d3, e2], 1))
        return self.dec1(torch.cat([d2, e1], 1))


def short_type(cb):
    cb = cb.lower()
    for k, v in TYPES.items():
        if cb in (k, v):
            return k
    raise ValueError(f"unknown deficiency {cb!r}; use p, d, t or the full name")


def pick_device(pref="auto"):
    if pref != "auto":
        return torch.device(pref)
    if torch.cuda.is_available():
        return torch.device("cuda")
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def load_model(cb, path=None, device="cpu"):
    cb = short_type(cb)
    path = path or os.path.join(MODEL_DIR, f"best_model_{TYPES[cb]}.pth")
    model = Autoencoder()
    state = torch.load(path, map_location="cpu", weights_only=False)
    if isinstance(state, dict) and "model_state_dict" in state:  # a training checkpoint
        state = state["model_state_dict"]
    model.load_state_dict(state)
    return model.to(device).eval()


# ------------------------------------------------------------- colour (daltonize.py)
RGB2LMS = torch.tensor([[0.3904725, 0.54990437, 0.00890159],
                        [0.07092586, 0.96310739, 0.00135809],
                        [0.02314268, 0.12801221, 0.93605194]])
LMS2RGB = torch.tensor([[2.85831110, -1.62870796, -0.0248186967],
                        [-0.210434776, 1.15841493, 0.000320463334],
                        [-0.0418895045, -0.118154333, 1.06888657]])
CB = {"p": torch.tensor([[0, 0.90822864, 0.008192], [0, 1, 0], [0, 0, 1]]),
      "d": torch.tensor([[1, 0, 0], [1.10104433, 0, -0.00901975], [0, 0, 1]]),
      "t": torch.tensor([[1, 0, 0], [0, 1, 0], [-0.15773032, 1.19465634, 0]])}
ERR2MOD = torch.tensor([[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]])


def srgb_to_linear(x):
    return torch.where(x > 0.04045, ((x + 0.055) / 1.055) ** 2.4, x / 12.92)


def linear_to_srgb(x):
    x = x.clamp(0, 1)
    return torch.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)


def _apply(m, x):
    return torch.einsum("ij,njhw->nihw", m.to(x), x)


def simulate_linear(lin, cb):
    sim = _apply(LMS2RGB @ CB[short_type(cb)] @ RGB2LMS, lin)
    return sim.clamp(0, 1)


def simulate(x, cb):
    """How a dichromat sees sRGB image x (same maths as daltonize.simulate)."""
    return linear_to_srgb(simulate_linear(srgb_to_linear(x), cb))


def daltonize(x, cb):
    """Daltonized sRGB image (same maths as daltonize.daltonize + gamma handling of its CLI)."""
    lin = srgb_to_linear(x)
    err = _apply(ERR2MOD, lin - simulate_linear(lin, cb))
    return linear_to_srgb((lin + err).clamp(0, 1))


# ------------------------------------------------------------------------ inference
@torch.no_grad()
def run_net(model, x):
    """x in [0,1], H and W multiples of 32 -> network output in [0,1]."""
    return (model(x * 2 - 1).clamp(-1, 1) + 1) / 2


def _pad32(x):
    h, w = x.shape[-2:]
    ph, pw = (-h) % 32, (-w) % 32
    mode = "reflect" if (ph < h and pw < w) else "replicate"
    return F.pad(x, (0, pw, 0, ph), mode=mode), h, w


def fit_color_transform(src, dst):
    """Least-squares affine map (4x3) in linear RGB from src pixels to dst pixels."""
    s = srgb_to_linear(src).flatten(2).transpose(1, 2).reshape(-1, 3)
    d = srgb_to_linear(dst).flatten(2).transpose(1, 2).reshape(-1, 3)
    keep = (d > 0.002).all(1) & (d < 0.998).all(1)  # ignore clipped pixels
    if keep.sum() > 64:
        s, d = s[keep], d[keep]
    s, d = s.float().cpu().double(), d.float().cpu().double()
    A = torch.cat([s, torch.ones_like(s[:, :1])], 1)
    sol = torch.linalg.lstsq(A, d).solution
    return sol.float()  # (4, 3)


def apply_color_transform(x, M):
    lin = srgb_to_linear(x)
    n, _, h, w = lin.shape
    flat = lin.flatten(2).transpose(1, 2)  # n, hw, 3
    out = flat @ M[:3].to(x) + M[3].to(x)
    return linear_to_srgb(out.transpose(1, 2).reshape(n, 3, h, w))


@torch.no_grad()
def infer(model, x, mode="colorfit", work=256):
    """Daltonize image x (1,3,H,W in [0,1]) of any size with the autoencoder.

    full      run the fully convolutional network at native resolution
    lowres    squash to work x work (as in training), run, resize back
    residual  lowres, but add only the upsampled change (net(x) - x) to the sharp original
    colorfit  run at work x work, fit the network's colour mapping as an affine map in
              linear RGB, and apply that map to every full-resolution pixel (default)
    """
    if mode == "full":
        xp, h, w = _pad32(x)
        return run_net(model, xp)[..., :h, :w]
    h, w = x.shape[-2:]
    small = F.interpolate(x, size=(work, work), mode="bilinear", align_corners=False, antialias=True)
    out_small = run_net(model, small)
    if mode == "lowres":
        return F.interpolate(out_small, size=(h, w), mode="bicubic", align_corners=False).clamp(0, 1)
    if mode == "residual":
        delta = F.interpolate(out_small - small, size=(h, w), mode="bilinear", align_corners=False)
        return (x + delta).clamp(0, 1)
    if mode == "colorfit":
        return apply_color_transform(x, fit_color_transform(small, out_small)).clamp(0, 1)
    raise ValueError(f"mode must be one of {MODES}")


# ---------------------------------------------------------------------------- io
def load_image(path, device="cpu"):
    img = Image.open(path)
    img = img.convert("RGB")
    arr = torch.from_numpy(np.asarray(img, dtype=np.float32) / 255.0)
    return arr.permute(2, 0, 1).unsqueeze(0).to(device)


def save_image(x, path, quality=92):
    arr = (x[0].clamp(0, 1).permute(1, 2, 0).cpu().numpy() * 255 + 0.5).astype(np.uint8)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    Image.fromarray(arr).save(path, quality=quality)


def sync(device):
    if device.type == "cuda":
        torch.cuda.synchronize()
    elif device.type == "mps":
        torch.mps.synchronize()


def timed(fn, device):
    sync(device)
    t = time.perf_counter()
    out = fn()
    sync(device)
    return out, time.perf_counter() - t
