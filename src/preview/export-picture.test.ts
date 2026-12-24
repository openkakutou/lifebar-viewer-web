import { describe, expect, it, vi } from "vitest";
import {
  lifebarScale,
  pictureFileName,
  pictureSizes,
  saveBlob,
} from "./export-picture.ts";

describe("lifebarScale", () => {
  it("is how many times the 320 wide view the lifebar's own coordinates are, whole, at least 1", () => {
    expect(lifebarScale(320)).toBe(1);
    expect(lifebarScale(640)).toBe(2);
    expect(lifebarScale(1280)).toBe(4);
    expect(lifebarScale(1000)).toBe(3);
    expect(lifebarScale(100)).toBe(1);
  });

  it("falls back to 1 for a width that is not a number", () => {
    expect(lifebarScale(Number.NaN)).toBe(1);
    expect(lifebarScale(0)).toBe(1);
  });
});

describe("pictureSizes", () => {
  it("offers the lifebar's own size and the window's, in the 4:3 pixels of the view", () => {
    expect(pictureSizes(640, 3)).toEqual([
      { id: "lifebar", scale: 2, width: 640, height: 480 },
      { id: "window", scale: 3, width: 960, height: 720 },
    ]);
  });

  it("offers one size when the two are the same", () => {
    expect(pictureSizes(640, 2)).toEqual([
      { id: "lifebar", scale: 2, width: 640, height: 480 },
    ]);
  });
});

describe("pictureFileName", () => {
  it("is the lifebar's name without its extension, the size, and .png", () => {
    expect(
      pictureFileName("fight.def", { width: 640, height: 480 }, false),
    ).toBe("fight-640x480.png");
  });

  it("says when the background is transparent, and keeps a name without an extension", () => {
    expect(
      pictureFileName("My lifebar", { width: 320, height: 240 }, true),
    ).toBe("My lifebar-320x240-transparent.png");
  });

  it("names a lifebar without a name picture", () => {
    expect(pictureFileName("", { width: 320, height: 240 }, false)).toBe(
      "picture-320x240.png",
    );
  });
});

describe("saveBlob", () => {
  it("clicks a link to the picture with the file name, then lets the address go", () => {
    const click = vi.fn();
    const link = {
      href: "",
      download: "",
      click,
    } as unknown as HTMLAnchorElement;
    const url = { create: vi.fn(() => "blob:x"), revoke: vi.fn() };

    saveBlob(new Blob(["x"]), "a.png", { link, url });

    expect(link.href).toBe("blob:x");
    expect(link.download).toBe("a.png");
    expect(click).toHaveBeenCalledTimes(1);
    expect(url.revoke).toHaveBeenCalledWith("blob:x");
  });
});
