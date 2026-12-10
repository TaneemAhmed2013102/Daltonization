"""Simulated colour-correcting glasses (EnChroma CX1, VINO), as in glassEffectFinal*.ipynb.

The lens transmittance T(lambda) is integrated under D65 with the CIE 1931 2-degree
observer to XYZ, normalised to Y = 1, and those three ratios scale the image's
Hunt-Pointer-Estevez LMS signals. The result is converted back to sRGB, each channel
divided by its maximum, and clipped. This reproduces the notebooks' arithmetic exactly
(including applying the sRGB matrix to gamma-encoded values), so the glasses look here
as they did in the paper's evaluation.

    python toolkit/glasses.py photo.jpg --lens enchroma --out out.jpg
"""
import argparse
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = {"enchroma": os.path.join(HERE, "..", "EnchromaCX1Dataset.csv"),
        "vino": os.path.join(HERE, "..", "VinoDataset.csv")}
M_XYZ_TO_LMS = np.array([[0.4002, 0.7076, -0.0808], [-0.2263, 1.1653, 0.0457], [0.0, 0.0, 0.9182]])
M_LMS_TO_XYZ = np.linalg.inv(M_XYZ_TO_LMS)
_ratios = {}


def lens_ratios(lens):
    """[L, M, S] gains of a lens: its D65 XYZ normalised to Y = 1 (as in the notebooks)."""
    if lens not in _ratios:
        import colour
        data = np.loadtxt(DATA[lens], delimiter=",")
        sd = colour.SpectralDistribution(data[:, 1], data[:, 0])
        xyz = colour.sd_to_XYZ(sd, colour.MSDS_CMFS["CIE 1931 2 Degree Standard Observer"],
                               colour.SDS_ILLUMINANTS["D65"], method="Integration")
        _ratios[lens] = xyz / xyz[1]
    return _ratios[lens]


def apply_glasses(img, lens):
    """img: float array (H, W, 3) in [0, 1], sRGB. Returns the image as seen through the lens."""
    from colour.models import RGB_COLOURSPACE_sRGB
    xyz = np.tensordot(img, RGB_COLOURSPACE_sRGB.matrix_RGB_to_XYZ, axes=(-1, -1))
    lms = xyz @ M_XYZ_TO_LMS.T * lens_ratios(lens)
    rgb = np.tensordot(lms @ M_LMS_TO_XYZ.T, RGB_COLOURSPACE_sRGB.matrix_XYZ_to_RGB, axes=(-1, -1))
    mx = rgb.max(axis=(0, 1), keepdims=True)
    return np.clip(rgb / np.where(mx < 1e-10, 1.0, mx), 0, 1)


if __name__ == "__main__":
    from PIL import Image
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--lens", choices=sorted(DATA), default="enchroma")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    x = np.asarray(Image.open(a.image).convert("RGB"), np.float64) / 255
    Image.fromarray((apply_glasses(x, a.lens) * 255).astype(np.uint8)).save(a.out, quality=92)
    print(a.lens, "gains L M S =", np.round(lens_ratios(a.lens), 4), "->", a.out)
