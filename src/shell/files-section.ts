import { t } from "../i18n/i18n.ts";
// The "Files" section: what the loaded lifebar is made of at file level --
// the lifebar file, the sprite sheet it was paired with (or why none was),
// the sections the viewer recognized and the ones it skipped. Static text
// and tags only: nothing here changes while the lifebar stays loaded, except
// the sprite sheet, which arrives after the lifebar itself.
import { describeSpriteSheetResult } from "../input/lifebar-folder-input-view.ts";
import type { SpriteSheetFolderResult } from "../input/sprite-sheet-folder-input.ts";
import type { LifebarDocument } from "../lifebar/document.ts";
import type { Unsupported, UnsupportedKind } from "../preview/unsupported.ts";
import type { ViewFileProblem } from "../wasm/lifebar-bridge.ts";

/** Where the sprite sheet stands: still being read, or settled one way or another. */
export type SpriteSheetState =
  | { kind: "loading" }
  | { kind: "settled"; result: SpriteSheetFolderResult };

/** What opening the lifebar for the preview came to. */
export interface ViewReport {
  /** Why the library could not open the lifebar, `null` when it did. */
  error: string | null;
  /** The sheet the preview draws from. */
  sheet: string | null;
  problems: ViewFileProblem[];
  /** Files of the folder that could not be read. */
  unreadable: string[];
  unsupported: Unsupported[];
}

export interface FilesSectionInfo {
  fileName: string;
  document: LifebarDocument;
  warnings: string[];
  spriteSheet: SpriteSheetState;
  /** `null` until the library has answered. */
  view: ViewReport | null;
}

/** How many places of a kind the list names before "and N more". */
const PLACES_SHOWN = 5;

function kindLabel(kind: UnsupportedKind): string {
  switch (kind) {
    case "tint":
      return t("files.unsupported.tint", "Tints (palette effects)");
    case "slant":
      return t("files.unsupported.slant", "Slanted or turned elements");
    case "blend":
      return t("files.unsupported.blend", "Blends (transparency, additive)");
    case "truetype":
      return t("files.unsupported.truetype", "TrueType fonts");
  }
}

/** Sounds are not played by the viewer: a sound file the lifebar names but the folder lacks is not worth a line. */
function isSoundProblem(problem: ViewFileProblem): boolean {
  return problem.name.toLowerCase().endsWith(".snd");
}

function unsupportedRow(item: Unsupported): HTMLElement {
  const row = document.createElement("li");
  const title = document.createElement("strong");
  title.textContent = `${kindLabel(item.kind)} (${item.count})`;
  const places = item.where
    .slice(0, PLACES_SHOWN)
    .map((place) =>
      t("files.unsupported.place", "[{{section}}] line {{line}}", {
        section: place.section,
        line: String(place.line),
      }),
    )
    .join(", ");
  const more = item.where.length - PLACES_SHOWN;
  const text = document.createElement("span");
  if (more > 0) {
    text.textContent = ` ${places} ${t("files.unsupported.more", "and {{count}} more", { count: String(more) })}`;
  } else {
    text.textContent = ` ${places}`;
  }
  row.append(title, text);
  return row;
}

function viewPanels(view: ViewReport): HTMLElement[] {
  const preview = panel(t("files.previewHeading", "Preview"));
  preview.panel.classList.add("files-section__view");
  if (view.error !== null) {
    preview.body.appendChild(
      factRow(
        t("files.viewError", "The library could not open this lifebar"),
        view.error,
      ),
    );
    return [preview.panel];
  }
  if (view.sheet !== null) {
    preview.body.appendChild(
      factRow(t("files.viewSheet", "Sheet drawn"), tag(view.sheet)),
    );
  }
  const problems = view.problems.filter((p) => !isSoundProblem(p));
  const missing = [
    ...problems.map((p) => `${p.name}: ${p.error}`),
    ...view.unreadable.map((path) =>
      t("files.unreadable", "{{path}}: could not be read", { path }),
    ),
  ];
  if (missing.length > 0) {
    const hint = document.createElement("p");
    hint.className = "files-section__hint";
    hint.textContent = t(
      "files.viewProblems",
      "Files the lifebar names that the preview could not load:",
    );
    const list = document.createElement("ul");
    list.className = "files-section__skipped";
    for (const line of missing) {
      const item = document.createElement("li");
      item.textContent = line;
      list.appendChild(item);
    }
    preview.body.append(hint, list);
  }
  const panels = [preview.panel];

  if (view.unsupported.length > 0) {
    const unsupported = panel(
      t("files.unsupportedHeading", "Asked for, not drawn by the viewer"),
    );
    unsupported.panel.classList.add("files-section__unsupported");
    const hint = document.createElement("p");
    hint.className = "files-section__hint";
    hint.textContent = t(
      "files.unsupportedHint",
      "The lifebar asks for these; the preview draws the lifebar without them.",
    );
    const list = document.createElement("ul");
    list.className = "files-section__skipped";
    for (const item of view.unsupported) list.appendChild(unsupportedRow(item));
    unsupported.body.append(hint, list);
    panels.push(unsupported.panel);
  }
  return panels;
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

  root.append(files.panel);
  if (info.view !== null) root.append(...viewPanels(info.view));
  root.append(recognized.panel);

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
