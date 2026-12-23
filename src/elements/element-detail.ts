// What one recognized element is made of: where its section sits in the
// file, its anchor point and each sprite layer with the outcome of looking
// its sprite up in the loaded sheet. Shown beside the element list so a
// lifebar's construction can be read without opening the `.def` file.
import { t } from "../i18n/i18n.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import {
  type ElementLayout,
  type Point,
  type SectionPrefixIssue,
  computeElementBox,
} from "./element-layout.ts";

export interface LayerDescription {
  index: number;
  offset: Point;
  /** The `group, image` the layer names, or null when the entry is not such a pair. */
  reference: string | null;
  status: "found" | "not-found" | "no-sheet";
  /** Only for a `found` layer: the real size of the sprite. */
  size?: { width: number; height: number };
}

export interface ElementDescription {
  name: string;
  /** The line of the section's `[header]` in the lifebar file. */
  line: number;
  origin: Point;
  issue?: SectionPrefixIssue;
  layers: LayerDescription[];
}

function layerReference(
  layout: ElementLayout,
  layerIndex: number,
): string | null {
  const ref = layout.layers[layerIndex].spriteRef;
  if (ref === null) return null;
  return `${ref.group}, ${ref.image}`;
}

/** Describes `layout`, resolving its sprites against `spriteGroups` (null = no sheet loaded). */
export function describeElement(
  layout: ElementLayout,
  line: number,
  spriteGroups: SpriteGroup[] | null,
): ElementDescription {
  const { layerResolutions } = computeElementBox(layout, spriteGroups);
  const layers = layout.layers.map((layer, i): LayerDescription => {
    const base = {
      index: layer.index,
      offset: layer.offset,
      reference: layerReference(layout, i),
    };
    const resolution = layerResolutions[i];
    if (resolution.kind === "resolved") {
      return {
        ...base,
        status: "found",
        size: {
          width: resolution.sprite.width,
          height: resolution.sprite.height,
        },
      };
    }
    if (resolution.kind === "no-sheet") {
      return { ...base, status: "no-sheet" };
    }
    return { ...base, status: "not-found" };
  });
  return {
    name: layout.name,
    line,
    origin: layout.origin,
    issue: layout.issue,
    layers,
  };
}

function layerText(layer: LayerDescription): string {
  const vars = {
    index: String(layer.index),
    x: String(layer.offset.x),
    y: String(layer.offset.y),
    ref: layer.reference ?? "",
  };
  if (layer.reference === null) {
    return t(
      "elements.detail.layerMalformed",
      "Layer {{index}}: sprite reference is not a group, image pair, at offset {{x}}, {{y}}",
      vars,
    );
  }
  if (layer.status === "no-sheet") {
    return t(
      "elements.detail.layerNoSheet",
      "Layer {{index}}: sprite {{ref}} (no sprite sheet loaded), at offset {{x}}, {{y}}",
      vars,
    );
  }
  if (layer.status === "not-found") {
    return t(
      "elements.detail.layerNotFound",
      "Layer {{index}}: sprite {{ref}} not found in the sprite sheet, at offset {{x}}, {{y}}",
      vars,
    );
  }
  const size = layer.size ?? { width: 0, height: 0 };
  return t(
    "elements.detail.layerFound",
    "Layer {{index}}: sprite {{ref}} ({{width}} × {{height}}) at offset {{x}}, {{y}}",
    { ...vars, width: String(size.width), height: String(size.height) },
  );
}

function issueText(issue: SectionPrefixIssue): string {
  if (issue === "mixed-prefix") {
    return t(
      "elements.malformedMixedPrefixing",
      "Mixes p1./p2. prefixed and unprefixed entries; per-player layout can't be determined.",
    );
  }
  return t(
    "elements.malformedOneSidedPrefixing",
    "Only one player's p1./p2. entries are present; per-player layout can't be determined.",
  );
}

function tag(text: string): HTMLElement {
  const element = document.createElement("wuik-tag");
  element.textContent = text;
  return element;
}

/** Renders `description` into `root`, replacing its previous content; `null` asks the user to select an element. */
export function renderElementDetail(
  root: HTMLElement,
  description: ElementDescription | null,
): void {
  root.replaceChildren();

  if (description === null) {
    const hint = document.createElement("p");
    hint.className = "element-detail__hint";
    hint.textContent = t(
      "elements.detail.select",
      "Select an element to see what it is made of.",
    );
    root.appendChild(hint);
    return;
  }

  const heading = document.createElement("h3");
  heading.className = "element-detail__name";
  heading.textContent = description.name;
  root.appendChild(heading);

  const tags = document.createElement("div");
  tags.className = "element-detail__tags";
  tags.append(
    tag(
      t("elements.detail.line", "line {{line}}", {
        line: String(description.line),
      }),
    ),
    tag(
      t("elements.detail.position", "pos {{x}}, {{y}}", {
        x: String(description.origin.x),
        y: String(description.origin.y),
      }),
    ),
  );
  root.appendChild(tags);

  if (description.issue) {
    const issue = document.createElement("p");
    issue.textContent = issueText(description.issue);
    root.appendChild(issue);
    return;
  }

  if (description.layers.length === 0) {
    const none = document.createElement("p");
    none.textContent = t(
      "elements.noSpriteLayers",
      "No sprite layers on this element.",
    );
    root.appendChild(none);
    return;
  }

  const list = document.createElement("ul");
  list.className = "element-detail__layers";
  for (const layer of description.layers) {
    const item = document.createElement("li");
    item.textContent = layerText(layer);
    list.appendChild(item);
  }
  root.appendChild(list);
}
