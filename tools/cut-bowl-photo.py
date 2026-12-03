"""Cuts a bowl photo (bowl on flat gray) to a transparent webp and reports where its rim is.

Run: python3 tools/cut-bowl-photo.py <photo.png> <out.webp> [width]
Prints JSON: the image size and "rimY", the row (0..1 of the image height) where the bowl is
widest, which is the rim's front-to-back middle. The page lines bowls up on that row.
"""
import json, sys
import cv2
import numpy as np
from scipy import ndimage as ndi

src, dst = sys.argv[1], sys.argv[2]
out_w = int(sys.argv[3]) if len(sys.argv) > 3 else 1400

img = cv2.imread(src)
H, W = img.shape[:2]
f32 = img.astype(np.float32)
# backdrop: the frame's border, smoothed (it can carry a gentle gradient)
small = cv2.resize(f32, None, fx=1 / 8, fy=1 / 8, interpolation=cv2.INTER_AREA)
lum = small.mean(2); chroma = small.max(2) - small.min(2)
cand = ((chroma > 12) | (np.abs(lum - np.median(lum)) > 22)).astype(np.uint8)
cand = cv2.dilate(cand, np.ones((9, 9), np.uint8))
bg = cv2.inpaint(small.astype(np.uint8), cand, 8, cv2.INPAINT_TELEA).astype(np.float32)
bg = cv2.resize(cv2.GaussianBlur(bg, (0, 0), 4), (W, H))

L, BL = f32.mean(2), bg.mean(2)
C = f32.max(2) - f32.min(2)
dl = L - BL
sure_fg = (C > 30) | (dl < -0.6 * BL) | (dl > 40)
sure_fg = ndi.binary_fill_holes(cv2.morphologyEx(sure_fg.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)))
lab, n = ndi.label(sure_fg)
sizes = ndi.sum(sure_fg, lab, range(1, n + 1))
bowl = lab == (np.argmax(sizes) + 1)

# GrabCut refines the edge: inside the eroded rough mask is foreground, far outside is background
gc = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
gc[cv2.dilate(bowl.astype(np.uint8), np.ones((41, 41), np.uint8)) == 0] = cv2.GC_BGD
gc[bowl] = cv2.GC_PR_FGD
gc[cv2.erode(bowl.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0] = cv2.GC_FGD
s = 0.5
gcs = cv2.resize(gc, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST)
ims = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
cv2.grabCut(ims, gcs, None, bgd, fgd, 4, cv2.GC_INIT_WITH_MASK)
m = cv2.resize(((gcs == cv2.GC_FGD) | (gcs == cv2.GC_PR_FGD)).astype(np.uint8), (W, H), interpolation=cv2.INTER_LINEAR) > 0
m = ndi.binary_fill_holes(m)
lab, n = ndi.label(m)
m = lab == (np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1)

# Below the rim, rebuild the bowl's outline instead of trusting the cutout there: the key light
# is upper left, so the cast shadow falls right and under the bowl, and the lit left wall is about
# as bright as that shadow. So:
#  - the foot's center and bottom come from its near-black glaze (under 40), far darker than the
#    shadow beneath it (55 to 95);
#  - the left wall comes from where the image drops below 60% of the backdrop's brightness
#    (the backdrop on the left is shadow-free);
#  - the right wall mirrors the left around the foot's center.
ys, xs = np.nonzero(m)
top, bottom0 = ys.min(), ys.max()
blk = (L < 40)
foot_rows = [y for y in range(bottom0, top, -1) if blk[y, xs.min():xs.max()].sum() > 40]
foot_bottom = foot_rows[0] + 5                       # + the thin unglazed ring
fy = foot_bottom - 30
fc = np.nonzero(blk[fy, xs.min():xs.max()])[0] + xs.min()
cx = (fc.min() + fc.max()) / 2
edge = L < 0.6 * BL
lefts = np.full(H, np.nan)
for y in range(top, foot_bottom + 1):
    c = np.nonzero(edge[y, max(0, xs.min() - 60):int(cx)])[0]
    if len(c):
        lefts[y] = c.min() + max(0, xs.min() - 60)
rim_row = int(np.nanargmin(lefts[top:foot_bottom])) + top   # widest point of the bowl = the rim
rows_ = np.arange(rim_row, foot_bottom + 1)
half = cx - lefts[rows_]
half = ndi.median_filter(np.nan_to_num(half, nan=0), size=9, mode="nearest")
half = np.minimum.accumulate(half)                   # the wall only narrows toward the foot
for y, h in zip(rows_, half):
    m[y] = False
    if h > 0:
        m[y, int(np.ceil(cx - h)):int(np.floor(cx + h)) + 1] = True
m[foot_bottom + 1:] = False
# Above the rim's widest row there's no cast shadow on either side: add the mirrored rim shape to
# the cutout (filling any nibbles) and keep whatever pokes out past it (nori, herbs).
for y in range(top, rim_row):
    if not np.isnan(lefts[y]):
        h = cx - lefts[y]
        if h > 0:
            m[y, int(np.ceil(cx - h)):int(np.floor(cx + h)) + 1] = True

a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2)
a = np.clip((a - 0.2) / 0.6, 0, 1)
col = np.clip((f32 - (1 - a[..., None]) * bg) / np.maximum(a, 0.3)[..., None], 0, 255)
ys, xs = np.nonzero(m)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgba = np.dstack([col, a * 255]).astype(np.uint8)[y0:y1, x0:x1]
widths = m[y0:y1, x0:x1].sum(1)
rim = int(np.argmax(widths))
oh = round((y1 - y0) * out_w / (x1 - x0))
cv2.imwrite(dst, cv2.resize(rgba, (out_w, oh), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])
print(json.dumps({"size": [out_w, oh], "rimY": round(rim / (y1 - y0), 4)}))
