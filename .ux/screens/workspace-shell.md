---
slug: workspace-shell
title: Workspace shell
status: implemented
source: [src/shell/workspace-shell.ts, src/shell/theme.ts, src/style.css]
---

# Workspace shell

## Purpose
The frame for the rest of the session: names the lifebar, offers "Open another lifebar…", the theme and the language, and switches between Preview, Elements and Files without the page ever scrolling.

## Layout
`wuik-app-shell` at `100dvh`. Toolbar (one wrapping row): app name and version (the version dropped under 640px), the lifebar's file name (bold, ellipsis, full name as `title`), on the right "Open another lifebar…" (secondary `wuik-button`), the theme switch (`wuik-theme-switch compact`: the system's theme at first, then the choice, remembered under `lifebar-viewer-web-theme`) and the language switcher. Below: a vertical `wuik-tabs` of three `wuik-tab-panel`s; under 640px the list is a strip above the content, scrolling sideways inside itself. Every section opens with a `wuik-section-header` (name, one sentence of help, actions). Panels are `wuik-panel`, never nested. Hidden sections stay mounted: a selection, the values and the preview's zoom survive a switch.

## Interactions
| Element | Action | Result |
|---|---|---|
| Section tab | Click, Enter, Space | Section shown, focus on its heading |
| Section tab | Arrow keys, Home, End | Next or previous section shown, focus stays on the list |
| "Open another lifebar…" | Click | `wuik-dialog` with the folder input, rendered fresh each time; a successful load closes it and starts over (selection, values and sprite sheet reset); anything else leaves the workspace untouched |
| Theme switch | Click, Enter, Space | Dark or light at once, remembered |
| Language switcher | Select | All texts retranslate in place, tab labels included |

## Accessibility
Toolbar has `role="banner"`. Tab labels are retranslated by rewriting the kit's rendered tab buttons' text (the kit has no relabel API).
