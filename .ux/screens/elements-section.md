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
One `wuik-panel` with two columns: on the left "In this lifebar (N)" and the list of `wuik-list-row`s (scrolling inside itself; a section the players share is listed once for each player, with a tag "Player N"); on the right the selected element: its name, tags "line N" and "Player N", where the preview draws it ("Drawn at x, y, w × h (in the 320 × 240 view)", or why it is not: not in this state, another team mode, names no sprite), then one line per sprite it names, with the result of looking it up in the sprite sheet. Under 640px the columns stack, the list capped in height.

## Interactions
Selecting a row (click, Enter, Space) shows its detail and outlines it in the Preview, which keeps the selection when shown again; the outline is where the library's draw list really puts that element's sprites, cut to the clip in force, not a position computed by the viewer. Nothing selected: "Select an element to see what it is made of."
