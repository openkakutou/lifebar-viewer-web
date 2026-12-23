import { describe, expect, it, vi } from "vitest";
import { initAppI18n } from "../i18n/i18n.ts";
import type { LifebarDocument, LifebarSection } from "../lifebar/document.ts";
import {
  defaultSimulatedValue,
  detectSimulatableSlots,
} from "./simulated-values.ts";
import { renderSimulationControls } from "./simulation-controls.ts";

function section(name: string): LifebarSection {
  return { name, entries: [], line: 1 };
}

function doc(names: string[]): LifebarDocument {
  return { sections: names.map(section) };
}

function valuesFor(document: LifebarDocument): Record<string, number> {
  const values: Record<string, number> = {};
  for (const slot of detectSimulatableSlots(document)) {
    values[slot.key] = defaultSimulatedValue(slot.kind);
  }
  return values;
}

describe("renderSimulationControls", () => {
  it("renders nothing when no document is loaded", () => {
    const root = document.createElement("div");
    renderSimulationControls(root, null, {}, () => {});
    expect(root.children.length).toBe(0);
  });

  it("says there is nothing to try when the loaded document has no simulatable sections", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Face"]);
    renderSimulationControls(root, document_, valuesFor(document_), () => {});
    expect(root.querySelector("wuik-slider")).toBeNull();
    expect(root.querySelector(".simulation-controls__empty")?.textContent).toBe(
      "This lifebar has no life, power or combo section to try.",
    );
  });

  it("renders only the controls for sections the document actually has", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Life Bar", "P2 Power Bar", "Combo Display"]);

    renderSimulationControls(root, document_, valuesFor(document_), () => {});

    const names = Array.from(root.querySelectorAll("wuik-slider")).map(
      (slider) => slider.getAttribute("label"),
    );
    expect(names).toEqual(["P1 — Life", "P2 — Power", "Combo"]);
  });

  it("pre-fills each slider from the given values", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Life Bar"]);
    const values = { "life-0": 42 };

    renderSimulationControls(root, document_, values, () => {});

    const range = root.querySelector('wuik-slider[data-slot-key="life-0"]');
    expect(range?.getAttribute("value")).toBe("42");
  });

  it("moving the slider calls onChange with the value, live (on wuik-input, not just wuik-change)", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Life Bar"]);
    const onChange = vi.fn();

    renderSimulationControls(root, document_, valuesFor(document_), onChange);

    const range = root.querySelector('wuik-slider[data-slot-key="life-0"]');
    if (!range) throw new Error("no slider");
    range.dispatchEvent(
      new CustomEvent("wuik-input", { detail: { value: 30 } }),
    );

    expect(onChange).toHaveBeenCalledWith("life-0", 30);
  });

  it("clamps a value outside the range before calling onChange", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Life Bar"]);
    const onChange = vi.fn();

    renderSimulationControls(root, document_, valuesFor(document_), onChange);

    const range = root.querySelector('wuik-slider[data-slot-key="life-0"]');
    if (!range) throw new Error("no slider");
    range.dispatchEvent(
      new CustomEvent("wuik-input", { detail: { value: 150 } }),
    );

    expect(onChange).toHaveBeenCalledWith("life-0", 100);
    expect(range.getAttribute("value")).toBe("100");
  });

  it("clamps an unparseable slider value to the range minimum", () => {
    const root = document.createElement("div");
    const document_ = doc(["Combo Display"]);
    const onChange = vi.fn();

    renderSimulationControls(root, document_, valuesFor(document_), onChange);

    const range = root.querySelector('wuik-slider[data-slot-key="combo-0"]');
    if (!range) throw new Error("no slider");
    range.dispatchEvent(
      new CustomEvent("wuik-input", { detail: { value: "not a number" } }),
    );

    expect(onChange).toHaveBeenCalledWith("combo-0", 0);
  });

  it("uses no native input: the slider is the only control of a value", () => {
    const root = document.createElement("div");
    const document_ = doc(["P1 Life Bar", "Combo Display"]);

    renderSimulationControls(root, document_, valuesFor(document_), () => {});

    expect(root.querySelector("input")).toBeNull();
    expect(root.querySelectorAll("wuik-slider")).toHaveLength(2);
  });

  it("shows a row's player as its visible label and names the value fully for assistive technology", () => {
    const root = document.createElement("div");
    const document_ = doc(["P2 Power Bar"]);

    renderSimulationControls(root, document_, valuesFor(document_), () => {});

    expect(root.querySelector(".simulation-controls__label")?.textContent).toBe(
      "P2",
    );
    expect(root.querySelector("wuik-slider")?.getAttribute("label")).toBe(
      "P2 — Power",
    );
  });

  it("groups the players' values by kind, one heading per kind, so P1 and P2 sit together", () => {
    const root = document.createElement("div");
    // The file order of a real Ikemen GO lifebar: both lives, then both powers.
    const document_ = doc([
      "P1 Life Bar",
      "P2 Life Bar",
      "P1 Power Bar",
      "P2 Power Bar",
      "Combo Display",
    ]);

    renderSimulationControls(root, document_, valuesFor(document_), () => {});

    const groups = Array.from(
      root.querySelectorAll(".simulation-controls__group"),
    ).map((group) => [
      group.querySelector("h4")?.textContent ?? null,
      Array.from(group.querySelectorAll(".simulation-controls__label")).map(
        (label) => label.textContent,
      ),
    ]);
    expect(groups).toEqual([
      ["Life", ["P1", "P2"]],
      ["Power", ["P1", "P2"]],
      [null, ["Combo"]],
    ]);
  });

  it("sets the combo slider's max to 50, not an unbounded range", () => {
    const root = document.createElement("div");
    const document_ = doc(["Combo Display"]);

    renderSimulationControls(root, document_, valuesFor(document_), () => {});

    const range = root.querySelector('wuik-slider[data-slot-key="combo-0"]');
    expect(range?.getAttribute("max")).toBe("50");
  });

  it("renders slot labels and the player group heading through the active locale's catalog", async () => {
    const instance = await initAppI18n();
    await instance.changeLanguage("fr");
    try {
      const root = document.createElement("div");
      const document_ = doc(["P1 Life Bar"]);

      renderSimulationControls(root, document_, valuesFor(document_), () => {});

      expect(root.querySelector("h4")?.textContent).toBe("Vie");
      expect(root.querySelector("wuik-slider")?.getAttribute("label")).toBe(
        "P1 — Vie",
      );
    } finally {
      await instance.changeLanguage("en");
    }
  });
});
