# SAMABILA website

Concept for the new SAMABILA website, built for GitHub Pages. Source assets live in the private `SAMABILAassets` repo.

## Prototypes

- `prototypes/home/`: homepage in progress. Nav, value props, and a shop section where product cards rise in on scroll, tipped back in 3D and leaning outward, then settle flat. Products and prices are from samabila.com; card art is a placeholder (flavor color plus the Smile character) until real product photos are in. The cart is a prototype and does not check out. The Korean, Chicken and Chicken Lite cards show a 3D stand-up pouch (`js/pouch3d.js`, plain WebGL, no library). Its outline comes from a cutout product photo, so the notches and corners match; it stays flat at the top, fills out toward the bottom and stands on a curved base. Hover or tap turns it around. Fronts are product photos; backs are placeholders built from older label art (Chicken Lite has none yet).

Module scripts don't run from `file://`, so open prototypes through a local server (for example `python3 -m http.server`) or GitHub Pages.

- `prototypes/nav/`: top nav with no background. Everything in it is white and uses `mix-blend-mode: difference`, so it inverts against whatever is behind it. The full-color dragon sits above the nav, outside the blend, and only animates while you scroll, at your scroll speed (sprite sheet built from the eating GIF). Includes test bands over cream, ink, red and yellow.

- `prototypes/value-props/`: scroll section. A statement fills with color word by word as you scroll, and the matching icon rolls into place on the right.

Gooper font files are not committed (see `.gitignore`) until the license confirms web embedding.

- `prototypes/stream/`: test scene for the Why SAMABILA section. A hot water dispenser spout pours a stream; a glass slammer tablet with the icon layered inside rises into it on scroll, water sheets over the glass and splashes, steam rises. Dark studio, camera angled about 25 degrees, depth-of-field blur. Plain WebGL2 (`scene.js`), raymarched. `layers.py` splits an icon into red, white and ink depth layers.

## Tools

- `tools/recolor-dragon-sprite.py`: rebuilds the nav dragon sprite from the eating GIF in the White + Red colorway (red cap and bowl, white S). Run: `python3 tools/recolor-dragon-sprite.py <eating-loop.gif> <out.webp> 224`
