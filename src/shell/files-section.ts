import { t } from "../i18n/i18n.ts";
// The "Files" section: what the loaded lifebar is made of at file level --
// the lifebar file, the sprite sheet it was paired with (or why none was),
// the sections the viewer recognized and the ones it skipped. Static text
// and tags only: nothing here changes while the lifebar stays loaded, except
// the sprite sheet, which arrives after the lifebar itself.
import { describeSpriteSheetResult } from "../input/lifebar-folder-input-view.ts";
import type { SpriteSheetFolderResult } from "../input/sprite-sheet-folder-input.ts";
import type { LifebarDocument } from "../lifebar/document.ts";

/** Where the sprite sheet stands: still being read, or settled one way or another. */
export type SpriteSheetState =
  | { kind: "loading" }
  | { kind: "settled"; result: SpriteSheetFolderResult };

export interface FilesSectionInfo {
  fileName: string;
  document: LifebarDocument;
  warnings: string[];
  spriteSheet: SpriteSheetState;
}

// What `readLifebar` writes for a skipped section; anything else is shown as is.
const SKIPPED_SECTION_WARNING =
  /^line (\d+): unrecognized section "(.*)" skipped\.$/;

function panel(title: string): { panel: HTMLElement; body: HTMLElement } {
  const element = document.createElement("wuik-panel");
  const header = document.createElement("span");
  header.slot = "header";
  header.textContent = title;
  const body = document.createElement("div");
  body.className = "files-section__body";
  element.append(header, body);
  return { panel: element, body };
}

function tag(text: string): HTMLElement {
  const element = document.createElement("wuik-tag");
  element.textContent = text;
  return element;
}

function spriteSheetText(state: SpriteSheetState): string {
  if (state.kind === "loading") {
    return t("files.spriteLoading", "Reading the sprite sheet…");
  }
  return describeSpriteSheetResult(state.result);
}

function factRow(name: string, value: HTMLElement | string): HTMLElement {
  const row = document.createElement("div");
  row.className = "files-section__fact";
  const label = document.createElement("span");
  label.className = "files-section__fact-name";
  label.textContent = name;
  const content = document.createElement("span");
  if (typeof value === "string") {
    content.textContent = value;
  } else {
    content.appendChild(value);
  }
  row.append(label, content);
  return row;
}

function skippedRow(warning: string): HTMLElement {
  const item = document.createElement("li");
  const match = warning.match(SKIPPED_SECTION_WARNING);
  if (match === null) {
    item.textContent = warning;
    return item;
  }
  item.append(
    tag(t("elements.detail.line", "line {{line}}", { line: match[1] })),
    ` [${match[2]}]`,
  );
  return item;
}

/** Renders the section's panels into `root`, replacing its content; `null` (no lifebar yet) renders nothing. */
export function renderFilesSection(
  root: HTMLElement,
  info: FilesSectionInfo | null,
): void {
  root.replaceChildren();
  if (info === null) return;

  const files = panel(t("files.filesHeading", "Files"));
  files.body.append(
    factRow(t("files.lifebarFile", "Lifebar file"), tag(info.fileName)),
    factRow(
      t("files.spriteSheet", "Sprite sheet"),
      spriteSheetText(info.spriteSheet),
    ),
  );

  const recognized = panel(
    t("files.recognizedHeading", "Recognized sections ({{count}})", {
      count: String(info.document.sections.length),
    }),
  );
  const names = document.createElement("div");
  names.className = "files-section__tags";
  for (const section of info.document.sections) {
    names.appendChild(tag(section.name));
  }
  recognized.body.appendChild(names);

  root.append(files.panel, recognized.panel);

  if (info.warnings.length === 0) return;
  const skipped = panel(
    t("files.skippedHeading", "Skipped sections ({{count}})", {
      count: String(info.warnings.length),
    }),
  );
  const hint = document.createElement("p");
  hint.className = "files-section__hint";
  hint.textContent = t(
    "files.skippedHint",
    "The viewer does not draw these sections, so they are left out of the preview.",
  );
  const list = document.createElement("ul");
  list.className = "files-section__skipped";
  for (const warning of info.warnings) {
    list.appendChild(skippedRow(warning));
  }
  skipped.body.append(hint, list);
  root.appendChild(skipped.panel);
}
