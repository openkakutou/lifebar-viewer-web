---
date: 2026-12-16
status: accepted
---
# Lifebars are read through the shared `lifebar` library's `document()`, not parsed in-app

**Context:** Until now this app parsed the lifebar `.def`-style format itself (`src/lifebar/parse.ts`), per roadmap decision `009`. Roadmap decision `046` moved lifebar parsing to the shared `openkakutou/lifebar` Go library, published as a WebAssembly build (`lifebar.wasm` + `wasm_exec.js`, global `OpenKakutouLifebar`). The library implements Ikemen GO's reading rules, which this app must follow (compatibility MUST). Decision `002` still applies: an unrecognized section is warned about and excluded.

**Decision:** `src/wasm/lifebar-bridge.ts` loads the library (pinned in `.github/workflows/deploy-pages.yml`, assets in `public/wasm/lifebar/`, separate from `sff`'s) and exposes `readLifebarDocument`, which calls `OpenKakutouLifebar.document` (raw sections and entries with line numbers). `src/lifebar/read.ts` (`readLifebar`) keeps the sections whose name `isKnownSectionName` accepts and emits the existing warning `line N: unrecognized section "name" skipped.` for each other one. `parse.ts` is removed. A module-reported error becomes an `error` result; a failure to start the module rejects, and `lifebar-folder-input.ts` turns it into a `parse-error` carrying the message.

**Reason:** `document()` returns exactly the generic model this app already uses, so every consumer (elements panel, simulation, stores) is untouched. Over the 26 real and fixture lifebars checked, the old parser and the library's document filtered by `isKnownSectionName` gave identical sections, settings and unrecognized-section counts on 22; the rest differ only where the old parser was stricter than Ikemen GO (an unclosed `[` header line, a stray line without `=` inside a section — the library reads the latter as a key with an empty value), and those files now load as Ikemen GO reads them. The unrecognized-section count stays this app's own, from its known families, since the library does not know them.

**Rejected alternatives:**
- `load()`, the library's typed model: rewrites every consumer (layout, simulation, stores) for no gain in this app's scope.
- Keeping the own parser: duplicates a format reader that roadmap decision `046` centralizes, and leaves this viewer diverging from Ikemen GO where the library follows it.

Folder-only input and the warning on unrecognized sections remain as decided in `002`.
