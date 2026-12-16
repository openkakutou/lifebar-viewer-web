# Module: lifebar
**Role:** The lifebar `.def`-style format itself — a generic, unevaluated data model, and the reader that turns a file's bytes into it through the shared `lifebar` WASM library (roadmap decision 046, `.vibe/decisions/012`), keeping the recognized section families and warning about the rest.
**Files:** `src/lifebar/document.ts`, `src/lifebar/known-sections.ts`, `src/lifebar/read.ts`
**Exports:** `LifebarEntry`, `LifebarSection`, `LifebarDocument`, `readLifebar(bytes, options?): Promise<LifebarReadResult>`, `LifebarReadResult`, `isKnownSectionName(name): boolean`
**Depends on:** `modules/wasm.md` (`readLifebarDocument`)
