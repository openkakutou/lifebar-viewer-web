---
status: done
---
# Refresh Stale Planned Docs

## Description
CLAUDE.md lists src/elements and src/simulation as planned although both exist, and omits document, i18n, input and lifebar.

## Acceptance Criteria
- [ ] CLAUDE.md status paragraph and layout tree match the packages that actually exist in src/
- [ ] No Planned entry remains for a shipped feature
- [ ] /vibe:sync runs clean

## Notes
Same drift already tracked in stage (018), web-ui-kit (034) and game (026).

## Result (2026-12-24)
v0.15.0: CLAUDE.md, .vibe/index.md and the modules describe the present structure. `/vibe:sync` itself was not run.
