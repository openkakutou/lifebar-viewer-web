---
status: done
---
# Export the preview as an image

## Description
Lifebar authors want to share or compare how a lifebar looks at given values. Add export of the current preview (with simulated values) to PNG.

## Acceptance Criteria
- [x] Download PNG of the current preview at 1x and 2x
- [x] Export reflects selected mode variant and simulated values
- [x] Failure shows a clear message

## Result (2026-12-24)
v0.15.0: the preview is saved as a PNG, at the lifebar's size or the window's, on its ground or transparent (blends that rely on the ground then look different). With it: lifebar 0.16.0, the action messages and a hit reaction among the states, web-ui-kit 0.26.
