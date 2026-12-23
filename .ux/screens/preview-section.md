---
slug: preview-section
title: Preview section
status: implemented
source: [src/elements/elements-panel.ts, src/simulation/simulation-controls.ts, src/shell/workspace-shell.ts]
---

# Preview section

## Purpose
See the lifebar as its sprites place it and try its values; the largest thing on screen.

## Layout
Header: "Preview", one sentence, and a `wuik-switch` "Outline elements" in its actions. Below, a grid: the stage (`wuik-panel` filling the height) and a 20rem column "Values to try" (`wuik-panel`). The stage holds a `wuik-viewport` fitted to the whole 640 x 480 preview (zoom, pan, reset by the kit; it fits again when the section is first shown and never at each change). Under 640px the two stack and the stage keeps a 4:3 shape; the section scrolls.

Values: one `wuik-slider` per value the lifebar defines, in groups Life (P1, P2), Power (P1, P2) and Combo. Moving a slider acts at once on that value's overlay (a hatched fill with its percentage; a number chip for the combo) and nothing else is redrawn.

## States
| State | What the user sees |
|---|---|
| Sprite sheet being read | A line above the stage: "Reading the sprite sheet…" |
| No sprite sheet | "No sprite sheet loaded: the preview shows only where each element sits." |
| Sheet loaded, no element names a `N.spr` layer | "Nothing can be drawn: …" naming `bg0.spr`, `mid.spr`, `front.spr` |
| Outlines off (default) | Only the selected element's outline |
| Outlines on | Every element outlined: dashed grey (no sprite layer), dashed red (sprite not found), double red (malformed player prefixes) |
| No life, power or combo section | The values panel says so |

## Accessibility
The viewport has an accessible name; once focused it pans with arrows, zooms with + and -, fits with 0. Sliders are native ranges with arrow, Home and End keys and an accessible name "P1 — Life".
