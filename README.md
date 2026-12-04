# SAMABILA website

Concept for the new SAMABILA website, built for GitHub Pages. Source assets live in the private `SAMABILAassets` repo.

## Prototypes

- `prototypes/home/`: homepage in progress. Nav, value props, and a shop section where product cards rise in on scroll, tipped back in 3D and leaning outward, then settle flat. Products and prices are from samabila.com; card art is a placeholder (flavor color plus the Smile character) until real product photos are in. The cart is a prototype and does not check out. The Korean, Chicken and Chicken Lite cards show a 3D stand-up pouch (`js/pouch3d.js`, plain WebGL, no library). Its outline comes from a cutout product photo, so the notches and corners match; it stays flat at the top, fills out toward the bottom and stands on a curved base. Hover or tap turns it around. Fronts are product photos; backs are placeholders built from older label art (Chicken Lite has none yet).

Module scripts don't run from `file://`, so open prototypes through a local server (for example `python3 -m http.server`) or GitHub Pages.

- `prototypes/nav/`: top nav with no background. Everything in it is white and uses `mix-blend-mode: difference`, so it inverts against whatever is behind it. The full-color dragon sits above the nav, outside the blend, and only animates while you scroll, at your scroll speed (sprite sheet built from the eating GIF). Includes test bands over cream, ink, red and yellow.

- `prototypes/value-props/`: scroll section. A statement fills with color word by word as you scroll, and the matching icon rolls into place on the right.

Gooper font files are not committed (see `.gitignore`) until the license confirms web embedding.


- `prototypes/hero/`: hero playground. Flavor-colored studio backdrop; the selected pouch floats at the upper left of a bowl (placeholder drawing until real photos); the other flavors sit blurred on a big circle around it. Drag the background, use the edge arrows or the arrow keys to turn it (`js/ring.js`). Korean has chilis cut from a generated character sheet (`sprites/`, drawn by `js/sprites2d.js`): four views swap as they tumble, and a hard hit breaks one, spraying seeds and a skin shred. The cursor is a work glove from a generated sheet that pinches what it holds. Physics is a small 2D engine (`js/physics.js`). Still to come: Chicken and Lite ingredients (vegan: ginger, green onion), the black market bag rack.

- Value props ("SAMABILA is", in `prototypes/hero/`, below the hero): a scroll-driven section (`js/values.js`). The giant heart dragon slides in beside the wordmark; then each value prop takes center stage in turn, and as you scroll the current one shrinks and rolls up into a row of small icons while the next rolls out to center. The row doubles as navigation. The dragon and wordmark are vector SVGs traced from the high-res brand PNGs (`tools/trace-png-to-svg.py`).

## Design system

`styles/tokens.css` holds the shared tokens, taken from the SAMABILA style sheets. Every page links it; nothing hard-codes these values.

- **Color:** primary red `#E23200`. Secondary yellow `#E69000`, green `#B8C34C`, purple and blue (still blank on the style sheet; purple is sampled from the Pho packet as `#814184` until confirmed). Text black `#231F20`, white `#FBFBFB`, gray `#918F8F`. Each flavor takes one color: Korean red, Chicken yellow, Chicken Lite green, Pho purple.
- **Gray contrast:** `#918F8F` on white is about 3.2:1, below the 4.5:1 that small text needs. Use it for large text and decoration only.
- **Type:** headings in Gooper at line height 1.5: H1 32 bold, H2 28 bold, H3 24 bold, H4 20 semibold, H5 18 semibold, H6 16 medium. Text in Aktiv Grotesk: body 14 at 1.6, small 12 at 1.5. Aktiv Grotesk needs a web license before launch; until then it falls back to the system sans.
- **Hero display:** fluid sizes above H1 that grow with the window width: title 50 at 390 to 94 at 1440, description 16 to 26, price pill 14 to 18 (`--hero-title`, `--hero-lead`, `--hero-pill`). A title word too wide for its column shrinks to fit.
- **Spacing:** 8px base. Extra small 4, small 8, medium 16, large 32, extra large 64. 24, 48 and 96 are allowed in between (all multiples of 8).
- **Hit areas:** every control is at least 44px.
- **Pattern backdrop (shelved):** tried in the hero and removed as too busy; kept for other uses. The flavor color with large tilted white line icons, drifting slowly (`assets/pattern/`): two bowls, the Smile and Ramen dragon logos, and sparkles. The bowls are stand-ins drawn to match the banners until the original artwork is found. Rebuild the tile with `tools/build-pattern-tile.py`.
- **Hero composition:** the bowl is big and pinned to the bottom-right corner, cropped by both edges, so it shares the floor the ingredients fall to. Every ingredient stays behind the bowl (or the Multigrain stack). An invisible hole on the floor behind the bowl swallows anything pushed into that corner, out of sight.
- **Hero layouts:** three fixed layouts measured from the mockups: phone (390 × 844, any portrait window), laptop (1024 × 768, landscape below 1200 wide) and desktop (1440 × 810, 1200 and wider). The window picks one, and the whole layout scales as one picture to fit.

## Tools

- `tools/recolor-dragon-sprite.py`: rebuilds the nav dragon sprite from the eating GIF in the White + Red colorway (red cap and bowl, white S). Run: `python3 tools/recolor-dragon-sprite.py <eating-loop.gif> <out.webp> 224`

## Shop (connecting Shopify)

The shop section (`prototypes/hero/js/shop.js`) is a shelf of flavor cards with a bag that checks
out through Shopify. Until it's connected it runs in demo mode: everything works, prices read
"Price soon", and checkout explains that the store isn't linked yet.

To connect it, fill in `SHOPIFY` at the top of `js/shop.js`:

1. `domain`: the store's `something.myshopify.com` address (in Shopify admin, Settings > Domains).
2. `handles`: each flavor's product handle, the last part of the product's web address in
   Shopify (for example `korean-ramen-seasoning`).
3. `token`: usually not needed. Shopify's Storefront API reads products and builds carts without
   one. If the store asks for one, install Shopify's Headless channel, create a storefront and
   paste its **public** access token here (never the private one).

Checkout itself happens on Shopify's own checkout page.
