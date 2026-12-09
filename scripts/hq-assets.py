"""One-off: rebuild campaign images from their lossless PNG originals,
upscale 2x with OpenCV's EDSR super-resolution model, save as high-quality WebP."""
import glob, os, sys, urllib.request
import cv2
from PIL import Image

ORIGINAL = "https://next-story-freitag-showcase.gayeonjo86.chatgpt.site/assets/"
MODEL = "EDSR_x2.pb"
MAX_SIDE = 2880

sr = cv2.dnn_superres.DnnSuperResImpl_create()
sr.readModel(MODEL)
sr.setModel("edsr", 2)

names = sys.argv[1:] or sorted(os.path.basename(p)[:-5] for p in glob.glob("assets/img*.webp"))
for name in names:
    png = f"/tmp/{name}.png"
    try:
        urllib.request.urlretrieve(ORIGINAL + name + ".png", png)
    except Exception as e:
        print("skip", name, e, flush=True)
        continue
    im = Image.open(png)
    alpha = im.getchannel("A") if im.mode in ("RGBA", "LA") else None
    rgb = cv2.cvtColor(cv2.imread(png, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
    up = sr.upsample(rgb)
    out = Image.fromarray(up)
    if alpha is not None:
        out.putalpha(alpha.resize(out.size, Image.LANCZOS))
    if max(out.size) > MAX_SIDE:
        s = MAX_SIDE / max(out.size)
        out = out.resize((round(out.width * s), round(out.height * s)), Image.LANCZOS)
    out.save(f"assets/{name}.webp", quality=90, method=6)
    print("ok", name, im.size, "->", out.size, os.path.getsize(f"assets/{name}.webp") // 1024, "KB", flush=True)
