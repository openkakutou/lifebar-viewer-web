---
slug: preview-section
title: Preview section
status: implemented
source: [src/preview/lifebar-preview.ts, src/preview/state-controls.ts, src/shell/workspace-shell.ts]
---

# Preview section

## Purpose
See the lifebar as a match draws it, large, and try its states with an immediate answer; the largest thing on screen.

## Layout
Header: "Preview" and one sentence. Below, a grid: the stage (`wuik-panel` filling the height) and a 22rem column "States to try" (`wuik-panel`, scrolling inside itself). The stage holds a status line (only when there is something to say), the canvas and, under it, discreet notes: portraits are a stand-in, and one line naming what the file asks for that the viewer does not draw (rotated elements, TrueType fonts; see Files). The canvas keeps the view's 4:3 shape at the biggest size the stage allows, on a dark ground painted on the canvas itself whatever the theme (what a lifebar blends with is opaque); its pixels are a whole multiple of the 320 x 240 view (and of the screen's pixel ratio), so sprites stay sharp. Under 640px the column stacks under the stage, which keeps its 4:3 shape; the section scrolls.

States, in groups, each acting at once: Life (a slider and a "Hit" per side; Hit takes 20% and the part that trails shows), Power (a slider and Level 0 to 3 per side), Guard, Stun and Red life (only when the file has them), Timer and round (seconds, "No time limit", round), Rounds won (count, kind, perfect, per side), Combo hits, Calls (Round, Fight, K.O., Double K.O., Time over, Win, Draw, Clear; played from their start; the winner of Win), Team and names (one against one, simul, turns, tag; 2 to 4 fighters; their names). A lifebar opened for the first time already looks like the middle of a match.

## States
| State | What the user sees |
|---|---|
| Lifebar being opened | "Opening the lifebar…" above the stage |
| The library cannot open the lifebar | "The lifebar could not be drawn: …" with the library's reason; the controls stay |
| The file has no section the library composes | "The library draws nothing of this lifebar: …" naming the sections of Ikemen GO's format |
| Hidden section | Nothing is drawn or composed until it is shown again |
| Nothing changes | The canvas is left as it is; nothing runs until a control moves |

## Accessibility
Sliders are native ranges with arrow, Home and End keys; every control has an accessible name that says its side ("Rounds won, Player 1"). Groups are named by their heading.
