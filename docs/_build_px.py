"""Package the photos the page reads pixel-by-pixel as small script files (img/px/*.js).

The artifact viewer runs the page in a sandboxed frame where its own image files count as
cross-origin, so reading their pixels from a canvas is blocked. An image built from a data: URI
is always readable, and the page's own script files load fine, so each photo is shipped as
    (window.PX = window.PX || {})["img/hires/<name>.jpg"] = "data:image/jpeg;base64,...";
"""
import base64, io, json, os
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "img", "px")
os.makedirs(OUT, exist_ok=True)

def pack(rel, out_name, width=None, q=84):
    path = os.path.join(os.path.dirname(OUT), "..", rel)
    if width:
        im = Image.open(path).convert("RGB")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, "JPEG", quality=q, optimize=True); data = b.getvalue()
    else:
        data = open(path, "rb").read()
    uri = "data:image/jpeg;base64," + base64.b64encode(data).decode()
    with open(os.path.join(OUT, out_name), "w") as f:
        f.write(f"(window.PX=window.PX||{{}})[{json.dumps(rel)}]={json.dumps(uri)};\n")
    return len(uri)

total = n = 0
for f in sorted(os.listdir(os.path.join(os.path.dirname(OUT), "hires"))):
    stem = f[:-4]
    if f.endswith("_orig.jpg"): w = 1024
    elif f.endswith(("_full.jpg", "_enchroma.jpg", "_vino.jpg")): w = 640
    else: continue
    total += pack(f"img/hires/{f}", stem + ".js", w); n += 1
for f in sorted(os.listdir(os.path.join(os.path.dirname(OUT), "net"))):
    if f.endswith("_input.jpg"):
        total += pack(f"img/net/{f}", "net_" + f[:-4] + ".js"); n += 1
print(n, "files,", round(total / 1e6, 1), "MB")
