// The elements panel + preview renderer (backlog item 004): lists every
// recognized element of a loaded lifebar and draws a live visual composite
// of them on a fixed-size canvas, using sprites resolved from an
// auto-loaded `.sff` sheet. Selecting an element in the list highlights its
// region via a DOM overlay -- see
// .vibe/decisions/004-element-layout-convention-and-placeholder-states.md
// for why highlighting is an overlay rather than a canvas redraw, and why
// an unresolved sprite reference, an element with no sprite layers at all,
// and "no sheet loaded yet" are three visually distinct states rather than
// one generic placeholder.
import { t } from "../i18n/i18n.ts";
import type { LifebarDocument } from "../lifebar/document.ts";
import {
  type SimulatableSlot,
  detectSimulatableSlots,
} from "../simulation/simulated-values.ts";
import { renderSimulationOverlay } from "../simulation/simulation-overlay.ts";
import { createViewportFit } from "../viewer/viewport-fit.ts";
import {
  type LifebarBridgeOptions,
  type SpritePixelResult,
  resolveSpritePixels as defaultResolveSpritePixels,
} from "../wasm/lifebar-bridge.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import { describeElement, renderElementDetail } from "./element-detail.ts";
import {
  PREVIEW_CANVAS_HEIGHT,
  PREVIEW_CANVAS_WIDTH,
  classifySectionPrefixShape,
  computeElementBox,
  computeSectionElementLayouts,
  layerPosition,
} from "./element-layout.ts";

/**
 * Draws one decoded sprite's pixels onto ctx at (x, y). The real,
 * browser-only implementation -- tests inject a stub instead, since jsdom
 * does not implement `HTMLCanvasElement.getContext("2d")` at all.
 */
export function defaultDrawSprite(
  ctx: CanvasRenderingContext2D,
  pixels: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  ctx.putImageData(
    new ImageData(new Uint8ClampedArray(pixels), width, height),
    x,
    y,
  );
}

/** Which element (by index into the document's sections) is currently selected. */
export interface ElementSelection {
  index: number | null;
}

export interface ElementsPanelOptions {
  /** Where the element list and the selected element's detail go. Omitted: beside the preview, inside `root`. */
  listRoot?: HTMLElement;
  /** The sprite sheet is still being read: the preview says so instead of saying none is loaded. */
  spriteSheetLoading?: boolean;
  /** Whether every element's outline shows over the preview (a selected element's always does). Defaults to true. */
  showOutlines?: boolean;
  /** Persists the current selection across re-renders (e.g. a sprite sheet finishing loading while an element is selected). A fresh, empty selection is used if omitted. */
  selection?: ElementSelection;
  /** Batch-decodes sprite pixels. Defaults to the real WASM bridge; injectable for testing. */
  resolveSpritePixels?: (
    sffBytes: Uint8Array,
    requests: readonly (readonly [number, number])[],
    overridePaletteBytes: Uint8Array | null,
    options?: LifebarBridgeOptions,
  ) => Promise<SpritePixelResult[]>;
  /** Forwarded to the default resolveSpritePixels; ignored if resolveSpritePixels is overridden. */
  bridgeOptions?: LifebarBridgeOptions;
  /** Gets the preview canvas's 2D context. Defaults to the real `canvas.getContext("2d")`; injectable for testing, since jsdom's own always returns null. */
  getContext2d?: (canvas: HTMLCanvasElement) => CanvasRenderingContext2D | null;
  /** Draws one decoded sprite's pixels. Defaults to the real canvas 2D draw; injectable for testing. */
  drawSprite?: (
    ctx: CanvasRenderingContext2D,
    pixels: Uint8Array,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => void;
  /**
   * Current simulated values (backlog item 005), keyed by `SimulatableSlot.key`.
   * A section with no entry here (its slot was never touched, or the
   * section isn't simulatable at all) gets no overlay — see
   * .vibe/decisions/005-simulation-values-shown-as-diagnostic-overlay-not-authentic-rendering.md.
   */
  simulatedValues?: Readonly<Record<string, number>>;
}

/** What the caller can change on a rendered panel without drawing it again. */
export interface ElementsPanelHandle {
  /** Shows or hides every element's outline over the preview; a selected element's stays. */
  setOutlines(show: boolean): void;
  /** Replaces the simulated values, redrawing only their overlays: the sprites are not decoded again. */
  setSimulatedValues(values: Readonly<Record<string, number>>): void;
  /** Stops watching the viewport's size. */
  destroy(): void;
}

const NO_OP_HANDLE: ElementsPanelHandle = {
  setOutlines: () => {},
  setSimulatedValues: () => {},
  destroy: () => {},
};

interface PanelElement {
  layout: ReturnType<typeof computeSectionElementLayouts>[number];
  sectionIndex: number;
  /** Set when the element is one player's half of a shared Ikemen GO section. */
  player: 1 | 2 | undefined;
}

function flattenElements(document_: LifebarDocument): PanelElement[] {
  return document_.sections.flatMap((section, sectionIndex) => {
    const layouts = computeSectionElementLayouts(section);
    const perPlayer = classifySectionPrefixShape(section).kind === "per-player";
    return layouts.map((layout, i): PanelElement => {
      if (perPlayer) {
        return { layout, sectionIndex, player: i === 0 ? 1 : 2 };
      }
      return { layout, sectionIndex, player: undefined };
    });
  });
}

function slotForElement(
  slots: readonly SimulatableSlot[],
  element: PanelElement,
): SimulatableSlot | undefined {
  const ofSection = slots.filter(
    (s) => s.sectionIndex === element.sectionIndex,
  );
  if (element.player === undefined) return ofSection[0];
  return ofSection.find((s) => s.player === element.player);
}

/**
 * Renders the elements panel into `root` (the preview) and `options.listRoot`
 * (the element list and the selected element's detail), replacing their
 * previous content. `document_ === null` (nothing loaded yet) renders
 * nothing. `spriteGroups === null` means no sprite sheet is loaded yet --
 * every element stays listed and selectable, but the preview shows one
 * shared waiting message instead of per-element error placeholders (see the
 * module doc comment).
 */
export function renderElementsPanel(
  root: HTMLElement,
  document_: LifebarDocument | null,
  spriteGroups: SpriteGroup[] | null,
  sffBytes: Uint8Array | null,
  options: ElementsPanelOptions = {},
): ElementsPanelHandle {
  root.replaceChildren();
  options.listRoot?.replaceChildren();
  if (document_ === null) return NO_OP_HANDLE;

  const panel = document.createElement("div");
  panel.className = "elements-panel";
  const listArea = options.listRoot ?? panel;

  const loadedDocument = document_;
  const panelElements = flattenElements(loadedDocument);

  if (document_.sections.length === 0) {
    const empty = document.createElement("p");
    empty.className = "elements-panel__empty";
    empty.textContent = t(
      "elements.empty",
      "This lifebar has no recognized elements.",
    );
    panel.appendChild(empty);
    root.appendChild(panel);
    if (options.listRoot) {
      const emptyList = empty.cloneNode(true);
      options.listRoot.appendChild(emptyList);
    }
    return NO_OP_HANDLE;
  }

  const selection = options.selection ?? { index: null };
  const resolvePixels =
    options.resolveSpritePixels ?? defaultResolveSpritePixels;
  const getContext2d = options.getContext2d ?? ((c) => c.getContext("2d"));
  const drawSprite = options.drawSprite ?? defaultDrawSprite;

  const viewport = document.createElement("wuik-viewport");
  viewport.className = "elements-panel__viewport";
  viewport.setAttribute(
    "label",
    t("elements.viewportLabel", "Lifebar preview, zoom and pan"),
  );

  const preview = document.createElement("div");
  preview.className = "elements-panel__preview";
  preview.style.width = `${PREVIEW_CANVAS_WIDTH}px`;
  preview.style.height = `${PREVIEW_CANVAS_HEIGHT}px`;

  const canvas = document.createElement("canvas");
  canvas.className = "elements-panel__canvas";
  canvas.width = PREVIEW_CANVAS_WIDTH;
  canvas.height = PREVIEW_CANVAS_HEIGHT;
  preview.appendChild(canvas);

  const layouts = panelElements.map((pe) => pe.layout);
  const boxResults = layouts.map((layout) =>
    computeElementBox(layout, spriteGroups),
  );
  const slots = detectSimulatableSlots(document_);

  const list = document.createElement("div");
  list.className = "elements-panel__list";
  const detail = document.createElement("div");
  detail.className = "elements-panel__detail";

  const rows: HTMLElement[] = [];
  const overlays: HTMLElement[] = [];

  function setOutlines(show: boolean): void {
    preview.classList.toggle("elements-panel__preview--quiet", !show);
  }
  setOutlines(options.showOutlines ?? true);

  function applySelection(): void {
    rows.forEach((row, i) => {
      row.toggleAttribute("selected", i === selection.index);
    });
    overlays.forEach((overlay, i) => {
      overlay.classList.toggle("is-selected", i === selection.index);
    });
    if (selection.index === null) {
      renderElementDetail(detail, null);
      return;
    }
    const { layout, sectionIndex } = panelElements[selection.index];
    renderElementDetail(
      detail,
      describeElement(
        layout,
        loadedDocument.sections[sectionIndex].line,
        spriteGroups,
      ),
    );
  }

  function select(index: number): void {
    selection.index = index;
    applySelection();
  }

  panelElements.forEach((pe, i) => {
    const { layout } = pe;
    const row = document.createElement("wuik-list-row");
    row.className = "elements-panel__item";
    const name = document.createElement("span");
    name.className = "elements-panel__item-name";
    name.textContent =
      layout.name || t("elements.unnamed", "(unnamed element)");
    row.appendChild(name);
    row.addEventListener("click", () => select(i));
    list.appendChild(row);
    rows.push(row);

    const { box, layerResolutions } = boxResults[i];
    const overlay = document.createElement("div");
    overlay.className = "elements-panel__overlay";
    overlay.style.left = `${box.x}px`;
    overlay.style.top = `${box.y}px`;
    overlay.style.width = `${box.width}px`;
    overlay.style.height = `${box.height}px`;

    if (layout.issue) {
      overlay.classList.add("elements-panel__overlay--malformed-prefix");
      overlay.title =
        layout.issue === "mixed-prefix"
          ? t(
              "elements.malformedMixedPrefixing",
              "Mixes p1./p2. prefixed and unprefixed entries; per-player layout can't be determined.",
            )
          : t(
              "elements.malformedOneSidedPrefixing",
              "Only one player's p1./p2. entries are present; per-player layout can't be determined.",
            );
      row.appendChild(statusTag(t("elements.statusMalformed", "malformed")));
    } else if (layerResolutions.length === 0) {
      overlay.classList.add("elements-panel__overlay--no-sprite");
      overlay.title = t(
        "elements.noSpriteLayers",
        "No sprite layers on this element.",
      );
    } else if (spriteGroups === null) {
      overlay.classList.add("elements-panel__overlay--waiting");
      overlay.title = t(
        "elements.waitingForSheet",
        "Load a sprite sheet to preview this element's sprites.",
      );
    } else {
      const badRefs = layerResolutions
        .filter(
          (r): r is { kind: "invalid"; raw: string } => r.kind === "invalid",
        )
        .map((r) => r.raw);
      if (badRefs.length > 0) {
        overlay.classList.add("elements-panel__overlay--unresolved");
        overlay.title = t(
          "elements.unresolvedSprite",
          "Sprite reference not found in the loaded sheet: {{refs}}",
          { refs: badRefs.join(", ") },
        );
        row.appendChild(
          statusTag(t("elements.statusNotFound", "sprite not found")),
        );
      }
    }

    overlay.addEventListener("click", () => select(i));
    preview.appendChild(overlay);
    overlays.push(overlay);
  });

  function drawSimulation(values: Readonly<Record<string, number>>): void {
    for (const old of preview.querySelectorAll(".simulation-overlay")) {
      old.remove();
    }
    panelElements.forEach((pe, i) => {
      const slot = slotForElement(slots, pe);
      if (slot === undefined) return;
      const value = values[slot.key];
      if (value === undefined) return;
      renderSimulationOverlay(preview, boxResults[i].box, slot, value);
    });
  }
  drawSimulation(options.simulatedValues ?? {});

  if (spriteGroups === null) {
    const waiting = document.createElement("p");
    waiting.className = "elements-panel__waiting-message";
    if (options.spriteSheetLoading) {
      waiting.textContent = t(
        "elements.loadingMessage",
        "Reading the sprite sheet…",
      );
    } else {
      waiting.textContent = t(
        "elements.waitingMessage",
        "No sprite sheet loaded: the preview shows only where each element sits.",
      );
    }
    panel.appendChild(waiting);
  }

  applySelection();

  // A sheet is loaded but not one element has a numbered `N.spr` layer: the
  // preview would be a black box with no word on why.
  const noLayersAnywhere = boxResults.every(
    (result) => result.layerResolutions.length === 0,
  );
  if (spriteGroups !== null && noLayersAnywhere) {
    const notice = document.createElement("p");
    notice.className = "elements-panel__notice";
    notice.textContent = t(
      "elements.noLayersNotice",
      "Nothing can be drawn: this lifebar's elements name their sprites in a way the viewer does not read yet (for example bg0.spr, mid.spr, front.spr), so only positions and values show.",
    );
    panel.appendChild(notice);
  }

  viewport.appendChild(preview);
  panel.appendChild(viewport);

  const heading = document.createElement("h3");
  heading.className = "elements-panel__heading";
  heading.textContent = t("elements.heading", "In this lifebar ({{count}})", {
    count: String(panelElements.length),
  });
  listArea.append(heading, list, detail);
  root.appendChild(panel);

  const fit = createViewportFit(viewport);
  fit.fit();
  const handle: ElementsPanelHandle = {
    setOutlines,
    setSimulatedValues: drawSimulation,
    destroy: () => fit.destroy(),
  };

  if (spriteGroups === null || sffBytes === null) return handle;
  const sffBytesNonNull = sffBytes;

  const requests: [number, number][] = [];
  const targets: { x: number; y: number }[] = [];
  layouts.forEach((layout, i) => {
    const { layerResolutions } = boxResults[i];
    layout.layers.forEach((layer, j) => {
      const resolution = layerResolutions[j];
      if (resolution.kind === "resolved") {
        requests.push([resolution.sprite.group, resolution.sprite.image]);
        targets.push(layerPosition(layout, layer));
      }
    });
  });
  if (requests.length === 0) return handle;

  const ctx = getContext2d(canvas);
  if (!ctx) return handle;

  resolvePixels(sffBytesNonNull, requests, null, options.bridgeOptions).then(
    (results) => {
      results.forEach((result, i) => {
        if (!result.ok) return;
        const { x, y } = targets[i];
        drawSprite(ctx, result.pixels, x, y, result.width, result.height);
      });
    },
  );
  return handle;
}

function statusTag(text: string): HTMLElement {
  const tag = document.createElement("wuik-tag");
  tag.slot = "end";
  tag.textContent = text;
  return tag;
}
