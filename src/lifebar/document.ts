// The lifebar `.def`-style file's data model, kept deliberately generic and
// unevaluated for the sections this app recognizes — an ordered list of
// sections, each an ordered list of raw key/value entries — rather than
// typed fields for every known MUGEN/Ikemen GO key. This is the shape of the
// shared lifebar library's `document()` output (roadmap decision `046`, see
// .vibe/decisions/012-lifebar-read-through-shared-library-document.md). See
// .vibe/decisions/002-folder-only-input-and-warn-on-unrecognized-sections.md
// for why an *unrecognized* section is warned about and excluded here.

/** One `key = value` line within a section, in original casing, unevaluated. */
export interface LifebarEntry {
  key: string;
  value: string;
  /** 1-indexed source line this entry was read from. */
  line: number;
}

/** One `[Section Name]` block and the entries found inside it, in file order. */
export interface LifebarSection {
  name: string;
  entries: LifebarEntry[];
  /** 1-indexed source line the section's own header was read from. */
  line: number;
}

/**
 * A read lifebar file: every *recognized* section, in the order they
 * appeared. Sections whose name matches none of this app's known families
 * are excluded here and surfaced instead as a read warning.
 */
export interface LifebarDocument {
  sections: LifebarSection[];
}
