import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LifebarDocument } from "../lifebar/document.ts";
import type { SpriteGroup } from "../wasm/types.ts";
import {
  type ElementsPanelOptions,
  renderElementsPanel,
} from "./elements-panel.ts";
import { listElements } from "./lifebar-elements.ts";

const document_: LifebarDocument = {
  sections: [
    {
      name: "Lifebar",
      line: 4,
      entries: [
        { key: "p1.front.spr", value: "2,0", line: 5 },
        { key: "p1.bg.spr", value: "9,9", line: 6 },
        { key: "p2.front.spr", value: "2,0", line: 7 },
      ],
    },
    {
      name: "Time",
      line: 10,
      entries: [{ key: "pos", value: "160,20", line: 11 }],
    },
    {
      name: "Turns Lifebar",
      line: 20,
      entries: [{ key: "p1.front.spr", value: "2,0", line: 21 }],
    },
  ],
};

const sheet: SpriteGroup[] = [
  {
    index: 2,
    sprites: [
      {
        group: 2,
        image: 0,
        width: 125,
        height: 7,
        axisX: 0,
        axisY: 0,
        palette: 0,
      },
    ],
  },
];

let root: HTMLElement;

function render(change: Partial<ElementsPanelOptions> = {}) {
  const options: ElementsPanelOptions = {
    document: document_,
    spriteGroups: sheet,
    mode: "single",
    selection: { index: null },
    onSelect: vi.fn(),
    ...change,
  };
  const handle = renderElementsPanel(root, options);
  return { options, handle };
}

function rows(): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("wuik-list-row"));
}

beforeEach(() => {
  root = document.createElement("div");
});

describe("renderElementsPanel", () => {
  it("lists every element, a shared section once for each player", () => {
    render();
    const shown = rows().map((r) => [
      r.querySelector(".elements-panel__item-name")?.textContent,
      r.querySelector("wuik-tag")?.textContent ?? null,
    ]);
    expect(shown).toEqual([
      ["Lifebar", "Player 1"],
      ["Lifebar", "Player 2"],
      ["Time", null],
      ["Turns Lifebar", "Player 1"],
    ]);
    expect(root.textContent).toContain("In this lifebar (4)");
  });

  it("says so when the lifebar has no recognized element", () => {
    render({ document: { sections: [] } });
    expect(rows()).toHaveLength(0);
    expect(root.textContent).toContain("no recognized elements");
  });

  it("asks to select an element until one is", () => {
    render();
    expect(root.textContent).toContain("Select an element");
  });

  it("selects a row on click, shows what the element is made of and tells the preview", () => {
    const { options } = render();
    rows()[0].click();
    expect(rows()[0].hasAttribute("selected")).toBe(true);
    expect(options.selection.index).toBe(0);
    expect(options.onSelect).toHaveBeenCalledWith(listElements(document_)[0]);
    const detail =
      root.querySelector(".elements-panel__detail")?.textContent ?? "";
    expect(detail).toContain("line 4");
    expect(detail).toContain("sprite 2, 0 (125 × 7)");
    expect(detail).toContain("sprite 9, 9 is not in the sprite sheet");
  });

  it("says a sprite cannot be looked up while there is no sprite sheet", () => {
    render({ spriteGroups: null, selection: { index: 0 } });
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).toContain("no sprite sheet");
  });

  it("tells where the selected element is drawn once the preview says so", () => {
    const { handle } = render({ selection: { index: 0 } });
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).toContain("Not drawn in this state");
    handle.setDrawn({ x: 8, y: 8, w: 125, h: 7 });
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).toContain("Drawn at 8, 8, 125 × 7");
  });

  it("explains an element of another team mode and an element with no sprite", () => {
    const { handle } = render({ selection: { index: 3 } });
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).toContain("only in the Turns mode");
    handle.setMode("turns");
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).not.toContain("only in the Turns mode");
    const time = render({ selection: { index: 2 } });
    expect(time.options.selection.index).toBe(2);
    expect(
      root.querySelector(".elements-panel__detail")?.textContent,
    ).toContain("names no sprite");
  });
});
