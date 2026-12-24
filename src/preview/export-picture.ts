// The picture the preview exports: which sizes it is offered at, what the file
// is called and how it is handed to the browser to save.

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 240;

/** A size a picture can be exported at: the view's 320 x 240 pixels times a whole `scale`. */
export interface PictureSize {
  /** `lifebar`: the lifebar's own coordinates; `window`: as the preview is on screen now. */
  id: "lifebar" | "window";
  scale: number;
  width: number;
  height: number;
}

/**
 * How many pixels a pixel of the 320 wide view takes to be as wide as the
 * lifebar's own coordinates (`[Info] localcoord`: 640 wide is twice the view),
 * whole and at least 1.
 */
export function lifebarScale(localcoordWidth: number): number {
  const scale = Math.round(localcoordWidth / VIEW_WIDTH);
  if (!(scale >= 1)) return 1;
  return scale;
}

function sizeOf(id: PictureSize["id"], scale: number): PictureSize {
  return { id, scale, width: VIEW_WIDTH * scale, height: VIEW_HEIGHT * scale };
}

/** The sizes offered: the lifebar's own, then the window's when it is another. */
export function pictureSizes(
  localcoordWidth: number,
  windowScale: number,
): PictureSize[] {
  const own = lifebarScale(localcoordWidth);
  const sizes = [sizeOf("lifebar", own)];
  if (windowScale !== own) sizes.push(sizeOf("window", windowScale));
  return sizes;
}

/** `fight-640x480.png`, `-transparent` when the ground is left out. */
export function pictureFileName(
  lifebarFile: string,
  size: { width: number; height: number },
  transparent: boolean,
): string {
  const base = lifebarFile.replace(/\.[^./\\]+$/, "").trim();
  const name = base === "" ? "picture" : base;
  const suffix = transparent ? "-transparent" : "";
  return `${name}-${size.width}x${size.height}${suffix}.png`;
}

export interface SaveDeps {
  link: HTMLAnchorElement;
  url: { create(blob: Blob): string; revoke(address: string): void };
}

const defaultSaveDeps = (): SaveDeps => ({
  link: document.createElement("a"),
  url: {
    create: (blob) => URL.createObjectURL(blob),
    revoke: (address) => URL.revokeObjectURL(address),
  },
});

/** Has the browser save `blob` as `name`: a click on a link to it. */
export function saveBlob(
  blob: Blob,
  name: string,
  deps: SaveDeps = defaultSaveDeps(),
): void {
  const address = deps.url.create(blob);
  deps.link.href = address;
  deps.link.download = name;
  deps.link.click();
  deps.url.revoke(address);
}
