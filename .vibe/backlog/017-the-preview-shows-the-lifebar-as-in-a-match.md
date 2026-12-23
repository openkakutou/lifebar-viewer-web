---
status: todo
depends_on: []
---
# The preview shows the lifebar as a match does

## Description
Seen on 2026-12-23 with GMS, VHD, MFJ2, SFZ3 and Ikemen GO's own `data/fight.def`: not one sprite is drawn. `src/elements/element-layout.ts` only reads numbered `N.spr` and `pos` keys, at the sprites' raw size on a fixed 640x480 area; the files of Ikemen GO name `p1.bg0.spr`, `mid`, `front`, with a localcoord, scales, layers, fonts and animations. The game draws the same files at 96% of Ikemen GO's pixels (game#132) from a list of drawing operations composed in Go. That composer moves to the lifebar library (lifebar#012) and this app paints its list.
The states to try: life (with the trailing part), power and its levels, names, portraits (a stand-in when no character is loaded), timer, rounds won, combo, guard and stun when the file has them, and the calls (round, fight, KO, win), for one against one, simul, turns and tag.
🔒 MUST: MUGEN 1.0/1.1 and Ikemen GO, verified against Ikemen GO (roadmap decision 038).

## Acceptance Criteria
- [ ] The five lifebars above look as in the game for the same values, on captures
- [ ] Each state above can be tried and shows at once; an animated element plays
- [ ] An element of the list is outlined where it is drawn
- [ ] What a file asks for and the viewer cannot draw is named
