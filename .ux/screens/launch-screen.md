---
slug: launch-screen
title: Launch screen
status: implemented
source: [src/shell/launch-screen.ts, src/input/lifebar-folder-input-view.ts]
---

# Launch screen

## Purpose
Load the first lifebar of the session: a first-time user learns what the app does and picks a folder.

## Layout
Full frame, one column of 36rem at most, centred; the frame scrolls, never the page. The language switcher sits in the top-right corner. From top to bottom: the app name (`h1`) and one sentence on what it does; a `wuik-file-drop-zone directory` (prompt, "…or drag and drop" hint, the kit's own "Choose a folder" action); the status line; one line per section of the viewer, in the words of the section list.

## States
| State | Trigger | What the user sees | Primary action |
|---|---|---|---|
| Empty | First paint | Zone with prompt and action | Choose or drop a folder |
| Reading | Folder given | Zone disabled, status "Reading…" | Wait |
| Several `.def`, none a single `fight.def` | Folder like a menu pack | A card: "Which file is the lifebar?", a `wuik-radio-group` (the `fight.def` files first) and a primary "Load selected file", disabled until one is chosen | Choose a file |
| Error | No `.def`, unreadable or unparsable file | Zone in its error look, the detail in the status line, ghost "Choose a different folder" | Choose another folder |
| Success | Lifebar read | The workspace replaces this screen; the sprite sheet is read in the background (the preview says so) | — |

## Content
In `src/i18n/en.json` / `fr.json`, keys `launchScreen.*` and `input.*`.

## Accessibility
Heading is the page's `h1`. The zone is the one tab stop (Enter or Space opens the chooser). The status is a polite live region.
