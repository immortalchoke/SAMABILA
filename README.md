# SAMABILA website

Concept for the new SAMABILA website, built for GitHub Pages. Source assets live in the private `SAMABILAassets` repo.

## Prototypes

- `prototypes/home/`: homepage in progress. Nav, value props, and a shop section where product cards rise in on scroll, tipped back in 3D and leaning outward, then settle flat. Products and prices are from samabila.com; card art is a placeholder (flavor color plus the Smile character) until real product photos are in. The cart is a prototype and does not check out. The Korean, Chicken and Chicken Lite cards show a 3D stand-up pouch (`js/pouch3d.js`, plain WebGL, no library). Its outline comes from a cutout product photo, so the notches and corners match; it stays flat at the top, fills out toward the bottom and stands on a curved base. Hover or tap turns it around. Fronts are product photos; backs are placeholders built from older label art (Chicken Lite has none yet).

Module scripts don't run from `file://`, so open prototypes through a local server (for example `python3 -m http.server`) or GitHub Pages.

- `prototypes/nav/`: top nav with no background. Everything in it is white and uses `mix-blend-mode: difference`, so it inverts against whatever is behind it. The full-color dragon sits above the nav, outside the blend, and only animates while you scroll, at your scroll speed (sprite sheet built from the eating GIF). Includes test bands over cream, ink, red and yellow.

- `prototypes/value-props/`: scroll section. A statement fills with color word by word as you scroll, and the matching icon rolls into place on the right.

Gooper font files are not committed (see `.gitignore`) until the license confirms web embedding.


- `prototypes/hero/`: hero playground. Flavor-colored studio backdrop; the selected pouch floats at the upper left of a bowl (placeholder drawing until real photos); the other flavors sit blurred on a big circle around it. Drag the background, use the edge arrows or the arrow keys to turn it (`js/ring.js`). Korean has chilis cut from a generated character sheet (`sprites/`, drawn by `js/sprites2d.js`): four views swap as they tumble, and a hard hit breaks one, spraying seeds and a skin shred. The cursor is a work glove from a generated sheet that pinches what it holds. Physics is a small 2D engine (`js/physics.js`). Still to come: Chicken and Lite ingredients (vegan: ginger, green onion), the black market bag rack.

## Design system

`styles/tokens.css` holds the shared color, type, spacing and edge tokens. Every page links it; nothing hard-codes these values. They are pinned to three reference frames: 390 × 844 (phone), 1024 × 768 (small laptop or landscape tablet) and 1440 × 810 (desktop), and sizes change smoothly between them.

- **Spacing:** 4px base. Steps 4, 8, 12, 16, 24, 32, 48, 64, 96 only.
- **Type:** display 64 to 96 (title), lead 16 to 28 (descriptions), h2 28 (section headings, every size), ui 16 (pills, buttons). Display text sits at line height 1, body text at 1.5.
- **Edges:** controls pinned to the window edge sit 24px in. The page gutter is 24 on phones and tablets and 64 at 1440. Hero copy is inset 74 / 117 / 145.
- **Hit areas:** every control is at least 44px, even when it looks smaller (the 18px arrows, the 32px price pill).
- **Hero:** three fixed layouts measured from the mockups: phone (390 × 844, any portrait window), laptop (1024 × 768, landscape below 1200 wide) and desktop (1440 × 810, 1200 and wider). The window picks one, then the whole layout (copy, type, pouch, bowl, ingredients) scales as one picture to fit and centers. Within a layout nothing moves relative to anything else, so in-between sizes can't break. The hero uses the type sizes of its layout scaled by that factor, rather than the fluid tokens.

## Tools

- `tools/recolor-dragon-sprite.py`: rebuilds the nav dragon sprite from the eating GIF in the White + Red colorway (red cap and bowl, white S). Run: `python3 tools/recolor-dragon-sprite.py <eating-loop.gif> <out.webp> 224`
