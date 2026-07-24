# svg2ergogen

Convert SVG files directly into [Ergogen](https://docs.ergogen.xyz/) keyboard footprint files. No intermediate steps, no web tools - just SVG in, footprint out.

## Preview

| Figma (SVG source) | Ergogen (generated footprint) |
|:---:|:---:|
| ![SVG in Figma](assets/figma-preview.png) | ![Footprint in Ergogen](assets/ergogen-preview.png) |

## What it does

Takes an SVG file with `<path>` elements and produces a ready-to-use Ergogen footprint `.js` file with KiCad polygon data. It handles:

- SVG path commands: M, L, C (cubic bezier), Q (quadratic bezier), Z
- Bezier curve flattening into discrete points
- SVG `transform` attributes (translate, rotate, scale, skew, matrix) including nested `<g>` groups
- Centering at origin and uniform scaling to a target physical width in mm
- Point simplification (Ramer-Douglas-Peucker) to reduce complexity
- Outline mode for detailed artwork (stroke only, no fill)

## Install

```bash
cd svg2ergogen
npm install
npm run build
```

To make it available globally:

```bash
npm link
```

## Usage

```bash
svg2ergogen [options] <input.svg>
```

### Options

| Flag | Description | Default |
|------|-------------|---------|
| `-o, --output <path>` | Output file path | stdout |
| `-w, --width <mm>` | Target width in millimeters | `30` |
| `-p, --precision <digits>` | Decimal places for coordinates | `3` |
| `-l, --layer <layers...>` | KiCad layer(s) for polygons | `F.SilkS` |
| `-s, --side <F\|B>` | Footprint base layer side | `F` |
| `-n, --name <name>` | Footprint designator | Derived from filename |
| `--samples <number>` | Points per bezier curve segment | `20` |
| `--simplify <tolerance>` | Point reduction tolerance in mm (RDP algorithm) | `0` (off) |
| `--outline` | Outline mode: no fill, stroke only | off |
| `--stroke <width>` | Stroke width in mm (auto `0.15` with `--outline`) | `0` |

### Examples

Basic conversion - solid filled polygons (good for logos, simple shapes):

```bash
svg2ergogen logo.svg -w 15 -o footprints/logo.js
```

Outline mode - stroke only, no fill (good for detailed artwork like flowers, illustrations):

```bash
svg2ergogen flower.svg -w 15 --outline -o footprints/flower.js
```

Outline with custom stroke width:

```bash
svg2ergogen flower.svg -w 15 --outline --stroke 0.2 -o footprints/flower.js
```

Simplify a complex SVG (reduce points while preserving shape):

```bash
svg2ergogen flower.svg -w 15 --outline --simplify 0.1 -o footprints/flower.js
```

Aggressive simplification for very complex SVGs:

```bash
svg2ergogen complex.svg -w 15 --outline --simplify 0.3 -o footprints/complex.js
```

Multiple layers:

```bash
svg2ergogen logo.svg -l "F.SilkS" "B.SilkS" -o footprints/logo.js
```

Preview output without writing a file:

```bash
svg2ergogen logo.svg -w 10
```

## Filled vs Outline mode

### Filled (default)

Each polygon is rendered as a solid filled shape. Best for:
- Logos and icons designed as solid silhouettes
- Simple geometric shapes
- Text converted to paths

```bash
svg2ergogen logo.svg -w 15 -o footprints/logo.js
```

### Outline (`--outline`)

Each polygon is rendered as a stroked outline with no fill. Best for:
- Detailed artwork (flowers, illustrations, patterns)
- Line art
- SVGs that look like "blobs" when filled

```bash
svg2ergogen flower.svg -w 15 --outline -o footprints/flower.js
```

## Simplification (`--simplify`)

Complex SVGs can produce thousands of points. The `--simplify` flag uses the Ramer-Douglas-Peucker algorithm to reduce point count while preserving the overall shape.

The tolerance value is in mm (after scaling to target width):

| Tolerance | Effect |
|-----------|--------|
| `0.05` | Minimal reduction, very faithful to original |
| `0.1` | Good balance - typically 80-90% point reduction |
| `0.3` | Aggressive - noticeable simplification, ~95% reduction |
| `0.5+` | Very aggressive - only major features preserved |

Example - a flower SVG: 7921 points → 879 points (89% reduction) at tolerance 0.1.

## Output format

The generated file is a standard Ergogen footprint module:

```javascript
const points = [
  [[-5, -3.957], [5, -3.957], [5, 1.043], [-5, 1.043]],
  // ... more polygons
];

module.exports = {
  params: {
    designator: "LOGO",
    side: "F",
    scale: 1,
  },
  body: (p) => `
    (footprint "logo"
      (layer "${p.side}.Cu")
      ${p.at}
      ...
    )
  `,
};
```

The `scale` param lets you adjust size at runtime in your Ergogen config without regenerating:

```yaml
# config.yaml
pcbs:
  your_pcb:
    footprints:
      logo:
        what: logo
        where: ...
        params:
          scale: 0.5  # half the generated size
```

## SVG preparation tips

- **Optimize your SVG first.** Run it through [SVGOMG](https://svgomg.net/) - it removes metadata, simplifies paths, and reduces file size before conversion. This often produces better results than converting a bloated SVG and simplifying after.
- **Use `<path>` elements.** Most SVG editors (Inkscape, Illustrator, Figma) can convert shapes to paths on export. The tool warns about unsupported elements like `<circle>`, `<rect>`, etc.
- **Flatten transforms if possible.** The tool handles transforms, but pre-flattened paths are simpler to debug.
- **Simplify complex artwork.** Fewer path nodes = smaller footprint file and faster PCB rendering. In Inkscape: Path → Simplify. Or use `--simplify` flag.
- **Check winding direction.** Each closed subpath becomes one filled polygon. Holes in your SVG (counter-wound subpaths) will appear as separate filled shapes in KiCad.

## Known limitations

Not every SVG will look perfect out of the box. The most common issue:

### Filled shapes look like solid blobs

**The problem:** SVGs with complex outlines (flowers, illustrations, line art) get converted into filled polygons by default. KiCad's `fp_poly` with `(fill solid)` turns each closed path into a paint-bucket-style solid shape - you lose all the internal detail and just see the outer contour filled in.

**Example:** A flower SVG with 77 subpaths becomes 77 solid blobs instead of recognizable petals and stems.

| SVG source | Default (solid fill - broken) | With `--outline` (fixed) |
|:---:|:---:|:---:|
| ![SVG source](assets/complex-figma-preview.png) | ![Solid blob](assets/complex-broken.png) | ![Outline mode](assets/complex-fixed.png) |

**The fix:** Use `--outline` mode to render strokes instead of fills:

```bash
# Before (broken - solid blob)
svg2ergogen flower.svg -w 15 -o footprints/flower.js

# After (fixed - visible outlines)
svg2ergogen flower.svg -w 15 --outline --simplify 0.1 -o footprints/flower.js
```

### Output file too large

Complex SVGs can produce tens of thousands of points and files over 100KB. This slows down Ergogen and KiCad.

**The fix:** Combine `--simplify` with lower `--samples`:

```bash
# 7921 points → 879 points (89% reduction)
svg2ergogen complex.svg -w 15 --simplify 0.1 --samples 5 -o footprints/complex.js
```

### General rule of thumb

| SVG type | Recommended flags |
|----------|-------------------|
| Simple logo / icon (solid silhouette) | Default (no extra flags needed) |
| Detailed artwork / illustration | `--outline --simplify 0.1` |
| Very complex SVG (thousands of nodes) | `--outline --simplify 0.3 --samples 5` |

## Tuning output quality

**Too many points?** Use `--simplify 0.1` (or higher for more reduction). Also lower `--samples` (e.g. `--samples 10`).

**Not smooth enough?** Increase `--samples` (e.g. `--samples 40`) and lower or remove `--simplify`.

**Looks like a solid blob?** Use `--outline` to switch to stroke-only rendering.

**Stroke too thin/thick?** Adjust `--stroke` (default is 0.15mm in outline mode).

**File too large?** Combine `--simplify 0.2` with `--precision 2`.

## Development

```bash
# Run directly from TypeScript (no build step)
npx tsx src/cli.ts input.svg -w 20

# Build
npm run build

# Run compiled version
node dist/cli.js input.svg -w 20
```

## Acknowledgements

- [Ergogen](https://docs.ergogen.xyz/) - the ergonomic keyboard generator that makes custom keyboard PCB design accessible to everyone. This tool exists to make it easier to get artwork onto your boards.
- [SVGOMG](https://svgomg.net/) - excellent SVG optimizer by Jake Archibald. Highly recommended for cleaning up SVGs before conversion.
