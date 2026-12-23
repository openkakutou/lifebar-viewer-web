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
`wuik-panel`s stacked, the section scrolling as a whole: "Files" (lifebar file as a tag; the sprite sheet sentence: paired, none found, several found, read or parse error, or still being read); "Preview" (the sheet the library draws from, the files the lifebar names that could not be loaded, or why the library could not open it; a missing sound file is not listed, the viewer plays none); "Asked for, not drawn by the viewer" (only when there is something: tints, slanted or turned elements, blends, TrueType fonts, each with its count and the first places, `[Section] line N`, then "and N more"); "Recognized sections (N)" (one tag each); and, only when there are some, "Skipped sections (N)" with a line each and a sentence saying they are left out of the preview.
