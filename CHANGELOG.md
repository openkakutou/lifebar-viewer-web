# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- A first screen that says what the viewer does, with one drop zone for the lifebar folder, instead of a bare file picker.
- Once a lifebar is loaded, the viewer has three sections: Preview, Elements and Files. The Preview takes the whole window, can be zoomed and moved, and the values to try sit beside it. Elements shows, for the element you select, its line in the file, its position and each sprite layer. Files shows the lifebar file, its sprite sheet and the sections that were read or skipped, with their lines.
- Life and power can now be tried on lifebars that use the plain `[Lifebar]` and `[Powerbar]` sections, as Ikemen GO's own lifebar does, not only on the old `P1 Life Bar` names.
- A switch, "Outline elements", shows the outline of every element over the preview; it is off by default, and the selected element is always outlined.
- The preview now says why it is empty: the sprite sheet is being read, there is none, or no element names its sprites in a way the viewer reads.

### Changed

- Moved to web-ui-kit 0.24. The folder picker, the choice between several `.def` files, the buttons and the element list use the kit's own components, and the number field next to each slider is gone, since the slider already shows its value.
- A folder that holds several `.def` files (fonts, menus, a character select screen) now loads its `fight.def` straight away instead of asking which file is the lifebar. The question is asked only when no single `fight.def` stands out.
- The whole viewer now stays inside the window instead of scrolling the page.
- Moving a value no longer decodes the sprites again.

### Fixed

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

[Unreleased]: https://github.com/openkakutou/lifebar-viewer-web/compare/v0.12.0...HEAD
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
