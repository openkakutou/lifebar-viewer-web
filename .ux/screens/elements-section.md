---
slug: elements-section
title: Elements section
status: implemented
source: [src/elements/elements-panel.ts, src/elements/element-detail.ts]
---

# Elements section

## Purpose
Read what the lifebar is made of, element by element.

## Layout
One `wuik-panel` with two columns: on the left "In this lifebar (N)" and the list of `wuik-list-row`s (scrolling inside itself; a `wuik-tag` "sprite not found" or "malformed" at the end of a row that has that problem); on the right the selected element: its name, tags "line N" and "pos x, y", then one line per layer ("Layer 0: sprite 9000, 1 (50 × 20) at offset 4, 5", or why the sprite was not found). Under 640px the columns stack, the list capped in height.

## Interactions
Selecting a row (click, Enter, Space) shows its detail and outlines it in the Preview, which keeps the selection when shown again; selecting an outline in the Preview selects the same row. Nothing selected: "Select an element to see what it is made of."
