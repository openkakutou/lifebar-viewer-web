---
slug: files-section
title: Files section
status: implemented
source: [src/shell/files-section.ts]
---

# Files section

## Purpose
Check the lifebar at file level: which file, which sprite sheet, which sections were read or skipped.

## Layout
Three `wuik-panel`s stacked, the section scrolling as a whole: "Files" (lifebar file as a tag; the sprite sheet sentence: paired, none found, several found, read or parse error, or still being read), "Recognized sections (N)" (one tag each), and, only when there are some, "Skipped sections (N)" with a line each (tag "line N" and the section name) and a sentence saying they are left out of the preview.
