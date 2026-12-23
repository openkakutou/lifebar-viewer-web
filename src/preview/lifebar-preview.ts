// The canvas that shows the lifebar as a match does: composes the library's
// draw list for the state of the controls, paints it at a whole scale of the
// 320 x 240 view and outlines the selected element where the list draws it.
// It draws only when the controls changed, the canvas was resized, the outline
// moved or an animation runs (see `frame-loop.ts`), and never while hidden.
import {
  composeLifebarView,
  readViewGlyph,
  resolveLoadedSprites,
} from "../wasm/lifebar-bridge.ts";
import {
  type DrawList,
  OP,
  type Rect,
  drawnBoundsOfSprites,
  parseDrawList,
} from "./draw-list.ts";
import { canvasFit, createFrameLoop } from "./frame-loop.ts";
import { type ListPainter, createListPainter } from "./list-painter.ts";
import {
  type CallName,
  type LifebarFeatures,
  type MatchControls,
  buildMatchState,
} from "./match-state.ts";
import { drawStandIn } from "./stand-in.ts";

/** How far into a call its frames are decoded ahead (5 s), tick by tick. */
const CALL_TICKS_PREPARED = 300;

/** What to outline: the sprites an element names, and the side of the view it is on. */
export interface Outline {
  sprites: ReadonlySet<string>;
  side: 0 | 1 | null;
}

export interface LifebarPreviewOptions {
  stage: HTMLElement;
  /** The library's handle of the opened lifebar. */
  view: number;
  /** The bytes of the lifebar's sheet, `null` when it has none. */
  sheet: Uint8Array | null;
  controls: MatchControls;
  features: LifebarFeatures;
  /** The side of the stand-in portraits, in their own pixels (see `standInSize`). */
  faceSize: number;
  /** Where the outlined element is drawn in the 320 x 240 view, `null` when it is not. */
  onOutline?(bounds: Rect | null): void;
  /** Whether the list draws no sprite or glyph of the lifebar (one the library finds nothing to compose in). */
  onBlank?(blank: boolean): void;
  /** What went wrong composing, `null` once it works again. */
  onProblem?(message: string | null): void;
}

export interface LifebarPreview {
  /** The controls changed: draw them now. */
  wake(): void;
  /** The clock the calls play by, in 1/60 s ticks. */
  currentTick(): number;
  /**
   * Decodes what a call is going to show before it is started: composes its
   * frames at the present tick (nothing the lifebar's meters count) and has
   * them decoded together, so playing it does not stop at each new sprite.
   */
  prepareCall(name: CallName): void;
  setOutline(outline: Outline | null): void;
  setVisible(visible: boolean): void;
  /** The lifebar's sheet changed: decode its sprites again. */
  reset(): void;
  destroy(): void;
}

export interface LifebarPreviewDeps {
  compose: typeof composeLifebarView;
  createPainter(
    view: number,
    sheet: Uint8Array | null,
    faceSize: number,
  ): ListPainter;
  getContext2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null;
  now(): number;
  requestFrame(callback: () => void): number;
  cancelFrame(handle: number): void;
  /** Tells when the stage changes size and when the canvas is on screen or not. */
  observe(
    stage: HTMLElement,
    canvas: HTMLCanvasElement,
    onResize: () => void,
    onVisible: (visible: boolean) => void,
  ): () => void;
}

function bake(
  pixels: Uint8Array,
  width: number,
  height: number,
): CanvasImageSource | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  const clamped = new Uint8ClampedArray(pixels);
  context.putImageData(new ImageData(clamped, width, height), 0, 0);
  return canvas;
}

function standIn(portrait: number, size: number): CanvasImageSource | null {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  drawStandIn(context, portrait, size);
  return canvas;
}

function defaultPainter(
  view: number,
  sheet: Uint8Array | null,
  faceSize: number,
): ListPainter {
  return createListPainter({
    resolveSprites: (requests) => {
      if (sheet === null) {
        return requests.map(() => ({
          ok: false as const,
          error: "the lifebar has no sprite sheet",
        }));
      }
      return resolveLoadedSprites(sheet, requests);
    },
    glyph: (font, bank, codepoint) =>
      readViewGlyph(view, font, bank, codepoint),
    face: (portrait) => standIn(portrait, faceSize),
    bake,
    onAssetError: (message) => console.warn(message),
  });
}

function defaultObserve(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  onResize: () => void,
  onVisible: (visible: boolean) => void,
): () => void {
  const stops: (() => void)[] = [];
  if (typeof ResizeObserver === "function") {
    const resize = new ResizeObserver(onResize);
    resize.observe(stage);
    stops.push(() => resize.disconnect());
  }
  if (typeof IntersectionObserver === "function") {
    const intersect = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last !== undefined) onVisible(last.isIntersecting);
    });
    intersect.observe(canvas);
    stops.push(() => intersect.disconnect());
  }
  const onVisibility = (): void => onVisible(!document.hidden);
  document.addEventListener("visibilitychange", onVisibility);
  stops.push(() =>
    document.removeEventListener("visibilitychange", onVisibility),
  );
  return () => {
    for (const stop of stops) stop();
  };
}

const defaultDeps: LifebarPreviewDeps = {
  compose: composeLifebarView,
  createPainter: defaultPainter,
  getContext2d: (canvas) => canvas.getContext("2d"),
  now: () => performance.now(),
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (handle) => cancelAnimationFrame(handle),
  observe: defaultObserve,
};

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === null || b === null) return a === b;
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

export function createLifebarPreview(
  options: LifebarPreviewOptions,
  deps: LifebarPreviewDeps = defaultDeps,
): LifebarPreview {
  const canvas = document.createElement("canvas");
  canvas.className = "lifebar-preview__canvas";
  options.stage.appendChild(canvas);
  const ctx = deps.getContext2d(canvas);
  const painter = deps.createPainter(
    options.view,
    options.sheet,
    options.faceSize,
  );

  let scale = 1;
  let lastList = "";
  let list: DrawList | null = null;
  let outline: Outline | null = null;
  let reportedBounds: Rect | null = null;
  let reportedProblem: string | null = null;
  let repaint = true;
  let reportedBlank: boolean | null = null;
  const preparedCalls = new Set<string>();

  function fit(): void {
    const room = options.stage.getBoundingClientRect();
    const next = canvasFit(
      room.width,
      room.height,
      window.devicePixelRatio || 1,
    );
    scale = next.scale;
    canvas.width = next.width;
    canvas.height = next.height;
    canvas.style.width = `${next.cssWidth}px`;
    canvas.style.height = `${next.cssHeight}px`;
    repaint = true;
  }

  function problem(message: string | null): void {
    if (message === reportedProblem) return;
    reportedProblem = message;
    options.onProblem?.(message);
  }

  function drawOutline(bounds: Rect): void {
    if (ctx === null) return;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.setLineDash([]);
    // Two strokes, a light one under a vivid one, so it reads on any art.
    ctx.lineWidth = 3 / scale;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
    ctx.lineWidth = 1.5 / scale;
    ctx.strokeStyle = "#ff2d95";
    ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
    ctx.restore();
  }

  function reportBlank(): void {
    if (list === null) return;
    // A lifebar's own picture is its sheet's sprites and its fonts' glyphs: a face is the
    // stand-in's, and a built-in text is the viewer's, so neither makes a lifebar.
    const blank = !list.ops.some(
      (op) => op[0] === OP.SPRITE || op[0] === OP.GLYPH,
    );
    if (blank === reportedBlank) return;
    reportedBlank = blank;
    options.onBlank?.(blank);
  }

  function boundsOfOutline(): Rect | null {
    if (outline === null || list === null) return null;
    return drawnBoundsOfSprites(list, outline.sprites, outline.side);
  }

  /** Tells the page where the outlined element is drawn, when that changed. */
  function reportOutline(): Rect | null {
    const bounds = boundsOfOutline();
    if (!sameRect(bounds, reportedBounds)) {
      reportedBounds = bounds;
      options.onOutline?.(bounds);
    }
    return bounds;
  }

  function step(tick: number): "changed" | "same" {
    const state = JSON.stringify(
      buildMatchState(
        options.controls,
        options.features,
        tick,
        options.faceSize,
      ),
    );
    const composed = deps.compose(options.view, state, tick);
    if (!composed.ok) {
      problem(composed.error);
      return "same";
    }
    problem(null);
    const listChanged = composed.list !== lastList;
    if (listChanged) {
      const parsed = parseDrawList(composed.list);
      if (!parsed.ok) {
        problem(parsed.error);
        return "same";
      }
      lastList = composed.list;
      list = parsed.list;
    }
    reportBlank();
    const bounds = reportOutline();
    if (!listChanged && !repaint) return "same";
    repaint = false;
    if (ctx === null || list === null) return "changed";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    painter.paint(ctx, list, scale);
    if (bounds !== null) drawOutline(bounds);
    return "changed";
  }

  function prepareCall(name: CallName): void {
    // What a call shows depends on its kind, the round (round call) and the winning side (win call).
    const key = `${name}:${options.controls.round}:${options.controls.winner}`;
    if (preparedCalls.has(key)) return;
    preparedCalls.add(key);
    const tick = loop.tick();
    const lists: DrawList[] = [];
    for (let elapsed = 0; elapsed <= CALL_TICKS_PREPARED; elapsed += 1) {
      const state = buildMatchState(
        { ...options.controls, call: { name, startTick: tick - elapsed } },
        options.features,
        tick,
        options.faceSize,
      );
      const composed = deps.compose(options.view, JSON.stringify(state), tick);
      if (!composed.ok) return;
      const parsed = parseDrawList(composed.list);
      if (parsed.ok) lists.push(parsed.list);
    }
    painter.preload(lists);
  }

  const loop = createFrameLoop({
    now: deps.now,
    requestFrame: deps.requestFrame,
    cancelFrame: deps.cancelFrame,
    step,
  });

  const stopObserving = deps.observe(
    options.stage,
    canvas,
    () => {
      fit();
      loop.wake();
    },
    (visible) => loop.setVisible(visible),
  );
  fit();
  if (ctx === null) problem("the browser gave no canvas to draw on");

  return {
    wake: () => loop.wake(),
    currentTick: () => loop.tick(),
    prepareCall,
    setOutline(next) {
      outline = next;
      repaint = true;
      reportOutline();
      loop.wake();
    },
    setVisible: (visible) => loop.setVisible(visible),
    reset() {
      painter.reset();
      repaint = true;
    },
    destroy() {
      loop.destroy();
      stopObserving();
      canvas.remove();
    },
  };
}
