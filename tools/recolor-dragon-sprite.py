# Recolor the eating-dragon GIF frames to the White + Red colorway:
# red cap (dome, brim, knob), red bowl (bands, foot), white S, white face, ink lines.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

RED = np.array([226, 50, 0], float)
INK = np.array([35, 31, 32], float)
WHITE = np.array([255, 255, 255], float)

def recolor(frame):
    f = np.array(frame.convert("RGBA")).astype(float)
    rgb, a = f[..., :3], f[..., 3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    H, W = a.shape
    white = (a > 128) & (r > 200) & (g > 200) & (b > 200)
    reddish = (a > 64) & (r - g > 60)

    lab, n = ndimage.label(white)
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(white, lab, range(1, n + 1))
    comps = [dict(id=i + 1, size=sizes[i], y0=o[0].start, y1=o[0].stop, x0=o[1].start, x1=o[1].stop)
             for i, o in enumerate(objs) if o is not None]

    # The S: the main red blob. The cap dome is the white area around it.
    s_lab, sn = ndimage.label(reddish)
    s_id = 1 + int(np.argmax(ndimage.sum(reddish, s_lab, range(1, sn + 1))))
    s_mask = s_lab == s_id
    ring = ndimage.binary_dilation(s_mask, iterations=12) & ~s_mask
    overlap = np.bincount(lab[ring & white], minlength=n + 1); overlap[0] = 0
    dome = next(c for c in comps if c["id"] == int(np.argmax(overlap)))
    dw = dome["x1"] - dome["x0"]; scx = (dome["x0"] + dome["x1"]) / 2

    targets = {dome["id"]}
    for c in comps:
        w = c["x1"] - c["x0"]; cx = (c["x0"] + c["x1"]) / 2
        # knob above the dome
        if c["y1"] <= dome["y0"] + 6 and abs(cx - scx) < dw * 0.25:
            targets.add(c["id"])
        # brim: wide, thin band just under the dome
        if c["id"] != dome["id"] and w > dw * 0.95 and dome["y1"] - 10 <= c["y0"] <= dome["y1"] + 30 and (c["y1"] - c["y0"]) < 70:
            targets.add(c["id"])
    # bowl: wide bands in the lowest part of the drawing, plus anything under them (the foot)
    bowl = [c for c in comps if (c["x1"] - c["x0"]) > W * 0.3 and (c["y0"] + c["y1"]) / 2 > H * 0.72]
    targets |= {c["id"] for c in bowl}
    if bowl:
        bottom = max(c["y1"] for c in bowl)
        targets |= {c["id"] for c in comps if c["y0"] >= bottom - 8 and c["size"] > 20}

    out = rgb.copy()
    # Fill red regions; edge pixels blend from ink to red by their brightness (no white halo).
    region = np.isin(lab, list(targets))
    zone = ndimage.binary_dilation(region, iterations=3) & (a > 0) & ~reddish
    zone &= ~(white & ~region)  # never touch other white regions
    t = np.clip(lum / 255, 0, 1)[..., None]
    out[zone] = (INK * (1 - t) + RED * t)[zone]
    # S: red becomes white, with its edges blended to ink.
    s_zone = ndimage.binary_dilation(s_mask, iterations=2) & (a > 0) & (r - g > 25)
    t2 = np.clip(r / 226, 0, 1)[..., None]
    out[s_zone] = (INK * (1 - t2) + WHITE * t2)[s_zone]

    res = np.dstack([out, a]).clip(0, 255).astype("uint8")
    return Image.fromarray(res, "RGBA")

if __name__ == "__main__":
    src, out_sheet, tile = sys.argv[1], sys.argv[2], int(sys.argv[3])
    im = Image.open(src); n = im.n_frames
    crop = (291, 302, 789, 800)  # union box of all frames, squared
    sheet = Image.new("RGBA", (tile * 10, tile * 10), (0, 0, 0, 0))
    for i in range(n):
        im.seek(i)
        fr = recolor(im.convert("RGBA").crop(crop)).resize((tile, tile), Image.LANCZOS)
        sheet.paste(fr, ((i % 10) * tile, (i // 10) * tile))
        if i in (0, 30, 60, 90):
            fr.save(f"/tmp/rc_{i}.png")
    q = sheet.quantize(colors=24, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert("RGBA")
    q.save(out_sheet, lossless=True, method=6)
    print("frames", n)
