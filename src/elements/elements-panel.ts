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
import { detectSimulatableSlots } from "../simulation/simulated-values.ts";
import { renderSimulationOverlay } from "../simulation/simulation-overlay.ts";
import {
  type LifebarBridgeOptions,
  type SpritePixelResult,
  resolveSpritePixels as defaultResolveSpritePixels,
} from "../wasm/lifebar-bridge.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import {
  PREVIEW_CANVAS_HEIGHT,
  PREVIEW_CANVAS_WIDTH,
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

/**
 * Renders the elements panel + preview into `root`, replacing its previous
 * content. `document_ === null` (nothing loaded yet) renders nothing.
 * `spriteGroups === null` means no sprite sheet is loaded yet -- every
 * element stays listed and selectable, but the preview shows one shared
 * waiting message instead of per-element error placeholders (see the
 * module doc comment).
 */
export function renderElementsPanel(
  root: HTMLElement,
  document_: LifebarDocument | null,
  spriteGroups: SpriteGroup[] | null,
  sffBytes: Uint8Array | null,
  options: ElementsPanelOptions = {},
): void {
  root.replaceChildren();
  if (document_ === null) return;

  const panel = document.createElement("wuik-panel");
  panel.className = "elements-panel";

  // A shared Ikemen GO section (p1./p2.-prefixed entries) renders as two
  // elements; a classic per-player section renders as one, unchanged. See
  // .vibe/decisions/009-shared-section-per-player-split-and-malformed-state.md.
  const panelElements = document_.sections.flatMap((section, sectionIndex) =>
    computeSectionElementLayouts(section).map((layout) => ({
      layout,
      sectionIndex,
    })),
  );

  const heading = document.createElement("h3");
  heading.textContent = t("elements.heading", "Elements ({{count}})", {
    count: String(panelElements.length),
  });
  panel.appendChild(heading);

  if (document_.sections.length === 0) {
    const empty = document.createElement("p");
    empty.className = "elements-panel__empty";
    empty.textContent = t(
      "elements.empty",
      "This lifebar has no recognized elements.",
    );
    panel.appendChild(empty);
    root.appendChild(panel);
    return;
  }

  const selection = options.selection ?? { index: null };
  const resolvePixels =
    options.resolveSpritePixels ?? defaultResolveSpritePixels;
  const getContext2d = options.getContext2d ?? ((c) => c.getContext("2d"));
  const drawSprite = options.drawSprite ?? defaultDrawSprite;

  const body = document.createElement("div");
  body.className = "elements-panel__body";

  const list = document.createElement("div");
  list.className = "elements-panel__list";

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
  const simulatedValues = options.simulatedValues ?? {};
  const simulatableSlotsBySectionIndex = new Map(
    detectSimulatableSlots(document_).map((slot) => [slot.sectionIndex, slot]),
  );

  const buttons: HTMLButtonElement[] = [];
  const overlays: HTMLElement[] = [];

  function applySelection(): void {
    buttons.forEach((button, i) => {
      const selected = i === selection.index;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("is-selected", selected);
    });
    overlays.forEach((overlay, i) => {
      overlay.classList.toggle("is-selected", i === selection.index);
    });
  }

  function select(index: number): void {
    selection.index = index;
    applySelection();
  }

  panelElements.forEach((pe, i) => {
    const { layout, sectionIndex } = pe;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "elements-panel__item";
    button.setAttribute("aria-pressed", "false");
    button.textContent =
      layout.name || t("elements.unnamed", "(unnamed element)");
    button.addEventListener("click", () => select(i));
    list.appendChild(button);
    buttons.push(button);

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
      }
    }

    overlay.addEventListener("click", () => select(i));
    preview.appendChild(overlay);
    overlays.push(overlay);

    const slot = simulatableSlotsBySectionIndex.get(sectionIndex);
    const value = slot ? simulatedValues[slot.key] : undefined;
    if (slot && value !== undefined) {
      renderSimulationOverlay(preview, box, slot, value);
    }
  });

  if (spriteGroups === null) {
    const waiting = document.createElement("p");
    waiting.className = "elements-panel__waiting-message";
    waiting.textContent = t(
      "elements.waitingMessage",
      "Waiting for a sprite sheet to preview elements.",
    );
    preview.appendChild(waiting);
  }

  applySelection();

  body.append(list, preview);
  panel.appendChild(body);
  root.appendChild(panel);

  if (spriteGroups === null || sffBytes === null) return;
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
  if (requests.length === 0) return;

  const ctx = getContext2d(canvas);
  if (!ctx) return;

  resolvePixels(sffBytesNonNull, requests, null, options.bridgeOptions).then(
    (results) => {
      results.forEach((result, i) => {
        if (!result.ok) return;
        const { x, y } = targets[i];
        drawSprite(ctx, result.pixels, x, y, result.width, result.height);
      });
    },
  );
}
