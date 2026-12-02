# Split a circle icon into three depth layers packed in one texture:
# R = red disc (whole icon), G = white shapes (continuing under ink where they meet), B = ink lines.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
a = np.array(Image.open(src).convert('RGBA')).astype(float)
rgb, al = a[..., :3], a[..., 3] / 255
mx, mn = rgb.max(axis=2), rgb.min(axis=2)
ink_s = np.clip((110 - mx) / 50, 0, 1) * al
white_s = np.clip((mn - 150) / 60, 0, 1) * al
under = (ink_s > 0.5) & ndimage.binary_dilation(white_s > 0.5, iterations=8)
white_full = np.maximum(white_s, ndimage.gaussian_filter(under.astype(float), 1.0))
img = np.dstack([al, white_full, ink_s, np.ones_like(al)]) * 255
Image.fromarray(img.clip(0, 255).astype(np.uint8), 'RGBA').resize((768, 768), Image.LANCZOS).save(out)
prev = [Image.fromarray((m * 255).clip(0, 255).astype(np.uint8)).resize((256, 256)) for m in (al, white_full, ink_s)]
c = Image.new('L', (256 * 3 + 20, 256), 40)
for k, p in enumerate(prev): c.paste(p, (k * 266, 0))
c.save('/tmp/layers.png')
