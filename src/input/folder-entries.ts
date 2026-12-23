// A file gathered from a selected folder, plus its path relative to the
// folder the user picked. `<wuik-file-drop-zone directory>` hands the app
// every file of a picked or dropped folder (walking a dropped one itself),
// each with its path, and `gatheredFilesFrom` (lifebar-folder-input-view.ts)
// pairs them into this shape.

/** A gathered file plus its path relative to the folder the user picked. */
export interface GatheredFile {
  file: File;
  relativePath: string;
}
