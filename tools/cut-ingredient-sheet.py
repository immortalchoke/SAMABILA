"""Cuts a generated ingredient sheet (items on flat gray) into transparent sprites + a manifest.

Sheet layout (from the prompt): row 1 = whole views, row 2 = break patterns, row 3 = debris.
Pieces close together form one group (one view, or one break pattern). Groups in later rows made
only of small pieces are debris.

Run: python3 tools/cut-ingredient-sheet.py <sheet.png> <name> <out_dir> [group_gap_px]
Writes <out_dir>/<name>-v0.webp ..., <name>-b0-0.webp ..., <name>-d0.webp ..., <out_dir>/<name>.json
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from scipy import ndimage as ndi

LENGTH = int(__import__("os").environ.get("LENGTH", 400))                     # longest side of the biggest whole view, in output pixels


def background(img):
    """Smooth estimate of the gray backdrop (it can carry a gentle gradient)."""
    small = cv2.resize(img, None, fx=1 / 8, fy=1 / 8, interpolation=cv2.INTER_AREA)
    lum = small.mean(2)
    chroma = small.max(2) - small.min(2)
    med = np.median(lum)
    cand = (chroma > 12) | (np.abs(lum - med) > 22)
    cand = cv2.dilate(cand.astype(np.uint8), np.ones((5, 5), np.uint8))
    bg = cv2.inpaint(np.clip(small, 0, 255).astype(np.uint8), cand, 6, cv2.INPAINT_TELEA).astype(np.float32)
    bg = cv2.GaussianBlur(bg, (0, 0), 3)
    return cv2.resize(bg, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_LINEAR)


def mask_of(img, bg):
    lum, blum = img.mean(2), bg.mean(2)
    chroma = img.max(2) - img.min(2)
    dl = lum - blum
    # foreground: colorful, clearly lighter than the backdrop, or much darker than any shadow
    fg = (chroma > 18) | (dl > 20) | (dl < -0.5 * blum)
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    # fill only small enclosed holes (big enclosed gaps are real backdrop showing through)
    holes = ndi.binary_fill_holes(fg) & ~fg.astype(bool)
    lab, n = ndi.label(holes)
    if n:
        sizes = ndi.sum(holes, lab, range(1, n + 1))
        fg = fg.astype(bool) | np.isin(lab, np.nonzero(sizes < 600)[0] + 1)
    return fg.astype(bool)


def alpha_and_color(img, bg, m):
    """Soft 1.5px edge, and colors un-mixed from the gray so edges don't carry a halo."""
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.9)
    a = np.clip((a - 0.15) / 0.7, 0, 1) * m.astype(np.float32) + np.clip((a - 0.5) * 2, 0, 1) * (~m)
    a = np.clip(a, 0, 1)
    safe = np.maximum(a, 0.25)[..., None]
    col = np.clip((img - (1 - a[..., None]) * bg) / safe, 0, 255)
    return a, col


def rows_of(m, gap=30):
    proj = m.any(1)
    rows, y = [], 0
    H = len(proj)
    while y < H:
        if proj[y]:
            y0 = y
            empty = 0
            while y < H and empty < gap:
                empty = 0 if proj[y] else empty + 1
                y += 1
            rows.append((y0, y - empty))
        else:
            y += 1
    return [r for r in rows if r[1] - r[0] > 20]


def main():
    sheet, name, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    gap = int(sys.argv[4]) if len(sys.argv) > 4 else 110
    out.mkdir(parents=True, exist_ok=True)
    img = cv2.cvtColor(cv2.imread(sheet), cv2.COLOR_BGR2RGB).astype(np.float32)
    bg = background(img)
    m = mask_of(img, bg)
    a, col = alpha_and_color(img, bg, m)
    lab, n = ndi.label(m)
    areas = ndi.sum(m, lab, range(1, n + 1))
    keep = {i + 1 for i in range(n) if areas[i] >= 150}

    def crop(sel):
        ys, xs = np.nonzero(sel)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        pad = 4
        y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
        y1, x1 = min(m.shape[0], y1 + pad), min(m.shape[1], x1 + pad)
        selp = cv2.dilate(sel.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)[y0:y1, x0:x1]
        rgba = np.dstack([col[y0:y1, x0:x1], (a[y0:y1, x0:x1] * selp * 255)]).astype(np.uint8)
        return rgba, ((x0 + x1) / 2, (y0 + y1) / 2)

    rows = rows_of(m)
    groups_by_row = []
    for r, (y0, y1) in enumerate(rows):
        band = np.zeros_like(m)
        band[y0:y1] = True
        rm = m & band & np.isin(lab, list(keep))
        g = 50 if r == 0 else gap                 # whole views sit apart; break pieces sit close
        dil = cv2.dilate(rm.astype(np.uint8), np.ones((g, g), np.uint8)) > 0
        glab, gn = ndi.label(dil)
        groups = []
        for g in range(1, gn + 1):
            comps = sorted(set(np.unique(lab[(glab == g) & rm])) - {0})
            if comps:
                groups.append(comps)
        groups.sort(key=lambda c: np.nonzero(np.isin(lab, c))[1].mean())
        groups_by_row.append(groups)

    # whole views: first row, biggest four groups, left to right
    views = sorted(groups_by_row[0], key=lambda c: -sum(areas[i - 1] for i in c))[:4]
    views.sort(key=lambda c: np.nonzero(np.isin(lab, c))[1].mean())
    view_imgs = [crop(np.isin(lab, c))[0] for c in views]
    view_area = np.median([sum(areas[i - 1] for i in c) for c in views])
    f = LENGTH / max(max(v.shape[:2]) for v in view_imgs)

    def save(rgba, fname):
        h, w = rgba.shape[:2]
        sz = (max(2, round(w * f)), max(2, round(h * f)))
        im = cv2.resize(rgba, sz, interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(out / f"{fname}.webp"), cv2.cvtColor(im, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 88])
        return [sz[0], sz[1]]

    man = {"length": LENGTH, "views": [], "breaks": [], "debris": []}
    for i, v in enumerate(view_imgs):
        man["views"].append({"name": f"{name}-v{i}", "size": save(v, f"{name}-v{i}")})

    b = d = 0
    for r, groups in enumerate(groups_by_row[1:], 1):
        for comps in groups:
            big = [c for c in comps if areas[c - 1] > 0.04 * view_area]
            small = [c for c in comps if c not in big]
            # the third row is always debris; in the second, a group of only small bits is too
            if r >= 2 or not big or max(areas[c - 1] for c in big) < 0.08 * view_area:
                small = comps
                big = []
            if big:
                cx = np.mean([crop(lab == c)[1][0] for c in big])
                cy = np.mean([crop(lab == c)[1][1] for c in big])
                pieces = []
                for k, c in enumerate(big):
                    rgba, (px, py) = crop(lab == c)
                    pieces.append({"name": f"{name}-b{b}-{k}", "size": save(rgba, f"{name}-b{b}-{k}"),
                                   "offset": [round((px - cx) * f, 1), round((py - cy) * f, 1)]})
                man["breaks"].append({"pieces": pieces})
                b += 1
            for c in small:
                if areas[c - 1] < 250:
                    continue
                # skip see-through bits (juice drops) that are just tinted backdrop
                sel = lab == c
                if (img[sel].max(1) - img[sel].min(1)).mean() < 14 and abs(img[sel].mean() - bg[sel].mean()) < 30:
                    continue
                rgba, _ = crop(lab == c)
                man["debris"].append({"name": f"{name}-d{d}", "size": save(rgba, f"{name}-d{d}")})
                d += 1
    (out / f"{name}.json").write_text(json.dumps(man, indent=1))
    print(f"{name}: {len(man['views'])} views, {len(man['breaks'])} breaks "
          f"({[len(x['pieces']) for x in man['breaks']]} pieces), {len(man['debris'])} debris")


main()
