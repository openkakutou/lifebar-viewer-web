# lifebar-viewer-web

A static web page to visualize and preview a [OpenKakutou](https://github.com/openkakutou) (MUGEN/Ikemen GO-compatible) lifebar: the health bar, power bar, combo counter, and round display UI a match uses, so a lifebar's construction can be checked without running a real match. It reads the lifebar format through the shared [`lifebar`](https://github.com/openkakutou/lifebar) library's WebAssembly module, and decodes referenced sprite sheets through the [`sff`](https://github.com/openkakutou/sff) one.

<!-- vibe:begin:features -->
This project is in early-stage development. Available now:

- A styled app shell using the shared OpenKakutou design system, so every screen built from here on looks and behaves consistently with the org's other viewer/editor apps. If the app's visual styling fails to load, a clear error message is shown instead of a blank page.
- Load a lifebar by selecting or dropping the folder it's distributed in — both classic MUGEN and modern Ikemen GO lifebar files are supported, including Ikemen GO's simultaneous/turns/tag mode variants. If the folder has exactly one lifebar file it loads automatically; if it has several, you're asked which one to load. A lifebar file is read the way Ikemen GO reads it, so a file Ikemen GO accepts despite small flaws (a section header missing its closing `]`, a stray line inside a section) loads here too instead of being refused. A file that can't be read, or a lifebar reader that fails to start, shows a clear error, and any section this app doesn't yet recognize is skipped with a warning instead of blocking the load.
- The sprite sheet a loaded lifebar references is decoded automatically from the same folder, no extra step needed. A missing sprite sheet build or a corrupt sprite sheet shows a clear message without blocking the lifebar itself from loading.
- See a live preview of every recognized element (life bar, power bar, face, name, win icons, match wins, round time, round display, combo): each one is listed, drawn at its real configured position using the resolved sprite sheet, and selecting it highlights exactly where it sits in the preview. An element that needs a sprite sheet not loaded yet, or that references a sprite the loaded sheet doesn't have, is clearly marked instead of showing a broken image, and a lifebar with no recognized elements shows a clear message instead of an empty panel. A modern Ikemen GO section holding both players' data together (life bar, power bar, face, name, win icons, and their simultaneous/turns/tag mode variants) is shown as two separate, independently selectable and positioned elements — one per player; if its per-player data is incomplete or inconsistent, it's shown as one clearly flagged element instead of a guessed or wrong layout.
- Simulate life, power, and combo count values with sliders (paired with numeric inputs for precise entry) to see how the loaded lifebar's elements react, without a real match running. A slider only appears for a value the loaded lifebar actually defines, and an out-of-range or invalid entry clamps to a valid value instead of showing a broken state.
- Available in English and French. A language switcher in the toolbar changes it instantly, with no page reload, and your choice is remembered the next time you open the app.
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

Download a specific version of the `sff` library's WebAssembly build (needed to decode a lifebar's sprite sheet):

```sh
npm run wasm:download -- v0.8.0
```

Download a specific version of the shared `lifebar` library's WebAssembly build (needed to read a lifebar file):

```sh
npm run wasm:download:lifebar -- v0.9.0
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
