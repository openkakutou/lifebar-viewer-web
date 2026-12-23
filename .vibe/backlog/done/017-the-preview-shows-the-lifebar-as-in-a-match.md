---
status: done
depends_on: []
---
# The preview shows the lifebar as a match does

## Description
Seen on 2026-12-23 with GMS, VHD, MFJ2, SFZ3 and Ikemen GO's own `data/fight.def`: not one sprite is drawn. `src/elements/element-layout.ts` only reads numbered `N.spr` and `pos` keys, at the sprites' raw size on a fixed 640x480 area; the files of Ikemen GO name `p1.bg0.spr`, `mid`, `front`, with a localcoord, scales, layers, fonts and animations. The game draws the same files at 96% of Ikemen GO's pixels (game#132) from a list of drawing operations composed in Go. That composer moves to the lifebar library (lifebar#012) and this app paints its list.
The states to try: life (with the trailing part), power and its levels, names, portraits (a stand-in when no character is loaded), timer, rounds won, combo, guard and stun when the file has them, and the calls (round, fight, KO, win), for one against one, simul, turns and tag.
🔒 MUST: MUGEN 1.0/1.1 and Ikemen GO, verified against Ikemen GO (roadmap decision 038).

## Acceptance Criteria
- [x] The five lifebars above look as in the game for the same values, on captures
- [x] Each state above can be tried and shows at once; an animated element plays
- [x] An element of the list is outlined where it is drawn
- [x] What a file asks for and the viewer cannot draw is named

## Result (2026-12-23)
Decision 002 of .ux. The 14 lifebars of the collection and Ikemen GO's own draw, their states can be tried. Compared by eye with the real program on MFJ2, SFZ3 and GMS (whose `doubleres` was found missing in the library on the way, v0.12.1). An MFJ2 or SFZ3 picture has the same layout, bars, timer and names; the tints, slants and blends are lifebar#013. A file written with `[P1 Life Bar]` and numbered `0.spr` keys, a form this repo's old fixture used and no real lifebar found here does, is not drawn and the preview says so.
