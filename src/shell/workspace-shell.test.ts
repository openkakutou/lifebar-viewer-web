import "@openkakutou/web-ui-kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  resetLifebarDocumentForTests,
  setLifebarDocument,
} from "../document/lifebar-document-store.ts";
import {
  resetSffSpriteSheetForTests,
  setSffSpriteSheet,
} from "../document/sff-sprite-sheet-store.ts";
import { resetLifebarBridgeForTests } from "../wasm/lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "../wasm/lifebar-wasm-test-options.ts";
import { renderWorkspaceShell } from "./workspace-shell.ts";

const lifebar = {
  fileName: "fight.def",
  warnings: [],
  document: {
    sections: [
      { name: "P1 Life Bar", entries: [], line: 3 },
      { name: "P2 Life Bar", entries: [], line: 8 },
      { name: "Combo", entries: [], line: 12 },
    ],
  },
};

function mount() {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const onLoaded = vi.fn();
  const handle = renderWorkspaceShell(root, "1.2.3", {
    input: { onLoaded },
  });
  return { root, handle, onLoaded };
}

beforeEach(() => {
  resetLifebarBridgeForTests();
  resetLifebarDocumentForTests();
  resetSffSpriteSheetForTests();
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("renderWorkspaceShell", () => {
  it("composes a toolbar and one vertical section list of Preview, Elements and Files", () => {
    const { root } = mount();

    const toolbar = root.querySelector('wuik-toolbar[slot="toolbar"]');
    expect(toolbar?.getAttribute("role")).toBe("banner");
    expect(toolbar?.textContent).toContain("Lifebar Viewer");
    expect(toolbar?.textContent).toContain("v1.2.3");
    const tabs = root.querySelector("wuik-tabs");
    expect(tabs?.getAttribute("orientation")).toBe("vertical");
    const labels = Array.from(root.querySelectorAll("wuik-tab-panel")).map(
      (panel) => panel.getAttribute("label"),
    );
    expect(labels).toEqual(["Preview", "Elements", "Files"]);
  });

  it("opens every section with a section header carrying its name and one sentence of help", () => {
    const { root } = mount();

    const headers = Array.from(root.querySelectorAll("wuik-section-header"));
    expect(headers.map((h) => h.getAttribute("heading"))).toEqual([
      "Preview",
      "Elements",
      "Files",
    ]);
    for (const header of headers) {
      expect(header.getAttribute("description")?.length).toBeGreaterThan(20);
    }
  });

  it("shows the loaded lifebar's name in the toolbar, with the full name as its title", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar();

    const name = root.querySelector<HTMLElement>(
      ".workspace-shell__lifebar-name",
    );
    expect(name?.textContent).toBe("fight.def");
    expect(name?.title).toBe("fight.def");
  });

  it("puts the values to try beside the preview, every simulated value starting at its default", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar();

    const layout = root.querySelector(".preview-layout");
    expect(layout?.querySelector(".elements-panel__viewport")).not.toBeNull();
    const values = Array.from(
      layout?.querySelectorAll("wuik-slider") ?? [],
    ).map((slider) => [
      slider.getAttribute("label"),
      slider.getAttribute("value"),
    ]);
    expect(values).toEqual([
      ["P1 — Life", "100"],
      ["P2 — Life", "100"],
      ["Combo", "0"],
    ]);
  });

  it("moves a value's overlay in the preview as its slider moves, at once", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar();

    root
      .querySelector('wuik-slider[data-slot-key="life-0"]')
      ?.dispatchEvent(new CustomEvent("wuik-input", { detail: { value: 35 } }));

    const fill = root.querySelector<HTMLElement>(
      ".simulation-overlay__fill-bar",
    );
    expect(fill?.style.width).toBe("35%");
  });

  it("starts every simulated value over when another lifebar is shown", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar();
    root
      .querySelector('wuik-slider[data-slot-key="life-0"]')
      ?.dispatchEvent(new CustomEvent("wuik-input", { detail: { value: 35 } }));

    handle.showLifebar();

    expect(
      root
        .querySelector('wuik-slider[data-slot-key="life-0"]')
        ?.getAttribute("value"),
    ).toBe("100");
  });

  it("hides the unselected outlines until 'Outline elements' is switched on", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar();
    const preview = root.querySelector(".elements-panel__preview");
    expect(preview?.classList.contains("elements-panel__preview--quiet")).toBe(
      true,
    );

    root
      .querySelector(".workspace-shell__outline-switch")
      ?.dispatchEvent(
        new CustomEvent("wuik-change", { detail: { checked: true } }),
      );

    expect(preview?.classList.contains("elements-panel__preview--quiet")).toBe(
      false,
    );
  });

  it("outlines in the preview the element selected in the Elements section, and shows what it is made of", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar();

    const elementsSection = root.querySelector(
      ".workspace-shell__section-body--elements",
    );
    const rows = elementsSection?.querySelectorAll<HTMLElement>(
      ".elements-panel__item",
    );
    rows?.[1].click();

    const overlays = root.querySelectorAll(".elements-panel__overlay");
    expect(overlays[1].classList.contains("is-selected")).toBe(true);
    expect(
      elementsSection?.querySelector(".element-detail__name")?.textContent,
    ).toBe("P2 Life Bar");
  });

  it("says the sprite sheet is being read until it settles, then which sheet was paired", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar();
    expect(
      root.querySelector(".elements-panel__waiting-message")?.textContent,
    ).toBe("Reading the sprite sheet…");

    setSffSpriteSheet({
      fileName: "fight.sff",
      sffBytes: new Uint8Array([1]),
      spriteGroups: [{ index: 0, sprites: [] }],
    });
    handle.setSpriteSheet({
      kind: "settled",
      result: {
        status: "success",
        fileName: "fight.sff",
        relativePath: "pack/fight.sff",
        sffBytes: new Uint8Array([1]),
        spriteGroups: [{ index: 0, sprites: [] }],
      },
    });

    expect(root.querySelector(".elements-panel__waiting-message")).toBeNull();
    expect(root.querySelector(".files-section")?.textContent).toContain(
      "Sprite sheet: fight.sff (1 group).",
    );
  });

  it("opens a dialog with the folder input from 'Open another lifebar…', and closes it once a lifebar loads", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const onLoaded = vi.fn();
    renderWorkspaceShell(root, "1.2.3", {
      input: {
        onLoaded,
        fileOptions: {
          readFileBytes: async () =>
            new Uint8Array(new TextEncoder().encode("[Combo]\nfont = 1\n")),
          bridgeOptions: lifebarWasmTestOptions,
        },
      },
    });
    const dialog = root.querySelector("wuik-dialog") as HTMLElement;
    expect(dialog.hasAttribute("open")).toBe(false);

    (
      root.querySelector(
        "wuik-button[data-action='open-lifebar']",
      ) as HTMLElement
    ).click();

    expect(dialog.hasAttribute("open")).toBe(true);
    const zone = dialog.querySelector("wuik-file-drop-zone");
    expect(zone).not.toBeNull();

    zone?.dispatchEvent(
      new CustomEvent("wuik-files-selected", {
        detail: {
          files: [new File(["x"], "fight.def")],
          paths: ["pack/fight.def"],
        },
      }),
    );
    await vi.waitFor(() => {
      expect(onLoaded).toHaveBeenCalledTimes(1);
    });
    expect(dialog.hasAttribute("open")).toBe(false);
  });

  it("renders a fresh folder input each time the dialog opens, never the previous attempt's", () => {
    const { root } = mount();
    const dialog = root.querySelector("wuik-dialog") as HTMLElement;
    const open = root.querySelector(
      "wuik-button[data-action='open-lifebar']",
    ) as HTMLElement;

    open.click();
    const first = dialog.querySelector("wuik-file-drop-zone");
    dialog.toggleAttribute("open", false);
    open.click();

    expect(dialog.querySelector("wuik-file-drop-zone")).not.toBe(first);
    expect(dialog.querySelectorAll("wuik-file-drop-zone")).toHaveLength(1);
  });
});
