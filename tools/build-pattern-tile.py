"""Builds assets/pattern/tile.svg: the repeating backdrop tile (two bowls, two dragon logos and
sparkles). The page uses it as a mask, so only its shapes matter, not their color.

Run: python3 tools/build-pattern-tile.py <SAMABILAassets/brand/characters> assets/pattern
"""
import base64, io, re, sys
from pathlib import Path
from PIL import Image, ImageFilter

chars, out = Path(sys.argv[1]), Path(sys.argv[2])
icon = lambda name: re.search(r'<svg[^>]*>(.*)</svg>', (out / name).read_text(), re.S).group(1)
bowl, covered = icon("bowl-noodles.svg"), icon("bowl-covered.svg")
sparkle = re.search(r' d="([^"]*)"', (out / "sparkle.svg").read_text()).group(1)

def dragon(png, width=900):
    """Black-line logo -> white lines on transparent, as an embedded PNG."""
    im = Image.open(chars / png).convert("RGBA")
    r, g, b, a = im.split()
    dark = Image.eval(Image.merge("RGB", (r, g, b)).convert("L"), lambda v: 255 - v)
    alpha = Image.composite(dark, Image.new("L", im.size, 0), a)
    alpha = alpha.crop(alpha.getbbox())
    alpha = alpha.resize((width, round(alpha.height * width / alpha.width)), Image.LANCZOS)
    # thicken the lines so they match the bowls' stroke weight in the pattern
    alpha = alpha.filter(ImageFilter.MaxFilter(5))
    w = Image.new("LA", alpha.size, 255); w.putalpha(alpha)
    buf = io.BytesIO(); w.save(buf, "PNG", optimize=True)
    return alpha.size, base64.b64encode(buf.getvalue()).decode()

def place(body, x, y, s, r):
    return f'<g transform="translate({x} {y}) rotate({r}) scale({s}) translate(-100 -100)">{body}</g>'
def spark(x, y, s, r=0):
    return place(f'<path d="{sparkle}" fill="#000" stroke="none"/>', x, y, s, r)
def logo(png, x, y, w, r):
    (pw, ph), data = dragon(png)
    h = w * ph / pw
    return (f'<g transform="translate({x} {y}) rotate({r})"><image href="data:image/png;base64,{data}" '
            f'x="{-w / 2:.1f}" y="{-h / 2:.1f}" width="{w}" height="{h:.1f}"/></g>')

# Tile is 1000 x 1000; everything stays inside it so it repeats without seams.
tile = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
<g fill="none" stroke="#000" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
{place(bowl, 270, 280, 2.1, -16)}
{place(covered, 740, 730, 2.1, 12)}
</g>
{logo("SAMABILA - Smile Character.png", 770, 240, 370, 12)}
{logo("SAMABILA - Ramen Character.png", 235, 760, 330, -12)}
{spark(520, 510, .34)}{spark(935, 520, .22)}{spark(60, 470, .26, 10)}{spark(520, 70, .2)}{spark(560, 940, .26, -8)}
</svg>
'''
(out / "tile.svg").write_text(tile)
print(f"tile.svg: {len(tile) // 1024} KB")
