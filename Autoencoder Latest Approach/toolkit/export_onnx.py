"""Export the trained autoencoders to ONNX (for the browser demo or any ONNX runtime).

The exported graph takes and returns sRGB images in [0, 1], shape (1, 3, H, W),
with H and W free (multiples of 32). The [-1, 1] scaling the network was trained
with is built into the graph, so callers never have to remember it.

    python toolkit/export_onnx.py --out ../docs/models            # best_model_*.pth
    python toolkit/export_onnx.py --weights continual/models/d/current.pth --types d --out ...
"""
import argparse
import os

import numpy as np
import torch

import cvd_model as cm


class Wrapped(torch.nn.Module):
    def __init__(self, net):
        super().__init__()
        self.net = net

    def forward(self, x):
        return (self.net(x * 2 - 1).clamp(-1, 1) + 1) / 2


def export(cb, out_dir, weights=None, opset=17):
    model = Wrapped(cm.load_model(cb, weights, "cpu")).eval()
    path = os.path.join(out_dir, f"ae_{cm.TYPES[cb]}.onnx")
    os.makedirs(out_dir, exist_ok=True)
    torch.onnx.export(model, torch.rand(1, 3, 256, 256), path, input_names=["image"], output_names=["daltonized"],
                      dynamic_axes={"image": {2: "height", 3: "width"}, "daltonized": {2: "height", 3: "width"}},
                      opset_version=opset, dynamo=False)
    # parity check at a size the network never saw
    import onnxruntime as ort
    x = torch.rand(1, 3, 384, 640)
    ref = model(x).detach().numpy()
    got = ort.InferenceSession(path, providers=["CPUExecutionProvider"]).run(None, {"image": x.numpy()})[0]
    err = float(np.abs(ref - got).max())
    print(f"{path}: {os.path.getsize(path)/1e6:.1f} MB, max |torch - onnx| = {err:.2e}")
    assert err < 1e-3, "ONNX output does not match PyTorch"
    # the website loads the model from a .js data file (base64), since its host does not serve .onnx
    import base64
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    with open(path[:-5] + ".js", "w") as f:
        f.write(f"/* ONNX model, base64: daltonization autoencoder ({cm.TYPES[cb]}) */\nwindow.AE_MODEL=\"{b64}\";\n")
    return path


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--types", default="pdt")
    ap.add_argument("--weights", help="checkpoint to export instead of best_model_<type>.pth (one type only)")
    args = ap.parse_args()
    for t in args.types:
        export(t, args.out, args.weights)
