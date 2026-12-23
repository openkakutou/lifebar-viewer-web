// Paints the draw list of the lifebar library on a canvas context, as the
// game's own painter of the same list does (`game/src/rendering/lifebar-painter.ts`):
// the list only places things; the pixels of a sprite, a glyph or a face are
// asked for the first time an op needs them, baked into an image and kept. An
// asset that cannot be had is reported once, drawn as nothing and never asked
// for again. Sprites and glyphs belong to a lifebar: `reset` drops them.
import type { SpritePixelResult } from "../wasm/lifebar-bridge.ts";
import { type DrawList, OP } from "./draw-list.ts";

/** The built-in font's cell is 6 x 7 view pixels (the library's `BuiltInGlyphWidth`). */
const BUILT_IN_FONT = "7px monospace";

export interface ListPainterDeps {
  /** The pixels of `[group, image]` sprites of the lifebar's sheet, in order. */
  resolveSprites(
    requests: readonly (readonly [number, number])[],
  ): SpritePixelResult[];
  glyph(font: number, bank: number, codepoint: number): SpritePixelResult;
  /** The portrait's image (a stand-in), or null when there is none. */
  face(portrait: number): CanvasImageSource | null;
  /** Turns decoded RGBA pixels into something a context draws; null when it cannot. */
  bake(
    pixels: Uint8Array,
    width: number,
    height: number,
  ): CanvasImageSource | null;
  /** Told once about each sprite or glyph that could not be had. */
  onAssetError(message: string): void;
}

export interface ListPainter {
  /** Paints `list` over what the context shows, the 320 x 240 view scaled by `scale`. */
  paint(ctx: CanvasRenderingContext2D, list: DrawList, scale: number): void;
  /**
   * Decodes, in one call, the sprites of several lists before they are
   * painted: decoding a sprite sends the whole sheet to the library each time,
   * so what an animation is going to show is asked for together.
   */
  preload(lists: readonly DrawList[]): void;
  /** Forgets every sprite and glyph: the lifebar changed. */
  reset(): void;
}

/** An image of a cache; null once the asset failed (reported, not retried). */
type Cache = Map<number, CanvasImageSource | null>;

// Numeric keys keep the per-frame lookups free of string building.
function spriteKey(group: number, image: number): number {
  return group * 65536 + image;
}

function glyphKey(font: number, bank: number, codepoint: number): number {
  return (font * 256 + bank) * 2097152 + codepoint;
}

function drawImage(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  flip: number,
): void {
  if (image === null || image === undefined) return;
  if (flip === 0) {
    ctx.drawImage(image, x, y, w, h);
    return;
  }
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  ctx.drawImage(image, 0, 0, w, h);
  ctx.restore();
}

export function createListPainter(deps: ListPainterDeps): ListPainter {
  const sprites: Cache = new Map();
  const glyphs: Cache = new Map();
  const faces: Cache = new Map();

  function store(
    cache: Cache,
    key: number,
    what: string,
    result: SpritePixelResult,
  ): void {
    if (!result.ok) {
      cache.set(key, null);
      deps.onAssetError(`Could not load the ${what}: ${result.error}`);
      return;
    }
    const image = deps.bake(result.pixels, result.width, result.height);
    cache.set(key, image);
    if (image === null) deps.onAssetError(`Could not draw the ${what}`);
  }

  /** Decodes, in one call, the sprites of the lists that are not cached or tried yet. */
  function loadSprites(lists: readonly DrawList[]): void {
    const missing: [number, number][] = [];
    for (const list of lists) {
      for (const op of list.ops) {
        if (op[0] !== OP.SPRITE) continue;
        const key = spriteKey(op[1], op[2]);
        if (sprites.has(key)) continue;
        sprites.set(key, null);
        missing.push([op[1], op[2]]);
      }
    }
    if (missing.length === 0) return;
    const results = deps.resolveSprites(missing);
    missing.forEach(([group, image], index) => {
      const result = results[index] ?? {
        ok: false as const,
        error: "no answer",
      };
      store(
        sprites,
        spriteKey(group, image),
        `sprite ${group},${image}`,
        result,
      );
    });
  }

  function glyphImage(
    font: number,
    bank: number,
    codepoint: number,
  ): CanvasImageSource | null {
    const key = glyphKey(font, bank, codepoint);
    if (!glyphs.has(key)) {
      store(
        glyphs,
        key,
        `glyph ${codepoint} of font ${font}`,
        deps.glyph(font, bank, codepoint),
      );
    }
    return glyphs.get(key) ?? null;
  }

  function faceImage(portrait: number): CanvasImageSource | null {
    if (!faces.has(portrait)) faces.set(portrait, deps.face(portrait));
    return faces.get(portrait) ?? null;
  }

  function drawOps(ctx: CanvasRenderingContext2D, list: DrawList): void {
    let clipped = false;
    for (const op of list.ops) {
      switch (op[0]) {
        case OP.SPRITE:
          drawImage(
            ctx,
            sprites.get(spriteKey(op[1], op[2])),
            op[3],
            op[4],
            op[5],
            op[6],
            op[7],
          );
          break;
        case OP.FACE:
          drawImage(ctx, faceImage(op[1]), op[2], op[3], op[4], op[5], op[6]);
          break;
        case OP.GLYPH:
          drawImage(
            ctx,
            glyphImage(op[1], op[2], op[3]),
            op[4],
            op[5],
            op[6],
            op[7],
            0,
          );
          break;
        case OP.TEXT:
          ctx.fillText(list.texts[op[1]], op[2], op[3]);
          break;
        case OP.CLIP:
          if (clipped) ctx.restore();
          ctx.save();
          ctx.beginPath();
          ctx.rect(op[1], op[2], op[3], op[4]);
          ctx.clip();
          clipped = true;
          break;
        case OP.NO_CLIP:
          if (clipped) ctx.restore();
          clipped = false;
          break;
        default:
          // A code a later version of the library adds: skipped (decision 006).
          break;
      }
    }
    if (clipped) ctx.restore();
  }

  return {
    paint(ctx, list, scale) {
      loadSprites([list]);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.font = BUILT_IN_FONT;
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "top";
      drawOps(ctx, list);
    },
    preload(lists) {
      loadSprites(lists);
      for (const list of lists) {
        for (const op of list.ops) {
          if (op[0] === OP.GLYPH) glyphImage(op[1], op[2], op[3]);
        }
      }
    },
    reset() {
      sprites.clear();
      glyphs.clear();
      faces.clear();
    },
  };
}
