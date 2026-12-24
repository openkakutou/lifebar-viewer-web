---
slug: preview-section
title: Preview section
status: implemented
source: [src/preview/lifebar-preview.ts, src/preview/state-controls.ts, src/preview/export-controls.ts, src/shell/workspace-shell.ts]
---

# Preview section

## Purpose
See the lifebar as a match draws it, large, and try its states with an immediate answer; the largest thing on screen.

## Layout
Header: "Preview" and one sentence. Below, a grid: the stage (`wuik-panel` filling the height) and a 22rem column "States to try" (`wuik-panel`, scrolling inside itself). The stage holds a status line (only when there is something to say), the canvas and, under it, discreet notes: portraits are a stand-in, and one line naming what the file asks for that the viewer does not draw (rotated elements, TrueType fonts; see Files). The canvas keeps the view's 4:3 shape at the biggest size the stage allows, on a dark ground painted on the canvas itself whatever the theme (what a lifebar blends with is opaque); its pixels are a whole multiple of the 320 x 240 view (and of the screen's pixel ratio), so sprites stay sharp. Under the canvas, one row exports the picture: a size (the lifebar's own, `localcoord` over 320 whole times the 320 x 240 view, or the window's as it is on screen), a "Transparent background" switch and "Save as PNG"; a status line says the name saved or why it could not be (an error uses the error colour and its words, not colour alone). The outline of the selected element is never in the picture. Under 640px the column stacks under the stage, which keeps its 4:3 shape; the section scrolls.

States, in groups folded by the kit's expandable rows (a heading is a button; the most used are open at first), each acting at once: Life (a slider and a "Hit" per side; Hit takes 20%, keeps the fighter in its hit reaction for 40 ticks and the part that trails waits for it and 30 ticks more, as in a match), Power (a slider and Level 0 to 3 per side), Guard, Stun and Red life (only when the file has them), Timer and round (seconds, "No time limit", round), Rounds won (count, kind, perfect, per side), Combo hits (a slider per side: the text shows the damage in percent and the counter and text shake for a moment after the count changes), Messages (the stock [Action] messages sent for a side, "Clear", and "Keep messages on screen, to place them"; a lifebar without an [Action] section says Ikemen GO shows none and disables them), Calls (Round, Fight, K.O., Double K.O., Time over, Win, Draw, Clear; played from their start; the winner of Win), Team and names (one against one, simul, turns, tag; 2 to 4 fighters; their names). A lifebar opened for the first time already looks like the middle of a match.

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

## The screenpack's size, the single and final rounds, the modes
- A lifebar that writes no `[Info] localcoord` takes its screenpack's size (`fightscreen.go:4879-4892`). Under the stage a "Picture size" choice offers the sizes found in the folder's `system.def` and the common ones; a note says which size is assumed or chosen, and the choice is remembered (`lifebar-viewer-screenpack`). A lifebar that names its own size shows no choice, only the note.
- Call buttons now include the single round and the final round (round and wins set to the state each needs: round 1 with both sides one win from the match; a round after the first with both on their draw limit).
- A "Game mode" choice (versus, arcade, training, survival, watch...) shows the sections of that mode only: `[Timer]` (elapsed seconds), `[Match]` (match number), `[Score]`, `[AILevel]` and `[WinCount]` (a field for each side). A versus match shows only `[WinCount]`.
- The preview paints the library's `OpFill` op (the round's fade in and fade out) when a state gives `roundTicks` or `fadeOutTicks`; the viewer's own states do not give them yet.
