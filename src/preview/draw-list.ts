// The draw list the lifebar library composes (`view.List.AppendJSON`, its
// decision 006): ops in paint order, each an array starting with its code.
// Sprites and glyphs are asked for by number, never carried as pixels.

/** The op codes of the list. A painter skips a code it does not know. */
export const OP = {
  SPRITE: 0,
  FACE: 1,
  GLYPH: 2,
  TEXT: 3,
  CLIP: 4,
  NO_CLIP: 5,
  /** A tint holds for the sprites and glyphs up to the op that lifts it (decision 007 of the library). */
  TINT: 6,
  NO_TINT: 7,
  /** A blend: type 1 add, 2 subtract, 3 subtract the grey then add; source and destination 0..255. */
  BLEND: 8,
  NO_BLEND: 9,
  /** A box covered by a colour at an opacity (the round's fade): x, y, w, h, r, g, b, alpha 0..255. */
  FILL: 11,
  /** A bar's shift sprite, drawn under the blend in force. */
  SHIFT: 10,
} as const;

/** One op: its code, then its fields (see `view/wire.go` in the library). */
export type DrawOp = readonly number[];

export interface DrawList {
  ops: DrawOp[];
  /** The strings of the built-in font, by the index a text op holds. */
  texts: string[];
}

export type ParsedDrawList =
  | { ok: true; list: DrawList }
  | { ok: false; error: string };

/** Reads the library's JSON of a list; a text that is not one is a typed error. */
export function parseDrawList(json: string): ParsedDrawList {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `the draw list is not JSON: ${message}` };
  }
  const candidate = value as { ops?: unknown; texts?: unknown } | null;
  if (
    candidate === null ||
    !Array.isArray(candidate.ops) ||
    !Array.isArray(candidate.texts)
  ) {
    return { ok: false, error: "the draw list has no ops and texts" };
  }
  return {
    ok: true,
    list: {
      ops: candidate.ops as DrawOp[],
      texts: candidate.texts as string[],
    },
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function intersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right <= x || bottom <= y) return null;
  return { x, y, w: right - x, h: bottom - y };
}

/** The transform that turns a sprite, in the order of a canvas's `transform`: a point x, y goes to a*x + c*y + e, b*x + d*y + f. */
export type Turn = readonly [number, number, number, number, number, number];

/** The turn a sprite op ends with, after its slant (`view/wire.go` in the library); `null` for a sprite that is not turned. */
export function turnOf(op: DrawOp): Turn | null {
  if (op.length < 16) return null;
  return [op[10], op[11], op[12], op[13], op[14], op[15]];
}

/** The upright box that holds `box` once turned. */
export function turnedBox(box: Rect, turn: Turn): Rect {
  const [a, b, c, d, e, f] = turn;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const x of [box.x, box.x + box.w]) {
    for (const y of [box.y, box.y + box.h]) {
      xs.push(a * x + c * y + e);
      ys.push(b * x + d * y + f);
    }
  }
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return {
    x: left,
    y: top,
    w: Math.max(...xs) - left,
    h: Math.max(...ys) - top,
  };
}

/** The box a sprite op is drawn in, once turned. */
function spriteBox(op: DrawOp): Rect {
  const box = { x: op[3], y: op[4], w: op[5], h: op[6] };
  const turn = turnOf(op);
  if (turn === null) return box;
  return turnedBox(box, turn);
}

/** The view's width: the middle of it tells which side an op is on. */
const VIEW_WIDTH = 320;

/**
 * Where the sprites named in `refs` ("group,image") really land in the view:
 * the union of the boxes of the ops that draw them, each cut to the clip in
 * force. `side` keeps the ops whose box centre is in the left (0) or right
 * (1) half of the view, for an element of one player; `null` keeps them all.
 * `null` when none of them is drawn.
 */
export function drawnBoundsOfSprites(
  list: DrawList,
  refs: ReadonlySet<string>,
  side: 0 | 1 | null = null,
): Rect | null {
  let clip: Rect | null = null;
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const op of list.ops) {
    if (op[0] === OP.CLIP) {
      clip = { x: op[1], y: op[2], w: op[3], h: op[4] };
      continue;
    }
    if (op[0] === OP.NO_CLIP) {
      clip = null;
      continue;
    }
    if (
      (op[0] !== OP.SPRITE && op[0] !== OP.SHIFT) ||
      !refs.has(`${op[1]},${op[2]}`)
    )
      continue;
    let box: Rect | null = spriteBox(op);
    if (clip !== null) box = intersection(box, clip);
    if (box === null) continue;
    const centre = box.x + box.w / 2;
    if (side === 0 && centre >= VIEW_WIDTH / 2) continue;
    if (side === 1 && centre < VIEW_WIDTH / 2) continue;
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.w);
    bottom = Math.max(bottom, box.y + box.h);
  }
  if (right === Number.NEGATIVE_INFINITY) return null;
  return { x: left, y: top, w: right - left, h: bottom - top };
}
