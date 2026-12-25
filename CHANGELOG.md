# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.20.0] - 2026-12-25

### Added

- The preview draws the frames of a lifebar's actions scaled, turned and faded as the library composes them, moving from one frame to the next (`Interpolate Scale`, `Interpolate Angle`, `Interpolate Blend`): the "1" of VHD's "Round 1" turns in, the FIGHT! of Citrix and Infinite Dream grows and fades. The outline of an element holds the turned sprite. Needs lifebar v0.25.0.

## [0.19.0] - 2026-12-24

### Changed

- Takes lifebar v0.24.0: the game's own bitmap fonts (`font/default-3x5.def`, `default-3x5-bold.def`) are drawn by a font of the library's of the same cell instead of nothing, and an animated sprite follows the `Interpolate Offset` of its action (the default lifebar's FIGHT! flies in).

## [0.18.0] - 2026-12-24

### Added

- The preview paints the library's new fill op (the round's fade in and fade out) when a state asks for it.

### Changed

- lifebar v0.23.0, which reads the round's `fadein` and `fadeout` (time, colour, animation) with Ikemen GO's defaults.

## [0.17.0] - 2026-12-24

### Added

- The size of the screenpack the lifebar is made for. A lifebar that says no `[Info] localcoord` is drawn at the screenpack's size, which its file does not say: read from the `system.def` of the folder (the lifebar's own folder, then its parents), else assumed 320 × 240, with a select over the preview to choose it (remembered) and a line under the picture saying which. The code is `src/preview/screenpack.ts`, copied from lifebar-editor.
- "Single round" and "Final round" in the states to try: the round call of a first round that one win decides, and of a round both sides decide with the draw limit reached.
- The game mode (versus, arcade, training, survival, time attack, watch) and the values the mode sections show: the time so far, the match number, each side's score, AI level and wins in a row, for `[WinCount]`, `[Timer]`, `[Score]`, `[Match]`, `[AILevel]`.

### Changed

- lifebar v0.22.0 and web-ui-kit 0.29.2: the language switcher is named by the kit.

## [0.16.0] - 2026-12-24

### Added

- Keyboard shortcuts through the kit's shortcut manager, with its panel in a dialog (the toolbar's "Shortcuts" button), rebindable as in the other apps: 1 and 2 hit Player 1 and Player 2, 3 and 4 send the chosen message for each, S saves the picture as a PNG. They act while the Preview is shown, leave the page's own keys alone (a field, a list, a select, a browser combination) and show their key on their button (title and `aria-keyshortcuts`).
- On a screen as narrow as a phone (390 px) the toolbar takes two rows: the name of the app and of the lifebar, then the four actions in one row ("Open…", a keyboard icon for the shortcuts, the theme, the language); each keeps its full text as its accessible name.
- The states' group headings (Life, Power, Combo hits…) are one stop of the Tab key, walked with the arrow keys, Home and End: the Preview took 43 presses of Tab to cross, it takes 36. The Hit buttons name their player ("Hit, Player 1"), as two buttons that both said "Hit" told a screen reader nothing.
- The accessibility tree of the first screen, the toolbar, the three sections and the two dialogs is kept as tests (`tests/visual/keyboard-and-aria.spec.ts`), with the shortcuts and the height of the toolbar at 390 px.

### Changed

- The preview is larger: each section's title is one line, as in the stage viewer (its sentence is in a "?" help hint beside it), the stage's panel is padded by half as much and the states keep 18 to 22 rem. The picture is 848 pixels wide at 1440 by 900 (it was 794), 572 at 1024 by 768 (492), 348 at 390 (332).
- Uses web-ui-kit 0.28.0 and the lifebar library v0.17.0. The app drops its casts of the kit's elements (`wuik-locale-switcher`, `wuik-file-drop-zone`): the kit types every element.
- The visual baselines are held to 0.02% of their pixels (as lifebar-editor and stage-editor), not the preset's 2%, with the toolbar's version at one width in a screenshot (`tests/visual/screenshot.css`); every baseline was made again in the pinned container.

## [0.15.0] - 2026-12-24

### Added
- The preview takes the lifebar library v0.16.0: the combo text shows the damage in percent, its lines, variants and shakes, and elements on layer -1 are drawn.
- The [Action] messages (First attack, Counter hit, ...) can be sent for a side among the states to try, with a "Keep messages on screen" switch; a lifebar without an [Action] section says Ikemen GO shows none.
- "Hit" keeps the fighter in its hit reaction for a moment, so the trailing life waits for it as in a match; the combo's damage (`%p`) and its shakes follow the combo hits control.
- The picture shown can be saved as a PNG under the stage, at the lifebar's own size or the window's, with the dark ground or a transparent background (backlog item 014).
- A theme switch (the system's theme at first, then the choice, remembered) in the toolbar and on the first screen.

### Changed
- `@openkakutou/web-ui-kit` 0.26: the hand-written `src/types/web-ui-kit.d.ts` is deleted (the kit ships its declarations); the groups of states are the kit's expandable rows; the Elements list is one stop of the Tab key (arrows, Home, End and typing move between rows).
- The docs (`CLAUDE.md`, `.vibe/index.md`, `.vibe/modules/`) list the packages that exist (backlog item 015).

## [0.14.0] - 2026-12-23

## [0.13.0] - 2026-12-23

### Added

- A first screen that says what the viewer does, with one drop zone for the lifebar folder, instead of a bare file picker.
- Once a lifebar is loaded, the viewer has three sections: Preview, Elements and Files. The Preview takes the whole window and the states to try sit beside it. Elements shows, for the element you select, its line in the file and each sprite it names. Files shows the lifebar file, its sprite sheet and the sections that were read or skipped, with their lines.
- The preview shows the lifebar as a match draws it, large and sharp, for the real lifebars of Ikemen GO and MUGEN (sprites, bitmap fonts, animations, any `localcoord`): the library composes what a match shows and the page paints it. Before, not one sprite of those lifebars was drawn.
- States to try beside the preview, each answering at once: life of each side (a "Hit" button takes 20% and the part that trails shows), power and its levels, the timer or no time limit, the round, the rounds won with their kind, the combo, the calls (Round, Fight, K.O., Double K.O., Time over, Win, Draw) played from their start, guard, stun and red life when the file has them, the team mode (one against one, simul 2 to 4, turns, tag) and the names. A lifebar opened for the first time already looks like the middle of a match.
- Portraits are a stand-in drawn by the viewer, sized for the lifebar's own face scale, and the preview says so.
- Selecting an element in the Elements section outlines it in the preview where it is really drawn, and gives where.
- The Files section names what the file asks for that the viewer does not draw (rotated or projected elements, TrueType fonts) with the line of each, and the files the lifebar names that could not be loaded. The preview carries one discreet line about it.
- The preview paints the tints (hue, invert, grey, add, multiply), slants and blends the lifebar library composes from 0.13.0: GMS's shifted bars, the black empty bars of MFJ2, the slanted bars and the silver timer of Ikemen GO's own lifebar. The subtractive blend, which a canvas has no operation for, is done by inverting the box, adding the sprite and inverting again, checked in a real browser on known colours.
- The `Guardbar` and `Stunbar` sections are listed as elements, as they are drawn.
- The preview draws only when something changes or an animation runs, and not while its section is hidden; a call's sprites are decoded before it starts.

### Changed

- Moved to web-ui-kit 0.24. The folder picker, the choice between several `.def` files, the buttons and the element list use the kit's own components, and the number field next to each slider is gone, since the slider already shows its value.
- A folder that holds several `.def` files (fonts, menus, a character select screen) now loads its `fight.def` straight away instead of asking which file is the lifebar. The question is asked only when no single `fight.def` stands out.
- The whole viewer now stays inside the window instead of scrolling the page.
- The viewer reads the shared `lifebar` library at 0.13.0.
- A lifebar written with the older per-player sections (`[P1 Life Bar]` and numbered `0.spr` entries) is composed by the library from `[Lifebar]`, `[Powerbar]` and the other sections of Ikemen GO's format only: the preview says that the library draws nothing of such a file.

### Removed

- The composition of the preview from each section's `pos` and numbered `N.spr` entries on a fixed 640 x 480 area, the diagnostic overlays of simulated values, the "Outline elements" switch and the zoom of the preview: the library's composition replaces them.

### Fixed

- The first seconds of a lifebar with a looping animation (VHD) no longer stop at each new frame of it: what the lifebar shows by itself over five seconds is decoded in one go when it opens, since decoding a sprite sends the whole sheet to the library.
- The preview paints the dark ground on the canvas itself, so what a lifebar blends with is opaque, and the stun bar starts full, so a lifebar does not open showing "STUN!".
- A lifebar whose `[Files]` section gives its sprite sheet in a sub-folder (`sff = sff/fight.sff`, as MFJ2 does) now finds its sprite sheet.
- The semi-transparent edges of a lifebar's PNG sprites are no longer darkened: sprites are decoded as Ikemen GO does. Lifebars also load with one module less to download.

## [0.12.0] - 2026-12-16

### Added

- Lifebars are now read by the shared OpenKakutou lifebar library, following Ikemen GO's reading rules. Every lifebar that loaded before shows the same sections, settings and count of skipped sections. Lifebars that were refused before but that Ikemen GO reads, such as one with a section header missing its closing `]` or a stray line inside a section, now load the way Ikemen GO reads them instead of failing.

### Changed

- Moved to the redesigned shared look (web-ui-kit 0.17, "Studio": dark by default, new colour tokens, 14 px text and 34 px controls).

## [0.11.0] - 2026-09-17

### Added

- A visual-regression test suite now catches accidental changes to how a lifebar's composite preview renders — its sprite layout and the life/power/combo diagnostic overlays — checked automatically via `npm run test:visual`, in its own CI check separate from the regular test suite.

## [0.10.0] - 2026-09-13

### Added

- A shared Ikemen GO section that holds both players' data at once (life bar, power bar, face, name, win icons, and their simultaneous/turns/tag mode variants) now shows up in the elements panel as two separate, independently selectable and positioned elements — one per player — instead of a single, mixed-up one. A section whose per-player data is incomplete or inconsistent is shown as a clearly flagged, distinct diagnostic element instead of a guessed or incorrect layout.

## [0.9.0] - 2026-09-08

### Added

- The version shown in the toolbar now always matches the app's real release version — it's read straight from the source of truth instead of a separately maintained value that could go stale.

## [0.8.0] - 2026-09-06

### Added

- The app is now available in English and French. A language switcher in the toolbar lets you change it at any time — every label, status message, and error updates immediately, with no page reload — and your choice is remembered the next time you open the app.

## [0.7.0] - 2026-09-04

### Added

- The app now recognizes real Ikemen GO lifebar packs' modern section names (life bar, power bar, face, name, time, win icons, plus their simultaneous/turns/tag mode variants), alongside the classic MUGEN naming it already supported. Loading a real Ikemen GO lifebar now shows its actual elements in the preview instead of a nearly empty panel.

## [0.6.1] - 2026-09-03

### Fixed

- The folder-picker's buttons and the live value simulation sliders now use the shared design system's styled components instead of unstyled native browser controls, matching the rest of the app's look. The candidate-file selection radios still use native controls for now — this kit doesn't have a styled equivalent yet.

## [0.6.0] - 2026-09-01

### Added

- Users can now simulate life, power, and combo count values with sliders (paired with numeric inputs for precise entry) to see how a loaded lifebar's elements react, without a real match running. A slider only appears for a value the loaded lifebar actually defines, and out-of-range or invalid entries clamp to a valid value instead of showing a broken state.
- The lifebar parser is now validated against real MUGEN and Ikemen GO community lifebar files, not just hand-written test data — confirming it correctly reads a real file's actual position and text data, gracefully reports the real-world sections it doesn't yet recognize instead of failing, and degrades to a clear error rather than crashing on a truncated or corrupted file.

### Fixed

- Fixed a loaded lifebar pack showing no sprites at all when its folder contains more than one sprite sheet file (a real-world pack shape: a main sheet plus a separate effects sheet). The app now reads which one the lifebar file itself declares as its sprite sheet and loads that one automatically, instead of giving up.
- Fixed most real-world lifebar files failing to load at all with a parse error. Real lifebar files commonly include content the app doesn't model (embedded decorative animations, free-form credits banners); that content is now correctly ignored instead of blocking the whole file from loading.

## [0.5.0] - 2026-08-23

### Added

- Users can now see a live preview of a loaded lifebar: every recognized element (life bar, power bar, face, name, win icons, match wins, round time, round display, combo) is listed, and selecting one highlights its exact region in the preview. Elements are drawn at their real configured position using the resolved sprite sheet. An element that needs a sprite sheet not loaded yet, or that references a sprite the loaded sheet doesn't actually have, is clearly marked rather than showing a broken image, and a lifebar with no recognized elements shows a clear message instead of an empty panel.

## [0.4.0] - 2026-08-19

### Added

- The sprite sheet a loaded lifebar references is now decoded automatically from the same folder — no separate upload step. Its decoded sprites are available for the elements panel to display. A missing sprite sheet WASM build or a corrupt sprite sheet shows a clear message instead of failing silently, without blocking the lifebar itself from loading.

## [0.3.0] - 2026-08-18

### Added

- Users can now load a lifebar by selecting or dropping the folder it's distributed in. If the folder contains exactly one lifebar file, it loads automatically; if it contains several, you're asked which one to load. Both MUGEN and Ikemen GO lifebar files are supported, malformed files show a clear error, and any section this app doesn't yet recognize is skipped with a warning instead of blocking the load.

## [0.2.0] - 2026-08-16

### Added

- The app now uses the shared OpenKakutou design system for its layout and styling, with a visible error message shown instead of a blank page if the design assets fail to load.

[Unreleased]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.20.0...HEAD
[0.20.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/openkakutou/lifebar-viewer-web/releases/tag/v0.2.0
