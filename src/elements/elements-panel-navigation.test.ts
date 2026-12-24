// The kit's own components are registered here (`list-navigation` reads the
// button inside each row's shadow root), which `elements-panel.test.ts` avoids.
import "@openkakutou/web-ui-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LifebarDocument } from "../lifebar/document.ts";
import { renderElementsPanel } from "./elements-panel.ts";

const lifebar: LifebarDocument = {
  sections: [
    {
      name: "Lifebar",
      line: 1,
      entries: [{ key: "p1.front.spr", value: "2,0", line: 2 }],
    },
    {
      name: "Time",
      line: 4,
      entries: [{ key: "pos", value: "160,20", line: 5 }],
    },
    {
      name: "Face",
      line: 7,
      entries: [{ key: "p1.face.spr", value: "9000,0", line: 8 }],
    },
  ],
};

let root: HTMLElement;

afterEach(() => root.remove());

function rows(): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("wuik-list-row")];
}

function stops(): HTMLElement[] {
  return rows().filter(
    (row) => row.shadowRoot?.querySelector("button")?.tabIndex === 0,
  );
}

describe("the elements list", () => {
  it("is one stop of the Tab key, landing on the selected row", async () => {
    root = document.createElement("div");
    document.body.appendChild(root);

    renderElementsPanel(root, {
      document: lifebar,
      spriteGroups: [],
      mode: "single",
      selection: { index: 1 },
      onSelect: vi.fn(),
    });
    await vi.waitFor(() => expect(stops()).toHaveLength(1));

    expect(stops()[0]).toBe(rows()[1]);
  });

  it("moves between the rows with the arrow keys instead of taking a stop each", async () => {
    root = document.createElement("div");
    document.body.appendChild(root);
    renderElementsPanel(root, {
      document: lifebar,
      spriteGroups: [],
      mode: "single",
      selection: { index: 0 },
      onSelect: vi.fn(),
    });
    await vi.waitFor(() => expect(stops()).toHaveLength(1));

    rows()[0].shadowRoot?.querySelector("button")?.focus();
    rows()[0].dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        composed: true,
      }),
    );

    await vi.waitFor(() => expect(stops()[0]).toBe(rows()[1]));
    expect(stops()).toHaveLength(1);
  });
});
