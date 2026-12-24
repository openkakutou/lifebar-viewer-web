---
status: done
---
# Shortcuts, a larger preview and web-ui-kit 0.28

## Description
The lifebar viewer has no keyboard shortcuts, unlike the other apps, and its preview is 794 px wide in a 1440 px window. Take web-ui-kit 0.28 and lifebar v0.17.0.

## Acceptance Criteria
- [x] Hit, message and export have keys, shown in a panel and rebindable
- [x] The preview is larger at 1440, 1024 and 390 px
- [x] The visual tests fail from 2 pixels in 10,000; the accessibility tree of every section is kept as a test

## Result (2026-12-24)
v0.16.0: 1 and 2 hit, 3 and 4 send the chosen message, S saves the PNG, rebindable; the preview is 848 px wide at 1440 (794 before), 572 at 1024 (492), 348 at 390 (332). Strict visual tests and the accessibility tree as tests. Left: the Preview still takes 36 presses of Tab.
