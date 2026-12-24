---
status: todo
---
# Screenpack size reading shared with the editor

## Description
src/preview/screenpack.ts is a copy of the editor's. It reads [Info] localcoord of a system.def: Ikemen-format knowledge that belongs in the lifebar library. The two apps' preview and state-control files also drift (100 to 260 lines apart per file).

## Acceptance Criteria
- [ ] The library exposes the size reading as a WASM call and both apps use it\n- [ ] The shared preview code is shared, not copied

## Notes
Found on 2026-12-24 by building a small lifebar with the editor alone and opening it in the real Ikemen GO.
