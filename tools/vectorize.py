"""Make a filled SVG from SAMABILA's line-art PDFs (outlines only, see-through inside).

The brand kit's vector files are dark outlines with nothing inside them. This finds each enclosed
area between the outlines, colors it by sampling the brand's colored PNG of the same art (or with a
fixed color), traces it to a path, and puts those fill paths underneath the original outline paths.
The fills are grown slightly so they tuck under the outlines (no gaps); the outlines stay exactly as
drawn.

usage: vectorize.py PDF PAGE OUT.svg [--ref COLORED.png] [--fill #fff] [--solid #fff]
       [--keep-small-holes AREA] [--no-ink]
  --ref   colored PNG to sample each area's color from (areas that are transparent there stay empty)
  --fill  one color for every enclosed area (when there's no reference)
  --solid draw everything (outlines and fills) in this one color: a solid silhouette
  --keep-small-holes  with --solid: leave enclosed areas smaller than AREA (in page units squared)
                      empty, so small dots stay holes
"""
import argparse, re, subprocess, sys, tempfile, os
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import measure

Image.MAX_IMAGE_PIXELS = None
SCALE = 4  # render at 4x the page size


def render(pdf, page):
    d = tempfile.mkdtemp()
    subprocess.run(["pdftocairo", "-png", "-transp", "-r", str(72 * SCALE), "-f", str(page), "-l", str(page), "-singlefile", pdf, f"{d}/p"], check=True)
    subprocess.run(["pdftocairo", "-svg", "-f", str(page), "-l", str(page), pdf, f"{d}/p.svg"], check=True)
    return np.array(Image.open(f"{d}/p.png").convert("RGBA")), open(f"{d}/p.svg").read()


def hexcolor(rgb):
    return "#%02x%02x%02x" % tuple(int(v) for v in rgb)


def region_paths(mask, tol=1.2):
    """Trace a boolean mask (render pixels) into SVG path data in page units, holes included (evenodd)."""
    pad = np.pad(mask, 1)
    out = []
    for c in measure.find_contours(pad.astype(float), 0.5):
        c = measure.approximate_polygon(c, tolerance=tol)
        if len(c) < 3:
            continue
        pts = [((x - 1) / SCALE, (y - 1) / SCALE) for y, x in c]
        out.append("M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in pts) + "Z")
    return "".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf"); ap.add_argument("page", type=int); ap.add_argument("out")
    ap.add_argument("--ref"); ap.add_argument("--fill"); ap.add_argument("--solid")
    ap.add_argument("--keep-small-holes", type=float, default=0)
    ap.add_argument("--no-ink", action="store_true")
    a = ap.parse_args()

    img, svg = render(a.pdf, a.page)
    ink = img[..., 3] > 127
    ys, xs = np.where(ink)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)   # ink bounds, render pixels

    labels, n = ndimage.label(~ink)
    edge = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
    areas = ndimage.sum(np.ones_like(labels), labels, index=range(n + 1))

    ref = None
    if a.ref:
        r = Image.open(a.ref).convert("RGBA")
        ra = np.array(r)
        rys, rxs = np.where(ra[..., 3] > 127)
        rbox = (rxs.min(), rys.min(), rxs.max() + 1, rys.max() + 1)
        sx = (rbox[2] - rbox[0]) / (box[2] - box[0]); sy = (rbox[3] - rbox[1]) / (box[3] - box[1])
        ref = (ra, rbox, sx, sy)

    fills = {}   # color -> mask
    grow = ndimage.generate_binary_structure(2, 1)
    for i in range(1, n + 1):
        if i in edge:
            continue
        m = labels == i
        if a.solid:
            if a.keep_small_holes and areas[i] / SCALE ** 2 < a.keep_small_holes:
                continue
            color = a.solid
        elif ref:
            ra, rbox, sx, sy = ref
            py, px = np.where(ndimage.binary_erosion(m, iterations=3) if areas[i] > 400 else m)
            k = np.linspace(0, len(px) - 1, min(len(px), 400)).astype(int)
            qx = np.clip(((px[k] - box[0]) * sx + rbox[0]).astype(int), 0, ra.shape[1] - 1)
            qy = np.clip(((py[k] - box[1]) * sy + rbox[1]).astype(int), 0, ra.shape[0] - 1)
            s = ra[qy, qx]
            if np.median(s[:, 3]) < 128:
                continue                      # see-through in the reference: leave it empty
            rgb = np.median(s[:, :3], axis=0)
            # snap to the nearest brand color, so anti-aliasing doesn't produce near-miss shades
            pal = {"#ffffff": (255, 255, 255), "#e23200": (226, 50, 0), "#231f20": (35, 31, 32), "#f7a823": (247, 168, 35)}
            color = min(pal, key=lambda c: sum((pal[c][j] - rgb[j]) ** 2 for j in range(3)))
        else:
            color = a.fill or "#ffffff"
        fills[color] = fills.get(color, np.zeros_like(ink)) | (m if a.no_ink else ndimage.binary_dilation(m, grow, iterations=3))

    if a.solid:
        fills[a.solid] = fills.get(a.solid, np.zeros_like(ink)) | ink

    if a.no_ink:   # frame the art by its fills alone
        u = np.any(np.stack(list(fills.values())), axis=0); ys, xs = np.where(u)
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    pad = 0 if a.no_ink else 4 * SCALE
    vb = [(box[0] - pad) / SCALE, (box[1] - pad) / SCALE, (box[2] - box[0] + 2 * pad) / SCALE, (box[3] - box[1] + 2 * pad) / SCALE]
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]:.1f} {vb[1]:.1f} {vb[2]:.1f} {vb[3]:.1f}">']
    for color, m in fills.items():
        parts.append(f'<path fill="{color}" fill-rule="evenodd" d="{region_paths(m)}"/>')
    if not a.solid and not a.no_ink:
        ink_paths = re.findall(r'd="([^"]+)"', svg)
        d = " ".join(re.sub(r"(\d+\.\d{2})\d+", r"\1", p) for p in ink_paths)   # 2 decimals is plenty
        parts.append(f'<path fill="#231f20" d="{d}"/>')
    parts.append("</svg>")
    open(a.out, "w").write("\n".join(parts) + "\n")
    print(a.out, os.path.getsize(a.out), "bytes;", ", ".join(f"{c}" for c in fills))


if __name__ == "__main__":
    main()
