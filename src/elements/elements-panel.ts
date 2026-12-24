// The Elements section: the list of what the lifebar is made of and, beside
// it, the selected element -- its line in the file, each sprite it names with
// the result of looking it up in the sprite sheet, and where the preview
// really draws it. The preview outlines the selected element; this panel only
// says so and gives the numbers.
import { attachListNavigation } from "@openkakutou/web-ui-kit";
import { t } from "../i18n/i18n.ts";
import type { LifebarDocument } from "../lifebar/document.ts";
import type { Rect } from "../preview/draw-list.ts";
import type { TeamMode } from "../preview/match-state.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import {
  type LifebarElement,
  elementShownInMode,
  listElements,
} from "./lifebar-elements.ts";

/** The selected row, shared so it survives the panel being rendered again. */
export interface ElementSelection {
  index: number | null;
}

export interface ElementsPanelOptions {
  document: LifebarDocument | null;
  /** `null` while no sprite sheet is loaded. */
  spriteGroups: SpriteGroup[] | null;
  /** The team mode the preview is in: a section of another mode is not drawn. */
  mode: TeamMode;
  selection: ElementSelection;
  /** Told which element is selected, `null` for none. */
  onSelect(element: LifebarElement | null): void;
}

export interface ElementsPanelHandle {
  /** Where the preview draws the selected element in its 320 x 240 view, `null` if it does not. */
  setDrawn(bounds: Rect | null): void;
  setMode(mode: TeamMode): void;
}

const NO_OP_HANDLE: ElementsPanelHandle = {
  setDrawn: () => {},
  setMode: () => {},
};

function tag(text: string): HTMLElement {
  const element = document.createElement("wuik-tag");
  element.textContent = text;
  return element;
}

function playerLabel(player: number): string {
  return t("controls.player", "Player {{n}}", { n: String(player) });
}

function modeName(mode: NonNullable<LifebarElement["mode"]>): string {
  switch (mode) {
    case "simul":
      return t("controls.mode.simul", "Simul");
    case "turns":
      return t("controls.mode.turns", "Turns");
    case "tag":
      return t("controls.mode.tag", "Tag");
  }
}

function findSprite(
  groups: SpriteGroup[],
  group: number,
  image: number,
): SpriteGroup["sprites"][number] | undefined {
  return groups
    .find((g) => g.index === group)
    ?.sprites.find((s) => s.image === image);
}

function spriteLine(
  groups: SpriteGroup[] | null,
  group: number,
  image: number,
  key: string,
): string {
  const vars = { ref: `${group}, ${image}`, key };
  if (groups === null) {
    return t(
      "elements.detail.spriteNoSheet",
      "{{key}}: sprite {{ref}} (no sprite sheet loaded)",
      vars,
    );
  }
  const sprite = findSprite(groups, group, image);
  if (sprite === undefined) {
    return t(
      "elements.detail.spriteMissing",
      "{{key}}: sprite {{ref}} is not in the sprite sheet",
      vars,
    );
  }
  return t(
    "elements.detail.spriteFound",
    "{{key}}: sprite {{ref}} ({{width}} × {{height}})",
    { ...vars, width: String(sprite.width), height: String(sprite.height) },
  );
}

function drawnText(
  element: LifebarElement,
  mode: TeamMode,
  drawn: Rect | null,
): string {
  if (!elementShownInMode(element, mode) && element.mode !== null) {
    return t(
      "elements.detail.otherMode",
      "Drawn only in the {{mode}} mode: choose it in the team options to see it.",
      { mode: modeName(element.mode) },
    );
  }
  if (element.sprites.length === 0) {
    return t(
      "elements.detail.noSprite",
      "This element names no sprite of its own (text or animation), so it has no outline.",
    );
  }
  if (drawn === null) {
    return t("elements.detail.notDrawn", "Not drawn in this state.");
  }
  return t(
    "elements.detail.drawnAt",
    "Drawn at {{x}}, {{y}}, {{w}} × {{h}} (in the 320 × 240 view).",
    {
      x: String(Math.round(drawn.x * 10) / 10),
      y: String(Math.round(drawn.y * 10) / 10),
      w: String(Math.round(drawn.w * 10) / 10),
      h: String(Math.round(drawn.h * 10) / 10),
    },
  );
}

function renderDetail(
  detail: HTMLElement,
  element: LifebarElement | null,
  groups: SpriteGroup[] | null,
  mode: TeamMode,
  drawn: Rect | null,
): void {
  detail.replaceChildren();
  if (element === null) {
    const hint = document.createElement("p");
    hint.className = "elements-panel__hint";
    hint.textContent = t(
      "elements.detail.select",
      "Select an element to see what it is made of.",
    );
    detail.appendChild(hint);
    return;
  }
  const heading = document.createElement("h3");
  heading.textContent = element.name;
  const tags = document.createElement("div");
  tags.className = "elements-panel__tags";
  tags.appendChild(
    tag(
      t("elements.detail.line", "line {{line}}", {
        line: String(element.line),
      }),
    ),
  );
  if (element.player !== null)
    tags.appendChild(tag(playerLabel(element.player)));

  const where = document.createElement("p");
  where.className = "elements-panel__where";
  where.textContent = drawnText(element, mode, drawn);

  const sprites = document.createElement("ul");
  sprites.className = "elements-panel__sprites";
  for (const sprite of element.sprites) {
    const item = document.createElement("li");
    item.textContent = spriteLine(
      groups,
      sprite.group,
      sprite.image,
      sprite.key,
    );
    sprites.appendChild(item);
  }
  detail.append(heading, tags, where, sprites);
}

/** Renders the list and the detail into `root`, replacing its content. */
export function renderElementsPanel(
  root: HTMLElement,
  options: ElementsPanelOptions,
): ElementsPanelHandle {
  root.replaceChildren();
  if (options.document === null) return NO_OP_HANDLE;

  const elements = listElements(options.document);
  if (elements.length === 0) {
    const empty = document.createElement("p");
    empty.className = "elements-panel__hint";
    empty.textContent = t(
      "elements.empty",
      "This lifebar has no recognized elements.",
    );
    root.appendChild(empty);
    return NO_OP_HANDLE;
  }

  const list = document.createElement("div");
  list.className = "elements-panel__list";
  const heading = document.createElement("h3");
  heading.textContent = t("elements.heading", "In this lifebar ({{count}})", {
    count: String(elements.length),
  });
  const rows = document.createElement("div");
  rows.className = "elements-panel__rows";
  list.append(heading, rows);
  const detail = document.createElement("div");
  detail.className = "elements-panel__detail";
  root.append(list, detail);

  let mode = options.mode;
  let drawn: Rect | null = null;
  const rowElements: HTMLElement[] = [];

  function selected(): LifebarElement | null {
    const index = options.selection.index;
    if (index === null) return null;
    return elements[index] ?? null;
  }

  function showDetail(): void {
    renderDetail(detail, selected(), options.spriteGroups, mode, drawn);
  }

  function markRows(): void {
    rowElements.forEach((row, i) => {
      row.toggleAttribute("selected", i === options.selection.index);
    });
  }

  elements.forEach((element, index) => {
    const row = document.createElement("wuik-list-row");
    row.className = "elements-panel__item";
    row.setAttribute("role", "option");
    const name = document.createElement("span");
    name.className = "elements-panel__item-name";
    name.textContent = element.name;
    row.appendChild(name);
    if (element.player !== null)
      row.appendChild(tag(playerLabel(element.player)));
    const select = (): void => {
      options.selection.index = index;
      drawn = null;
      markRows();
      showDetail();
      options.onSelect(element);
    };
    row.addEventListener("click", select);
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      select();
    });
    rows.appendChild(row);
    rowElements.push(row);
  });
  // One stop of the Tab key for the whole list: arrows, Home, End and typing a
  // name move between the rows (the selected one is where Tab lands).
  attachListNavigation(rows, {
    preferredRow: () => rowElements[options.selection.index ?? -1] ?? null,
  });
  rows.setAttribute("role", "listbox");
  rows.setAttribute(
    "aria-label",
    t("elements.listLabel", "Elements of the lifebar"),
  );

  markRows();
  showDetail();

  return {
    setDrawn(bounds) {
      drawn = bounds;
      showDetail();
    },
    setMode(next) {
      mode = next;
      showDetail();
    },
  };
}
