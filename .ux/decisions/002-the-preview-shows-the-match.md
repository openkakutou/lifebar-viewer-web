---
id: 002
date: 2026-12-23
status: accepted
---

# The preview shows the lifebar as a match draws it

**Context.** Decision 001 left the preview drawing only `N.spr` layers at their raw position on a fixed 640 x 480 area: on the real lifebars (GMS, MFJ2, SFZ3, VHD, Ikemen GO's own `fight.def`) not one sprite was drawn, and the values to try were diagnostic overlays on boxes, not a bar as a match shows it.

**Options considered.**
- **A: paint the draw list the `lifebar` library composes (chosen).** The library (v0.12.0, its decision 006) turns a state of plain values into sprites, faces, glyphs, texts and clips, in paint order; the page owns the controls that build the state and a canvas that paints the list. The same list as the game's own painter reads.
- **B: keep composing in the page.** A third composer for the same lifebars that drifts from the game's.
- **C: a second view of the stage with overlays.** Keeps the diagnostic look the product owner found unusable.

**Decision.** Option A, with these choices:
- The canvas is a whole multiple of the 320 x 240 view, taking the screen's pixel ratio into account, so sprites are sharp whatever the window; it is laid out at the biggest 4:3 size the stage allows.
- It draws only when a control changed, the canvas was resized, the outline moved or an animation runs (the picture changed in the last three seconds), and never while its section is hidden.
- The states are grouped by what they show (life, power, timer, rounds, combo, calls, team), each acting at once, with a lifebar's first look being the middle of a match. A call is played from its first tick; what it will show is decoded before it starts, because decoding a sprite sends the whole sheet to the library.
- Portraits are a stand-in drawn by the viewer (a head and shoulders, one colour per slot), sized so that the lifebar's own face scale shows it at about 28 view pixels; the preview says so.
- The selected element is outlined where the list draws the sprites it names. An element that names no sprite (text, animation) has no outline, and says so.
- Tints, slants and blends are painted from library 0.13.0 (a tint as a bounded cache of recoloured copies, an add with `lighter` and a darkening pass, a subtract by inverting, adding and inverting). What a file asks for and the viewer cannot draw (rotated or projected elements, TrueType fonts) is named in the Files section with its lines; the preview carries one discreet line.
- What a lifebar shows by itself over five seconds is decoded when it opens, a call's frames before it starts: each decode sends the whole sheet to the library.

**Rejected.**
- A switch that outlines every element at once, and the zoom of the preview: the canvas is already as large as the stage and the outline of one element answers the question.
- Selecting an element by clicking it in the preview: the list does not carry which element drew an op.

**Consequences.**
- A lifebar written with the older per-player sections (`[P1 Life Bar]`, numbered `0.spr`) is not composed by the library; the preview says so. None of the 14 lifebars of the local reference collection (`ikemen-quick-versus/lifebars`, a search for `[P1 Life Bar]` finds none) nor Ikemen GO's own `data/fight.def` is written that way.
- The outline of an element of one player keeps the ops in its half of the view; a sprite shared by both players' elements is told apart by that half only.
