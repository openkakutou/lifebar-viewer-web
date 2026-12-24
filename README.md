# lifebar-viewer-web

A static web page to visualize and preview a [OpenKakutou](https://github.com/openkakutou) (MUGEN/Ikemen GO-compatible) lifebar: the health bar, power bar, combo counter, and round display UI a match uses, so a lifebar's construction can be checked without running a real match. It reads the lifebar format through the shared [`lifebar`](https://github.com/openkakutou/lifebar) library's WebAssembly module, which also decodes the sprite sheets it references.

<!-- vibe:begin:features -->
This project is in early-stage development. Available now:

- A styled app shell using the shared OpenKakutou design system, so every screen built from here on looks and behaves consistently with the org's other viewer/editor apps. If the app's visual styling fails to load, a clear error message is shown instead of a blank page.
- Load a lifebar by selecting or dropping the folder it's distributed in — both classic MUGEN and modern Ikemen GO lifebar files are supported, including Ikemen GO's simultaneous/turns/tag mode variants. If the folder has exactly one lifebar file it loads automatically; if it has several, you're asked which one to load. A lifebar file is read the way Ikemen GO reads it, so a file Ikemen GO accepts despite small flaws (a section header missing its closing `]`, a stray line inside a section) loads here too instead of being refused. A file that can't be read, or a lifebar reader that fails to start, shows a clear error, and any section this app doesn't yet recognize is skipped with a warning instead of blocking the load.
- The sprite sheet a loaded lifebar references is decoded automatically from the same folder, no extra step needed. A missing sprite sheet build or a corrupt sprite sheet shows a clear message without blocking the lifebar itself from loading.
- See the lifebar as a match draws it, large, on a canvas: the shared `lifebar` library composes what a match shows (bars with the part of life that trails after a hit, power and its levels, names, portraits, timer, rounds won, combo, guard, stun and red life when the file has them, and the round, fight, K.O., win and draw calls) and the page paints it. Real Ikemen GO lifebars (sprites, bitmap fonts, animations, a `localcoord` of any size) are drawn, not only their positions.
- Try its states beside the preview, each with an immediate answer: life of each side (a "Hit" button takes 20%, keeps the fighter in its hit reaction for a moment, and the trailing part waits for it as in a match), power and its levels, timer (or no time limit), round, rounds won with their kind, combo hits (its text, with the damage in percent, and its shakes), the [Action] messages (First attack, Counter hit, ...) sent for a side, the calls played from their start, guard, stun and red life, the team mode (one against one, simul 2 to 4, turns, tag) and the names. A lifebar opened for the first time already looks like the middle of a match. Portraits are a stand-in drawn by the viewer, said to be one.
- Save the picture shown as a PNG, at the lifebar's own size or the window's, with the dark ground or a transparent one.
- List what the lifebar is made of in the Elements section: selecting an element outlines it in the preview where it is really drawn and gives its line, its sprites and their size. What a file asks for that the viewer does not draw (rotated elements, TrueType fonts) is named in the Files section, with where, and by one discreet line in the preview.
- Available in English and French. A language switcher in the toolbar changes it instantly, with no page reload, and your choice is remembered the next time you open the app. A theme switch (dark or light, the system's at first) is remembered too.
<!-- vibe:end:features -->

<!-- vibe:begin:install -->
Requires [Node.js](https://nodejs.org/) `^20.19.0` or `>=22.12.0`.

```sh
npm install
```

Verify the install worked by running the test suite:

```sh
npm test
```

To update dependencies to their latest allowed versions:

```sh
npm update
```

Download a specific version of the shared `lifebar` library's WebAssembly build (needed to read a lifebar file and decode its sprite sheets):

```sh
npm run wasm:download:lifebar -- v0.17.0
```
<!-- vibe:end:install -->

<!-- vibe:begin:usage -->
Start a local dev server with hot reload:

```sh
npm run dev
```

Build the static site for production (output in `dist/`):

```sh
npm run build
```

Preview a production build locally:

```sh
npm run preview
```

Run the test suite:

```sh
npm test
```

Run the linter/formatter (auto-fixes issues in place):

```sh
npm run lint
```

Run the visual-regression suite (compares real rendered screenshots against committed baselines):

```sh
npm run test:visual
```
<!-- vibe:end:usage -->

<!-- vibe:begin:docs-index -->
- [docs/architecture.md](docs/architecture.md) — the app's modules and how loading a lifebar flows through them
- [docs/testing.md](docs/testing.md) — how the test suite is organized and run
<!-- vibe:end:docs-index -->
