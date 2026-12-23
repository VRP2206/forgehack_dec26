"""Make synthetic phone photos of filled-in worksheets, for testing the photo reader.

Digits are real handwriting from the held-out high-school writers (one writer per
sheet). The page, lighting, angle, blur and JPEG noise are simulated.

usage: python photos.py LAYOUT.json CACHE_DIR OUT_DIR [--jpg N] [--hard]

--hard means faint pencil, stronger blur and noise, and heavier compression.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

layout = json.loads(Path(sys.argv[1]).read_text())
cache, out = Path(sys.argv[2]), Path(sys.argv[3])
keep_jpg = int(sys.argv[sys.argv.index("--jpg") + 1]) if "--jpg" in sys.argv else 0
hard = "--hard" in sys.argv
out.mkdir(parents=True, exist_ok=True)
x, meta = np.load(cache / "x.npy", mmap_mode="r"), np.load(cache / "y.npy")
students = np.flatnonzero(meta[:, 1] == 4)
by_writer = {}
for i in students:
    by_writer.setdefault(meta[i, 2], {}).setdefault(meta[i, 0], []).append(i)
writers = sorted(w for w, d in by_writer.items() if len(d) == 10)
S = 9  # pixels per millimetre
font = lambda mm: ImageFont.truetype("arial.ttf", int(mm * S))


def page(pupil, writer, rng):
    sheet = layout["sheets"][pupil["sheet"]]
    img = Image.new("L", (layout["page"]["width"] * S, layout["page"]["height"] * S), 255)
    d = ImageDraw.Draw(img)

    def square(cx, cy, s):
        d.rectangle([(cx - s / 2) * S, (cy - s / 2) * S, (cx + s / 2) * S, (cy + s / 2) * S], fill=0)

    for cx, cy in layout["markers"]:
        square(cx, cy, layout["markerSize"])
    c = layout["code"]
    for i, bit in enumerate(sheet["bits"]):
        if bit:
            square(c["x"] + i * c["pitch"], c["y"], c["size"])
    bw, bh = layout["box"]["width"], layout["box"]["height"]
    for p in sheet["problems"]:
        o = p["origin"]
        for value, y in ((p["top"], 10), (p["bottom"], 21)):
            for k, ch in enumerate(reversed(str(value))):
                d.text(((o["x"] + (3 - k) * bw + bw / 2) * S, (o["y"] + y) * S), ch, font=font(9), anchor="ms", fill=0)
        d.text(((o["x"] - 3) * S, (o["y"] + 21) * S), "\u2212", font=font(9), anchor="ms", fill=0)
        d.line([((o["x"] - 6) * S, (o["y"] + 24) * S), ((o["x"] + 4 * bw) * S, (o["y"] + 24) * S)], fill=0, width=S // 2)
        for b in p["boxes"]:
            d.rectangle([b["x"] * S, b["y"] * S, (b["x"] + bw) * S, (b["y"] + bh) * S], outline=154, width=2)
    a = np.asarray(img).astype(np.float32)
    pen = rng.uniform(130, 185) if hard else rng.uniform(25, 95)
    for p, cells in zip(sheet["problems"], pupil["cells"]):
        for b, digit in zip(p["boxes"], cells):
            if digit is None:
                continue
            glyph = np.asarray(x[rng.choice(by_writer[writer][digit])]).astype(np.float32) / 255
            size = int(rng.uniform(9.5, 13) * S)
            glyph = cv2.resize(glyph, (size, size), interpolation=cv2.INTER_CUBIC).clip(0, 1)
            glyph = np.clip((glyph - 0.25) * 2.2, 0, 1)
            cx = (b["x"] + bw / 2 + rng.normal(0, 0.7)) * S
            cy = (b["y"] + bh / 2 + rng.normal(0, 0.7)) * S
            x0, y0 = int(cx - size / 2), int(cy - size / 2)
            region = a[y0:y0 + size, x0:x0 + size]
            region[:] = np.minimum(region, 255 - glyph * (255 - pen))
    return a


def photograph(a, rng):
    H, W = 1600, 1200
    h, w = a.shape
    scale = rng.uniform(0.8, 0.92) * min(H / h, W / w)
    angle = np.deg2rad(rng.uniform(-9, 9))
    corners = np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32)
    centred = (corners - [w / 2, h / 2]) * scale
    rot = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]])
    target = centred @ rot.T + [W / 2, H / 2] + rng.uniform(-45, 45, (4, 2)) * [1, 1]
    target = target.clip(4, [W - 5, H - 5])
    M = cv2.getPerspectiveTransform(corners, target.astype(np.float32))
    desk = np.full((H, W), rng.uniform(70, 170), np.float32) + rng.normal(0, 5, (H, W))
    warped = cv2.warpPerspective(a, M, (W, H), flags=cv2.INTER_AREA, borderValue=-1)
    mask = cv2.warpPerspective(np.ones_like(a), M, (W, H))
    photo = np.where(mask > 0.5, warped * rng.uniform(0.75, 0.95), desk)
    yy, xx = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]
    direction = rng.uniform(0, 2 * np.pi)
    light = 1 - rng.uniform(0.1, 0.45) * (np.cos(direction) * (xx - 0.5) + np.sin(direction) * (yy - 0.5) + 0.5)
    photo = photo * light
    photo = cv2.GaussianBlur(photo, (0, 0), rng.uniform(1.6, 2.6) if hard else rng.uniform(0.4, 1.3)) + rng.normal(0, rng.uniform(6, 11) if hard else rng.uniform(1, 6), (H, W))
    ok, jpg = cv2.imencode(".jpg", photo.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, int(rng.uniform(25, 50) if hard else rng.uniform(55, 92))])
    return jpg


index = []
for k, pupil in enumerate(layout["pupils"]):
    rng = np.random.default_rng(1000 + k)
    writer = writers[(k * 37) % len(writers)]
    jpg = photograph(page(pupil, writer, rng), rng)
    if k < keep_jpg:
        (out / f"{k:03d}.jpg").write_bytes(jpg.tobytes())
    gray = cv2.imdecode(jpg, cv2.IMREAD_GRAYSCALE)
    (out / f"{k:03d}.gray").write_bytes(gray.tobytes())
    index.append({"file": f"{k:03d}.gray", "width": gray.shape[1], "height": gray.shape[0], "writer": int(writer), **pupil})
(out / "index.json").write_text(json.dumps(index))
print(f"{len(index)} photos")
