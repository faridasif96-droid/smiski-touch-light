"""Shrink big photos for the web and make the link-preview image.

Runs inside Blender's Python (numpy is included):
  blender -b -P tools/optimize_images.py -- resize <src> <dst.webp> <max side> [quality]
  blender -b -P tools/optimize_images.py -- share <cut-out.webp> <dst.jpg>

resize: scales the image so its longest side is at most <max side> and saves WebP.
share:  puts a transparent cut-out on the hero's dark green, 1200x630, saved as JPG.
"""
import struct
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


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


def load(path):
    """Load pixels (bottom-up rows, as Blender stores them), turned upright by the
    photo's EXIF rotation tag: browsers honour that tag, Blender ignores it."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    a = px.reshape(h, w, 4)[::-1]          # top-down
    o = exif_orientation(path)
    if o == 3:
        a = a[::-1, ::-1]
    elif o == 6:
        a = np.rot90(a, k=-1)
    elif o == 8:
        a = np.rot90(a, k=1)
    return np.ascontiguousarray(a[::-1])   # back to bottom-up


def scaled(a, w, h):
    img = bpy.data.images.new("s", a.shape[1], a.shape[0], alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(a).ravel())
    img.scale(w, h)
    out = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    return out.reshape(h, w, 4)


def save(a, path, fmt, quality, alpha=False):
    img = bpy.data.images.new("o", a.shape[1], a.shape[0], alpha=alpha)
    img.pixels.foreach_set(np.ascontiguousarray(a).ravel())
    # save_render runs pixels through the scene's view transform; Blender's default
    # (AgX) is a film look that washes photos out. "Standard" writes them unchanged.
    v = bpy.context.scene.view_settings
    v.view_transform = "Standard"
    v.look = "None"
    v.exposure = 0.0
    v.gamma = 1.0
    s = bpy.context.scene.render.image_settings
    s.file_format = fmt
    s.color_mode = "RGBA" if alpha else "RGB"
    s.quality = quality
    img.save_render(path)
    bpy.data.images.remove(img)


if argv and argv[0] == "resize":
    src, dst, side = argv[1], argv[2], int(argv[3])
    quality = int(argv[4]) if len(argv) > 4 else 80
    a = load(src)
    h, w = a.shape[:2]
    k = min(1.0, side / max(w, h))
    out = scaled(a, round(w * k), round(h * k)) if k < 1 else a
    save(out, dst, "WEBP", quality)
    print(f"RESIZED {src} {w}x{h} -> {out.shape[1]}x{out.shape[0]}")

elif argv and argv[0] == "share":
    src, dst = argv[1], argv[2]
    W, H = 1200, 630
    lamp = load(src)
    lh = 560
    lw = round(lamp.shape[1] * lh / lamp.shape[0])
    lamp = scaled(lamp, lw, lh)
    # These are 8-bit images, whose pixels Blender keeps as plain sRGB values,
    # so the hex colour goes in as it is (converting it to linear made it near-black)
    bg = [int("#101b13"[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    canvas = np.zeros((H, W, 4), dtype=np.float32)
    canvas[..., :3] = bg
    canvas[..., 3] = 1
    y0 = (H - lh) // 2
    x0 = (W - lw) // 2
    k = lamp[..., 3:4]
    region = canvas[y0:y0 + lh, x0:x0 + lw]
    region[..., :3] = lamp[..., :3] * k + region[..., :3] * (1 - k)
    save(canvas, dst, "JPEG", 85)
    print(f"SHARE {dst} {W}x{H}")
else:
    sys.exit(__doc__)
