"""Turn the turntable photos into web-size frames for the hero photo spin.

Runs inside Blender's Python (it has numpy; no other installs needed):
  blender -b -P tools/make_spin.py -- "<photo folder>" "<output folder>" [height=1200]

Takes every JPG or PNG in the folder, sorted by name (= shooting order), and
writes spin-01.webp, spin-02.webp, ... at 3:4, plus contact-sheet.png to check them.

- JPGs are turned upright using the phone's rotation flag and scaled to fit.
- PNGs with a transparent background (cut-outs) are kept transparent and
  lined up: each lamp is scaled to the same height, centred, and stood on the
  same baseline, so the spin doesn't jump around between hand-held shots.
"""
import os
import struct
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if len(argv) < 2:
    sys.exit("usage: blender -b -P make_spin.py -- <photo folder> <output folder> [height]")
SRC, DST = argv[0], argv[1]
HEIGHT = int(argv[2]) if len(argv) > 2 else 1200
WIDTH = HEIGHT * 3 // 4
LAMP_HEIGHT = 0.84   # cut-outs: lamp height as a share of the frame
BASELINE = 0.95      # cut-outs: where the lamp's base sits, from the top
os.makedirs(DST, exist_ok=True)


def exif_orientation(path):
    """Read the EXIF orientation tag (1 = upright, 3 = 180°, 6 = 90° CW, 8 = 90° CCW)."""
    with open(path, "rb") as f:
        data = f.read(128 * 1024)
    if data[:2] != b"\xff\xd8":
        return 1
    i = 2
    while i < len(data) - 4:
        if data[i] != 0xFF:
            return 1
        marker, size = data[i + 1], struct.unpack(">H", data[i + 2:i + 4])[0]
        if marker == 0xE1 and data[i + 4:i + 10] == b"Exif\0\0":
            t = i + 10
            endian = "<" if data[t:t + 2] == b"II" else ">"
            ifd = t + struct.unpack(endian + "I", data[t + 4:t + 8])[0]
            for n in range(struct.unpack(endian + "H", data[ifd:ifd + 2])[0]):
                e = ifd + 2 + n * 12
                if struct.unpack(endian + "H", data[e:e + 2])[0] == 0x0112:
                    return struct.unpack(endian + "H", data[e + 8:e + 10])[0]
            return 1
        i += 2 + size
    return 1


def load_upright(path):
    """Load as a top-down RGBA float array, applying the rotation flag."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    a = px.reshape(h, w, 4)[::-1]
    o = exif_orientation(path)
    if o == 3:
        a = a[::-1, ::-1]
    elif o == 6:
        a = np.rot90(a, k=-1)
    elif o == 8:
        a = np.rot90(a, k=1)
    return np.ascontiguousarray(a)


def resize(a, width, height):
    h, w = a.shape[:2]
    img = bpy.data.images.new("rs", w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(a[::-1]).ravel())
    img.scale(width, height)
    out = np.empty(width * height * 4, dtype=np.float32)
    img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    return out.reshape(height, width, 4)[::-1]


def save(a, path, fmt, alpha, quality=82):
    h, w = a.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=alpha)
    img.alpha_mode = "STRAIGHT"
    img.pixels.foreach_set(np.ascontiguousarray(a[::-1]).ravel())
    s = bpy.context.scene.render.image_settings
    s.file_format = fmt
    s.color_mode = "RGBA" if alpha else "RGB"
    if fmt == "WEBP":
        s.quality = quality
    img.save_render(path)
    bpy.data.images.remove(img)


def frame_from_cutout(a):
    """Crop to the lamp, scale it to a fixed height and stand it on the baseline."""
    alpha = a[..., 3]
    ys, xs = np.nonzero(alpha > 0.1)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop = a[y0:y1, x0:x1]
    scale = (HEIGHT * LAMP_HEIGHT) / crop.shape[0]
    cw, ch = max(1, round(crop.shape[1] * scale)), round(crop.shape[0] * scale)
    lamp = resize(crop, cw, ch)
    out = np.zeros((HEIGHT, WIDTH, 4), dtype=np.float32)
    top = round(HEIGHT * BASELINE) - ch
    left = (WIDTH - cw) // 2
    # paste, clipping if a wide angle is wider than the frame
    sx0, dx0 = max(0, -left), max(0, left)
    w = min(cw - sx0, WIDTH - dx0)
    out[top:top + ch, dx0:dx0 + w] = lamp[:, sx0:sx0 + w]
    return out


def frame_from_photo(a):
    """Scale and centre-crop a normal photo to 3:4."""
    h, w = a.shape[:2]
    scale = max(WIDTH / w, HEIGHT / h)
    big = resize(a, round(w * scale), round(h * scale))
    y = (big.shape[0] - HEIGHT) // 2
    x = (big.shape[1] - WIDTH) // 2
    return big[y:y + HEIGHT, x:x + WIDTH]


files = sorted(f for f in os.listdir(SRC) if f.lower().endswith((".jpg", ".jpeg", ".png")))
thumbs = []
any_alpha = False
for n, f in enumerate(files, 1):
    a = load_upright(os.path.join(SRC, f))
    cutout = bool((a[..., 3] < 0.99).mean() > 0.05)
    any_alpha |= cutout
    frame = frame_from_cutout(a) if cutout else frame_from_photo(a)
    if not cutout:
        frame[..., 3] = 1
    save(frame, os.path.join(DST, f"spin-{n:02d}.webp"), "WEBP", alpha=cutout)
    thumbs.append(resize(frame, 150, 200))
    print(f"[{n}/{len(files)}] {f} -> spin-{n:02d}.webp ({'cut-out' if cutout else 'photo'})", flush=True)

# contact sheet on a dark green like the hero, 10 per row
cols = 10
rows = (len(thumbs) + cols - 1) // cols
sheet = np.zeros((rows * 200, cols * 150, 4), dtype=np.float32)
sheet[..., :3] = (0.008, 0.02, 0.01)
sheet[..., 3] = 1
for i, t in enumerate(thumbs):
    r, c = divmod(i, cols)
    cell = sheet[r * 200:(r + 1) * 200, c * 150:(c + 1) * 150]
    k = t[..., 3:4]
    cell[..., :3] = t[..., :3] * k + cell[..., :3] * (1 - k)
save(sheet, os.path.join(DST, "contact-sheet.png"), "PNG", alpha=False)
print("done", len(files), "frames")
