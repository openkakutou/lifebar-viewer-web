# Ubiquitous Language

## Lifebar
The health bar, power bar, combo counter, and round display UI a MUGEN/Ikemen GO match uses. Defined by a single `.def`-style text file this app reads (through the shared lifebar library) and previews, without running a real match.
**Do not confuse with:** Section — a lifebar is the whole file; a section is one block within it.
_Sources: `src/lifebar/document.ts`, `src/lifebar/read.ts`_

## Section
A `[Section Name]` block within a lifebar's `.def`-style file, holding an ordered list of `key = value` entries. This app only builds a typed representation for sections it recognizes (life bar, power bar, face, name, win icons, match wins, round time, combo); any other section the shared lifebar library reads from the file is skipped with a warning rather than blocking the load. The elements panel UI calls each of a Section's rendered elements an "element" (e.g. "Elements (3)") — usually one element per Section, but a modern Ikemen GO Section holding both players' data at once (distinguished only by a `p1.`/`p2.` key prefix on its entries) renders as two elements, one per player.
**Do not confuse with:** Element — most Sections still produce exactly one, but a shared per-player Section produces two.
_Sources: `src/lifebar/document.ts`, `src/lifebar/read.ts`, `src/lifebar/known-sections.ts`, `src/elements/elements-panel.ts`, `src/elements/element-layout.ts`_

## Sprite layer
One `N.spr` entry within a Section (`N` a non-negative integer, e.g. `0.spr = 9000, 0`) — a single positioned sprite reference contributing to that element's visual composite, offset from the Section's own anchor point (its `pos` entry) by a matching `N.offset` entry if present. The real MUGEN/Ikemen GO convention for a section's layered background sprites.
**Do not confuse with:** Sprite, the sheet image a layer's reference points at; a layer is the positioned reference, not the image itself.
_Sources: `src/elements/element-layout.ts`_

## Lifebar pack
A folder distributed as a unit, bundling a lifebar's `.def`-style file together with the other assets it references (fonts, sprite sheets). This app's input is folder-only for exactly this reason: a single picked file can never reach its sibling assets in the browser.
_Sources: `src/input/folder-entries.ts`, `src/input/candidate-files.ts`, `src/input/lifebar-folder-input.ts`_

## Sprite sheet
A MUGEN/Ikemen GO `.sff` file: a collection of Sprites, organized into Sprite groups, that a Lifebar's elements reference for their visuals (the life bar/power bar fill graphics, the combo counter digits, and so on). Always distributed inside the same Lifebar pack as the lifebar itself, so this app resolves it automatically from the same folder rather than asking the user for it separately. Decoded via the sibling `sff` library's WebAssembly build, not reimplemented in this app.
**Do not confuse with:** Lifebar, which is the separate `.def`-style file that *references* a sprite sheet's sprites — this app reads each through its own library's WASM build (`sff` for the sheet, `lifebar` for the lifebar file).
_Sources: `src/wasm/types.ts`, `src/wasm/bridge.ts`, `src/input/sprite-sheet-folder-input.ts`_

## Sprite
One image within a Sprite sheet, identified by its group and image index (e.g. group 0, image 3), with its own pixel dimensions, pivot (axis) point, and palette reference.
_Sources: `src/wasm/types.ts`_

## Simulated value
A life, power, or combo count value the user sets via a slider to preview how the corresponding Element reacts, without a real match running. Detected only for a Section the loaded lifebar actually defines, shown as a diagnostic overlay on top of that Element's own rendering rather than mixed into it — see `.vibe/decisions/005-simulation-values-shown-as-diagnostic-overlay-not-authentic-rendering.md`.
**Do not confuse with:** the values a real MUGEN/Ikemen GO match computes and renders authentically — a Simulated value is a diagnostic approximation this app draws on top, never a substitute for real bar-fill/font rendering.
_Sources: `src/simulation/simulated-values.ts`, `src/simulation/simulation-controls.ts`, `src/simulation/simulation-overlay.ts`_
