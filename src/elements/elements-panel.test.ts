import { afterEach, describe, expect, it, vi } from "vitest";
import { initAppI18n } from "../i18n/i18n.ts";
import type { LifebarDocument } from "../lifebar/document.ts";
import type { SpritePixelResult } from "../wasm/lifebar-bridge.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import {
  PREVIEW_CANVAS_HEIGHT,
  PREVIEW_CANVAS_WIDTH,
} from "./element-layout.ts";
import { renderElementsPanel } from "./elements-panel.ts";

function doc(sections: LifebarDocument["sections"]): LifebarDocument {
  return { sections };
}

function spriteGroups(): SpriteGroup[] {
  return [
    {
      index: 9000,
      sprites: [
        {
          group: 9000,
          image: 0,
          width: 50,
          height: 20,
          axisX: 0,
          axisY: 0,
          palette: 0,
        },
      ],
    },
  ];
}

function items(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll(".elements-panel__item"));
}

function itemNames(root: HTMLElement): (string | null)[] {
  return items(root).map(
    (item) =>
      item.querySelector(".elements-panel__item-name")?.textContent ?? null,
  );
}

function overlays(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll(".elements-panel__overlay"));
}

// A fake, non-null 2D context: jsdom's real getContext("2d") always returns
// null, so a test that needs to observe draw calls injects this instead of
// relying on a real canvas -- the same seam sprite-browser.ts's own
// drawPixels injection point provides in the sibling `lifebar-editor` repo.
const fakeCtx = {} as CanvasRenderingContext2D;

describe("renderElementsPanel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders nothing when no lifebar document is loaded", () => {
    const root = document.createElement("div");
    renderElementsPanel(root, null, null, null);
    expect(root.children.length).toBe(0);
  });

  it("shows an empty-state message for a lifebar with zero recognized elements", () => {
    const root = document.createElement("div");
    renderElementsPanel(root, doc([]), null, null);
    expect(root.textContent).toMatch(/no recognized elements/i);
    expect(root.querySelector(".elements-panel__overlay")).toBeNull();
  });

  it("lists every recognized element", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        { name: "P1 Life Bar", entries: [], line: 1 },
        { name: "P1 Power Bar", entries: [], line: 2 },
      ]),
      null,
      null,
    );
    const names = itemNames(root);
    expect(names).toEqual(["P1 Life Bar", "P1 Power Bar"]);
  });

  it("sizes the preview to the fixed canvas resolution", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
      null,
      null,
    );
    const canvas = root.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas.width).toBe(PREVIEW_CANVAS_WIDTH);
    expect(canvas.height).toBe(PREVIEW_CANVAS_HEIGHT);
  });

  it("positions each element's overlay at its computed box", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [
            { key: "pos", value: "10, 20", line: 1 },
            { key: "0.spr", value: "9000, 0", line: 2 },
          ],
          line: 0,
        },
      ]),
      spriteGroups(),
      new Uint8Array(),
      // This test only cares about overlay positioning, not pixel decoding
      // -- stubbed so it never touches the real WASM bridge or jsdom's own
      // unimplemented canvas 2D context.
      { resolveSpritePixels: async () => [], getContext2d: () => null },
    );
    const overlay = overlays(root)[0];
    expect(overlay.style.left).toBe("10px");
    expect(overlay.style.top).toBe("20px");
    expect(overlay.style.width).toBe("50px");
    expect(overlay.style.height).toBe("20px");
  });

  it("selecting an element's list item highlights its overlay", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        { name: "P1 Life Bar", entries: [], line: 1 },
        { name: "P1 Power Bar", entries: [], line: 2 },
      ]),
      null,
      null,
    );
    items(root)[1].click();

    expect(overlays(root)[0].classList.contains("is-selected")).toBe(false);
    expect(overlays(root)[1].classList.contains("is-selected")).toBe(true);
    expect(items(root)[1].hasAttribute("selected")).toBe(true);
    expect(items(root)[0].hasAttribute("selected")).toBe(false);
  });

  it("flags an element with no sprite layers as 'no sprite by design', not an error", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([{ name: "P1 Name", entries: [], line: 1 }]),
      spriteGroups(),
      new Uint8Array(),
    );
    const overlay = overlays(root)[0];
    expect(
      overlay.classList.contains("elements-panel__overlay--no-sprite"),
    ).toBe(true);
    expect(
      overlay.classList.contains("elements-panel__overlay--unresolved"),
    ).toBe(false);
    expect(overlay.title).toMatch(/no sprite/i);
  });

  it("flags an element with an unresolvable sprite reference as an error, naming the bad reference", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 99", line: 1 }],
          line: 0,
        },
      ]),
      spriteGroups(),
      new Uint8Array(),
    );
    const overlay = overlays(root)[0];
    expect(
      overlay.classList.contains("elements-panel__overlay--unresolved"),
    ).toBe(true);
    expect(overlay.title).toContain("9000, 99");
  });

  it("shows a single waiting message, not per-layer errors, when no sheet is loaded yet", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 0,
        },
        {
          name: "P1 Power Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 0,
        },
      ]),
      null,
      null,
    );
    expect(
      root.querySelectorAll(".elements-panel__waiting-message"),
    ).toHaveLength(1);
    expect(
      root.querySelectorAll(".elements-panel__overlay--unresolved"),
    ).toHaveLength(0);
    for (const overlay of overlays(root)) {
      expect(
        overlay.classList.contains("elements-panel__overlay--waiting"),
      ).toBe(true);
    }
  });

  it("says the sprite sheet is being read, not missing, while it loads", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
      null,
      null,
      { spriteSheetLoading: true },
    );

    expect(
      root.querySelector(".elements-panel__waiting-message")?.textContent,
    ).toBe("Reading the sprite sheet…");
  });

  it("says nothing can be drawn when a sheet is loaded but no element names a sprite the viewer reads", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Lifebar",
          entries: [{ key: "p1.bg0.spr", value: "9000, 0", line: 1 }],
          line: 1,
        },
      ]),
      spriteGroups(),
      new Uint8Array([1]),
    );

    expect(
      root.querySelector(".elements-panel__notice")?.textContent,
    ).toContain("bg0.spr");
    expect(root.querySelector(".elements-panel__waiting-message")).toBeNull();
  });

  it("shows no such notice when a sprite layer resolves", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 1,
        },
      ]),
      spriteGroups(),
      new Uint8Array([1]),
      { resolveSpritePixels: async () => [], getContext2d: () => null },
    );

    expect(root.querySelector(".elements-panel__notice")).toBeNull();
  });

  it("keeps every element selectable while no sheet is loaded yet", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 0,
        },
      ]),
      null,
      null,
    );
    items(root)[0].click();
    expect(overlays(root)[0].classList.contains("is-selected")).toBe(true);
  });

  it("batch-decodes and draws every resolved layer's pixels once", async () => {
    const resolveSpritePixels = vi.fn(
      async (): Promise<SpritePixelResult[]> => [
        {
          ok: true,
          pixels: new Uint8Array([1, 2, 3, 4]),
          width: 50,
          height: 20,
        },
      ],
    );
    const drawSprite = vi.fn();
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [
            { key: "pos", value: "10, 20", line: 1 },
            { key: "0.spr", value: "9000, 0", line: 2 },
          ],
          line: 0,
        },
      ]),
      spriteGroups(),
      new Uint8Array([9, 9, 9]),
      { resolveSpritePixels, drawSprite, getContext2d: () => fakeCtx },
    );

    expect(resolveSpritePixels).toHaveBeenCalledTimes(1);
    expect(resolveSpritePixels).toHaveBeenCalledWith(
      new Uint8Array([9, 9, 9]),
      [[9000, 0]],
      null,
      undefined,
    );

    await vi.waitFor(() => {
      expect(drawSprite).toHaveBeenCalledTimes(1);
    });
    expect(drawSprite).toHaveBeenCalledWith(
      fakeCtx,
      new Uint8Array([1, 2, 3, 4]),
      10,
      20,
      50,
      20,
    );
  });

  it("does not attempt to decode pixels for an unresolved or no-sheet layer", () => {
    const resolveSpritePixels = vi.fn(
      async (): Promise<SpritePixelResult[]> => [],
    );
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 99", line: 1 }],
          line: 0,
        },
      ]),
      spriteGroups(),
      new Uint8Array(),
      { resolveSpritePixels },
    );

    expect(resolveSpritePixels).not.toHaveBeenCalled();
  });

  it("skips a batch decode call entirely when no sheet is loaded", () => {
    const resolveSpritePixels = vi.fn();
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 0,
        },
      ]),
      null,
      null,
      { resolveSpritePixels },
    );

    expect(resolveSpritePixels).not.toHaveBeenCalled();
  });
});

describe("renderElementsPanel — shared per-player sections (backlog item 011)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("splits a shared p1./p2. section into two selectable list items with independently positioned overlays", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Lifebar",
          entries: [
            { key: "p1.pos", value: "10, 20", line: 1 },
            { key: "p2.pos", value: "500, 20", line: 2 },
          ],
          line: 0,
        },
      ]),
      null,
      null,
    );
    const names = itemNames(root);
    expect(names).toEqual(["Lifebar (P1)", "Lifebar (P2)"]);
    expect(root.querySelector("h3")?.textContent).toBe("In this lifebar (2)");

    const [p1Overlay, p2Overlay] = overlays(root);
    expect(p1Overlay.style.left).toBe("10px");
    expect(p1Overlay.style.top).toBe("20px");
    expect(p2Overlay.style.left).toBe("500px");
    expect(p2Overlay.style.top).toBe("20px");
  });

  it("selecting one split player's list item highlights only its own overlay", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Lifebar",
          entries: [
            { key: "p1.pos", value: "10, 20", line: 1 },
            { key: "p2.pos", value: "500, 20", line: 2 },
          ],
          line: 0,
        },
      ]),
      null,
      null,
    );
    items(root)[1].click();
    expect(overlays(root)[0].classList.contains("is-selected")).toBe(false);
    expect(overlays(root)[1].classList.contains("is-selected")).toBe(true);
  });

  it("keeps a classic per-player section (no p1./p2. prefixes) as a single element, no regression", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "pos", value: "5, 5", line: 1 }],
          line: 0,
        },
      ]),
      null,
      null,
    );
    expect(items(root)).toHaveLength(1);
    expect(root.querySelector("h3")?.textContent).toBe("In this lifebar (1)");
  });

  it("flags a section with only one player's prefix as a single diagnostic element with a distinct overlay and explanatory title", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Powerbar",
          entries: [{ key: "p1.pos", value: "10, 20", line: 1 }],
          line: 0,
        },
      ]),
      null,
      null,
    );
    expect(items(root)).toHaveLength(1);
    const overlay = overlays(root)[0];
    expect(
      overlay.classList.contains("elements-panel__overlay--malformed-prefix"),
    ).toBe(true);
    expect(
      overlay.classList.contains("elements-panel__overlay--unresolved"),
    ).toBe(false);
    expect(overlay.title).toMatch(/one player/i);
  });

  it("flags a section mixing prefixed and unprefixed entries as a single diagnostic element with a distinct overlay and explanatory title", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Face",
          entries: [
            { key: "p1.pos", value: "10, 20", line: 1 },
            { key: "p2.pos", value: "500, 20", line: 2 },
            { key: "0.spr", value: "9000, 0", line: 3 },
          ],
          line: 0,
        },
      ]),
      spriteGroups(),
      new Uint8Array(),
    );
    expect(items(root)).toHaveLength(1);
    const overlay = overlays(root)[0];
    expect(
      overlay.classList.contains("elements-panel__overlay--malformed-prefix"),
    ).toBe(true);
    expect(overlay.title).toMatch(/mix/i);
  });

  it("keeps simulation slot lookup keyed to the original section, not the flattened element index, when a split section precedes it", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Lifebar",
          entries: [
            { key: "p1.pos", value: "10, 20", line: 1 },
            { key: "p2.pos", value: "500, 20", line: 2 },
          ],
          line: 0,
        },
        { name: "P1 Life Bar", entries: [], line: 1 },
      ]),
      null,
      null,
      { simulatedValues: { "life-1": 60 } },
    );
    // 3 list items: Lifebar (P1), Lifebar (P2), P1 Life Bar.
    expect(items(root)).toHaveLength(3);
    const fill = root.querySelector<HTMLElement>(
      ".simulation-overlay__fill-bar",
    );
    expect(fill?.style.width).toBe("60%");
  });
});

describe("renderElementsPanel — simulated values (backlog item 005)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders no simulation overlay for a section with no value given", () => {
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
      null,
      null,
      {},
    );

    expect(root.querySelector(".simulation-overlay")).toBeNull();
  });

  it("renders the fill overlay for a simulated life bar", () => {
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
      null,
      null,
      { simulatedValues: { "life-0": 60 } },
    );

    const fill = root.querySelector<HTMLElement>(
      ".simulation-overlay__fill-bar",
    );
    expect(fill?.style.width).toBe("60%");
  });

  it("renders no overlay for a non-simulatable section even if simulatedValues is non-empty", () => {
    const root = document.createElement("div");

    renderElementsPanel(
      root,
      doc([{ name: "P1 Face", entries: [], line: 1 }]),
      null,
      null,
      { simulatedValues: { "life-0": 60 } },
    );

    expect(root.querySelector(".simulation-overlay")).toBeNull();
  });

  it("keeps the simulation overlay and the selection overlay independently present on the same element", () => {
    const root = document.createElement("div");
    const selection = { index: 0 };

    renderElementsPanel(
      root,
      doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
      null,
      null,
      { simulatedValues: { "life-0": 60 }, selection },
    );

    expect(root.querySelector(".simulation-overlay__fill-bar")).not.toBeNull();
    expect(
      root
        .querySelector(".elements-panel__overlay")
        ?.classList.contains("is-selected"),
    ).toBe(true);
  });

  it("renders its heading, detail hint and empty-state text through the active locale's catalog", async () => {
    const instance = await initAppI18n();
    await instance.changeLanguage("fr");
    try {
      const root = document.createElement("div");
      renderElementsPanel(
        root,
        doc([{ name: "P1 Life Bar", entries: [], line: 1 }]),
        null,
        null,
      );
      expect(root.querySelector("h3")?.textContent).toBe(
        "Dans cette barre de vie (1)",
      );
      expect(root.textContent).toContain(
        "Sélectionnez un élément pour voir de quoi il est fait.",
      );

      const empty = document.createElement("div");
      renderElementsPanel(empty, doc([]), null, null);
      expect(empty.querySelector(".elements-panel__empty")?.textContent).toBe(
        "Cette barre de vie ne contient aucun élément reconnu.",
      );
    } finally {
      await instance.changeLanguage("en");
    }
  });
});

describe("renderElementsPanel — preview stage and element list as separate places", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  const twoSections = doc([
    {
      name: "P1 Life Bar",
      entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
      line: 4,
    },
    { name: "P1 Power Bar", entries: [], line: 9 },
  ]);

  it("puts the list and the selected element's detail in listRoot, leaving the stage in root", () => {
    const root = document.createElement("div");
    const listRoot = document.createElement("div");
    renderElementsPanel(root, twoSections, spriteGroups(), null, { listRoot });

    expect(items(listRoot)).toHaveLength(2);
    expect(items(root)).toHaveLength(0);
    expect(root.querySelector("canvas")).not.toBeNull();
    expect(listRoot.querySelector("canvas")).toBeNull();
    expect(listRoot.textContent).toContain("Select an element");

    items(listRoot)[0].click();

    expect(listRoot.querySelector(".element-detail__name")?.textContent).toBe(
      "P1 Life Bar",
    );
    expect(listRoot.querySelector("wuik-tag")?.textContent).toBe("line 4");
  });

  it("wraps the preview in a zoom and pan viewport", () => {
    const root = document.createElement("div");
    renderElementsPanel(root, twoSections, null, null);

    const viewport = root.querySelector("wuik-viewport");
    expect(viewport?.querySelector(".elements-panel__preview")).not.toBeNull();
  });

  it("tags an element whose sprite is missing from the sheet in the list", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "1, 1", line: 1 }],
          line: 1,
        },
      ]),
      spriteGroups(),
      null,
    );

    expect(items(root)[0].querySelector("wuik-tag")?.textContent).toBe(
      "sprite not found",
    );
  });

  it("hides the outlines of unselected elements when outlines are off, and keeps the selected one", () => {
    const root = document.createElement("div");
    const selection = { index: 1 };
    const handle = renderElementsPanel(root, twoSections, null, null, {
      showOutlines: false,
      selection,
    });
    const preview = root.querySelector(".elements-panel__preview");

    expect(preview?.classList.contains("elements-panel__preview--quiet")).toBe(
      true,
    );
    expect(overlays(root)[1].classList.contains("is-selected")).toBe(true);

    handle.setOutlines(true);
    expect(preview?.classList.contains("elements-panel__preview--quiet")).toBe(
      false,
    );
  });

  it("updates the simulation overlays in place, without decoding the sprites again", async () => {
    const root = document.createElement("div");
    const resolveSpritePixels = vi.fn(
      async (): Promise<SpritePixelResult[]> => [
        {
          ok: true,
          width: 50,
          height: 20,
          pixels: new Uint8Array(50 * 20 * 4),
        },
      ],
    );
    const handle = renderElementsPanel(
      root,
      doc([
        {
          name: "P1 Life Bar",
          entries: [{ key: "0.spr", value: "9000, 0", line: 1 }],
          line: 1,
        },
      ]),
      spriteGroups(),
      new Uint8Array([1]),
      {
        resolveSpritePixels,
        getContext2d: () => fakeCtx,
        drawSprite: () => {},
        simulatedValues: { "life-0": 100 },
      },
    );
    const canvasBefore = root.querySelector("canvas");

    handle.setSimulatedValues({ "life-0": 35 });

    const fills = root.querySelectorAll<HTMLElement>(
      ".simulation-overlay__fill-bar",
    );
    expect(fills).toHaveLength(1);
    expect(fills[0].style.width).toBe("35%");
    expect(root.querySelector("canvas")).toBe(canvasBefore);
    expect(resolveSpritePixels).toHaveBeenCalledTimes(1);
  });

  it("puts each player's simulated value of an Ikemen GO shared section on that player's own element", () => {
    const root = document.createElement("div");
    renderElementsPanel(
      root,
      doc([
        {
          name: "Lifebar",
          entries: [
            { key: "p1.pos", value: "10, 20", line: 1 },
            { key: "p2.pos", value: "500, 20", line: 2 },
          ],
          line: 0,
        },
      ]),
      null,
      null,
      { simulatedValues: { "life-0-p1": 80, "life-0-p2": 25 } },
    );

    const fills = Array.from(
      root.querySelectorAll<HTMLElement>(".simulation-overlay"),
    ).map((o) => [
      o.style.left,
      o.querySelector<HTMLElement>(".simulation-overlay__fill-bar")?.style
        .width,
    ]);
    expect(fills).toEqual([
      ["10px", "80%"],
      ["500px", "25%"],
    ]);
  });
});
