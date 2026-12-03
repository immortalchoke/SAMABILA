"""Traces a flat-color brand PNG (black lines, white fills, transparent background) into a crisp,
scalable SVG: one filled path per color layer, white under ink.

Use it for brand art that only exists as PNG (the characters' white versions, the solid white
wordmark). It works at high resolution so the result stays sharp when shown huge.

Run: python3 tools/trace-png-to-svg.py <in.png> <out.svg> [work_width=3600] [view_width=1800]
"""
import sys
import cv2
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
work_w = int(sys.argv[3]) if len(sys.argv) > 3 else 3600
view_w = int(sys.argv[4]) if len(sys.argv) > 4 else 1800

im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
if im.shape[2] == 3:
    im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
ys, xs = np.nonzero(im[..., 3] > 8)
im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]          # trim to the art
s = work_w / im.shape[1]
im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
a = im[..., 3].astype(np.float32) / 255
lum = im[..., :3].astype(np.float32).mean(2)
k = view_w / work_w                                               # work px -> SVG units

def layer_path(mask):
    mask = cv2.morphologyEx(mask.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in contours:
        if cv2.contourArea(c) < 6:
            continue
        c = cv2.approxPolyDP(c, 0.6, True).reshape(-1, 2) * k
        parts.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in c) + "Z")
    return "".join(parts)

art = a > 0.5
ink = art & (lum < 110)
white = art & (lum >= 110)
# the white layer runs under the ink, so close it over the lines to avoid hairline gaps
white_full = cv2.dilate((white | ink).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
white_full &= art | cv2.dilate(art.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
H = round(im.shape[0] * k, 1)
layers = []
if white.any():
    layers.append(f'<path class="fill" fill="#FBFBFB" fill-rule="evenodd" d="{layer_path(white_full)}"/>')
if ink.any():
    layers.append(f'<path class="ink" fill="#231F20" fill-rule="evenodd" d="{layer_path(ink)}"/>')
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w} {H}" width="{view_w}" height="{H}">\n'
       + "\n".join(layers) + "\n</svg>\n")
open(dst, "w").write(svg)
print(f"{dst}: {view_w} x {H}, {len(svg) // 1024} KB")
