import { describe, expect, it } from "vitest";
import type { SpriteGroup } from "../wasm/types.ts";
import { describeElement, renderElementDetail } from "./element-detail.ts";
import type { ElementLayout } from "./element-layout.ts";

const groups: SpriteGroup[] = [
  {
    index: 9000,
    sprites: [
      {
        group: 9000,
        image: 1,
        width: 50,
        height: 20,
        axisX: 0,
        axisY: 0,
        palette: 0,
      },
    ],
  },
];

const layout: ElementLayout = {
  name: "Lifebar (P1)",
  origin: { x: 140, y: 17 },
  layers: [
    { index: 0, offset: { x: 4, y: 5 }, spriteRef: { group: 9000, image: 1 } },
    { index: 1, offset: { x: 0, y: 0 }, spriteRef: { group: 9000, image: 7 } },
    { index: 2, offset: { x: 0, y: 0 }, spriteRef: null },
  ],
};

describe("describeElement", () => {
  it("says for each layer whether its sprite was found, with the real size", () => {
    const description = describeElement(layout, 12, groups);

    expect(description.layers).toEqual([
      {
        index: 0,
        offset: { x: 4, y: 5 },
        reference: "9000, 1",
        status: "found",
        size: { width: 50, height: 20 },
      },
      {
        index: 1,
        offset: { x: 0, y: 0 },
        reference: "9000, 7",
        status: "not-found",
      },
      {
        index: 2,
        offset: { x: 0, y: 0 },
        reference: null,
        status: "not-found",
      },
    ]);
    expect(description.line).toBe(12);
    expect(description.origin).toEqual({ x: 140, y: 17 });
  });

  it("reports every layer as 'no-sheet' while no sprite sheet is loaded", () => {
    const description = describeElement(layout, 12, null);

    expect(description.layers.map((l) => l.status)).toEqual([
      "no-sheet",
      "no-sheet",
      "no-sheet",
    ]);
  });
});

describe("renderElementDetail", () => {
  it("asks to select an element when none is given", () => {
    const root = document.createElement("div");
    renderElementDetail(root, null);

    expect(root.textContent).toContain(
      "Select an element to see what it is made of.",
    );
  });

  it("names the element, its line and position, and lists each layer with its outcome", () => {
    const root = document.createElement("div");
    renderElementDetail(root, describeElement(layout, 12, groups));

    expect(root.querySelector("h3")?.textContent).toBe("Lifebar (P1)");
    const tags = Array.from(root.querySelectorAll("wuik-tag")).map(
      (tag) => tag.textContent,
    );
    expect(tags).toEqual(["line 12", "pos 140, 17"]);
    const rows = Array.from(root.querySelectorAll("li")).map(
      (li) => li.textContent,
    );
    expect(rows).toEqual([
      "Layer 0: sprite 9000, 1 (50 × 20) at offset 4, 5",
      "Layer 1: sprite 9000, 7 not found in the sprite sheet, at offset 0, 0",
      "Layer 2: sprite reference is not a group, image pair, at offset 0, 0",
    ]);
  });

  it("says an element without sprite layers has none", () => {
    const root = document.createElement("div");
    renderElementDetail(
      root,
      describeElement(
        { name: "Time", origin: { x: 1, y: 2 }, layers: [] },
        3,
        groups,
      ),
    );

    expect(root.querySelector("li")).toBeNull();
    expect(root.textContent).toContain("No sprite layers on this element.");
  });

  it("explains a malformed per-player section instead of listing layers", () => {
    const root = document.createElement("div");
    renderElementDetail(
      root,
      describeElement(
        {
          name: "Lifebar",
          origin: { x: 0, y: 0 },
          layers: [],
          issue: "one-sided-prefix",
        },
        3,
        groups,
      ),
    );

    expect(root.textContent).toContain(
      "Only one player's p1./p2. entries are present; per-player layout can't be determined.",
    );
    expect(root.textContent).not.toContain("No sprite layers");
  });

  it("notes that no sprite sheet is loaded", () => {
    const root = document.createElement("div");
    renderElementDetail(root, describeElement(layout, 12, null));

    expect(root.querySelector("li")?.textContent).toBe(
      "Layer 0: sprite 9000, 1 (no sprite sheet loaded), at offset 4, 5",
    );
  });
});
