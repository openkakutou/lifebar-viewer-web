---
id: 001
date: 2026-12-23
status: accepted
---

# Structure of the viewer: launch screen, then a toolbar and three sections

**Context.** The first version put everything in one scrolling page: a native folder picker, a status line, a "choose a different folder" button, the combo slider, then the list of every element beside a 640 x 480 canvas. Checked on four real lifebars (GMS, MFJ2, SFZ3, VHD) and Ikemen GO's own `fight.def`, in dark and light, in English and French, at 1440, 1024 and 390 wide, the problems were, worst first:

1. The preview, the point of the app, started halfway down the page and was 640 pixels wide on a 1440 pixel screen; the first screenful was a picker and two status lines. The page scrolled.
2. A folder with several `.def` files (SFZ3, VHD, the Ikemen GO `data` folder) asked "which file is the lifebar?" with a row of unlabelled radio buttons of font and menu files; a first-time user cannot know it is `fight.def`.
3. With MFJ2 the sprite sheet was never found (its `[Files]` entry says `sff/fight.sff`, the match was on the bare file name), so the preview stayed empty and the only way forward was unexplained.
4. Life and power could be tried only on lifebars using the old `P1 Life Bar` names; the modern shared `[Lifebar]` and `[Powerbar]` sections (GMS, VHD, Ikemen GO) got a combo slider and nothing else.
5. The preview said nothing when it could draw nothing (every real lifebar tried: their elements name sprites as `bg0.spr`, `mid.spr`, `front.spr`, not `0.spr`).
6. Every element's dashed outline showed at once, over the sprites, with no way to turn them off.
7. 48 flat buttons for GMS (`Simul_3P`, `Tag_4P` variants included), no detail on what an element is made of.
8. Native controls: the file input ("Choose Files", untranslated), radio buttons, a number input beside every slider (cut off at 390 wide), a bare button per element.
9. Nothing said what the app does or how to start; no heading above anything; sentence fragments glued in one muted line ("Loaded fight.def — 26 sections recognized, 33 unrecognized sections skipped. Sprite sheet: ...").

**Options considered.**
- **A: launch screen, then toolbar + vertical section list (Preview, Elements, Files), as `character-viewer-web` v0.20.0 (chosen).** The preview gets a section to itself and all the remaining height; its values sit in a column beside it.
- **B: one screen, the preview with a side column holding values and the element list.** The element list (48 rows) and the values compete for 20rem of height next to the preview; no room for the detail of an element or for the files.
- **C: the preview full width with the values in a floating panel over it.** Covers the sprites being checked.

**Decision.** Option A. A launch screen takes the first lifebar (name of the app, one sentence, a `wuik-file-drop-zone` for a folder, one line per section). Once loaded, the toolbar carries the name, the lifebar's file name, "Open another lifebar…" (a dialog with the same folder input) and the language switcher; a vertical `wuik-tabs` (horizontal under 640px) holds:
- **Preview**: a `wuik-viewport` fitted to the whole preview, with a switch to outline every element, and a "Values to try" panel beside it: one `wuik-slider` per life, power and combo value, grouped by kind so P1 and P2 sit together. A value acts at once and only redraws its overlay, never the sprites.
- **Elements**: the list (`wuik-list-row`, a tag on rows that have a problem) and, beside it, what the selected element is made of: its line in the file, its position and each sprite layer with the result of looking it up in the sheet. The selected element is outlined in the preview even with outlines off.
- **Files**: the lifebar file, the sprite sheet (or why there is none), the recognized sections and the skipped ones with their lines.

Smaller decisions:
- A folder with several `.def` files loads its `fight.def` at once (the one nearest the top of the folder); the choice is asked only when no single `fight.def` stands out, with the `fight.def` files first.
- A `[Files]` sprite sheet path is matched against the folder-relative path (backslashes accepted), so `sff/fight.sff` finds its sheet.
- Life and power sliders also exist for the two players of a plain `[Lifebar]` / `[Powerbar]` section.
- The sliders are the only control of a value: a `wuik-slider` is a native range (arrow keys step by 1, Home and End jump) and shows its value, so a number field beside it only repeated it.
- The preview says why it is empty (no sheet, sheet being read, no element naming sprites in a way the viewer reads).
- The launch screen keeps the language switcher, since a first-time user may not read the language it opened in.

**Rejected.**
- A theme switch: not asked for, and the model app has none; the kit follows no system theme by itself, so the app stays on the kit's default (dark) unless `data-theme` is set.
- Putting the element list inside the Preview section: kept out so the stage is not squeezed; the selection is shared, so choosing an element in Elements shows its outline when going back to Preview.
- Keeping a native number input per slider (replaced by nothing, see above) or `wuik-text-input type=number` (needs a visible label that repeats the row's).

**Consequences.**
- The preview itself still draws only `N.spr` layers at the raw sprite position on a fixed 640 x 480 area: for real lifebars it is mostly empty. Not fixable in this app; see the differences with Ikemen GO in the item's report.
- Simulated values are a diagnostic overlay, not the bar as a match draws it (decision 005 of `.vibe`).
