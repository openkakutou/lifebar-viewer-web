import { readFileSync } from "node:fs";
import path from "node:path";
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
import { initAppI18n } from "../i18n/i18n.ts";
import { resetLifebarBridgeForTests } from "../wasm/lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "../wasm/lifebar-wasm-test-options.ts";
import { type LifebarSource, renderWorkspaceShell } from "./workspace-shell.ts";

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

const lifebarText = [
  "[Info]",
  "localcoord = 320,240",
  "[Files]",
  "sff = v1-basic.sff",
  "[Lifebar]",
  "p1.pos = 8,8",
  "p1.bg0.spr = 0,0",
  "p1.range.x = 0,56",
  "p2.pos = 180,8",
  "p2.bg0.spr = 0,0",
  "p2.range.x = 0,56",
].join("\n");

const sffBytes = new Uint8Array(
  readFileSync(
    path.join(import.meta.dirname, "..", "wasm", "testdata", "v1-basic.sff"),
  ),
);

/** The folder of the lifebar: its file and its sheet, read from memory. */
function source(): LifebarSource {
  const def = new File(["def"], "fight.def");
  const sheet = new File(["sff"], "v1-basic.sff");
  return {
    relativePath: "pack/fight.def",
    files: [
      { file: def, relativePath: "pack/fight.def" },
      { file: sheet, relativePath: "pack/v1-basic.sff" },
    ],
  };
}

async function readFromMemory(file: File): Promise<Uint8Array> {
  if (file.name === "v1-basic.sff") return sffBytes;
  return new Uint8Array(new TextEncoder().encode(lifebarText));
}

function mount() {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const onLoaded = vi.fn();
  const handle = renderWorkspaceShell(root, "1.2.3", {
    input: { onLoaded },
    bridgeOptions: lifebarWasmTestOptions,
    readFileBytes: readFromMemory,
  });
  return { root, handle, onLoaded };
}

beforeEach(() => {
  // jsdom draws nothing and logs an error for every canvas context asked of it.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  resetLifebarBridgeForTests();
  resetLifebarDocumentForTests();
  resetSffSpriteSheetForTests();
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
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
      // One line: the sentence is in a "?" help hint beside the heading, not under it.
      expect(header.hasAttribute("description")).toBe(false);
      const hint = header.querySelector('wuik-help-hint[slot="help"]');
      expect(hint?.textContent?.length).toBeGreaterThan(20);
      expect(hint?.getAttribute("label")).toMatch(/^Help: /);
    }
  });

  it("shows the loaded lifebar's name in the toolbar, with the full name as its title", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    const name = root.querySelector<HTMLElement>(
      ".workspace-shell__lifebar-name",
    );
    expect(name?.textContent).toBe("fight.def");
    expect(name?.title).toBe("fight.def");
  });

  it("opens the lifebar in the library, puts a canvas in the stage and names the sheet it draws from", async () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    expect(root.querySelector(".preview-layout__status")?.textContent).toBe(
      "Opening the lifebar…",
    );
    await vi.waitFor(
      () => {
        expect(
          root.querySelector(".preview-layout__canvas-host canvas"),
        ).not.toBeNull();
      },
      { timeout: 15000 },
    );
    expect(root.querySelector(".files-section__view")?.textContent).toContain(
      "v1-basic.sff",
    );
  });

  it("offers the size of the screenpack for a lifebar that says none of its own, says what it assumes, and keeps the choice", async () => {
    window.localStorage.removeItem("lifebar-viewer-screenpack");
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    const choice = root.querySelector<HTMLElement>(
      ".preview-layout__screenpack",
    );
    await vi.waitFor(
      () => {
        expect(choice?.hidden).toBe(false);
        expect(root.querySelector("[data-note='screenpack']")).not.toBeNull();
      },
      { timeout: 15000 },
    );
    expect(choice?.getAttribute("value")).toBe("320x240");
    expect(
      root.querySelector("[data-note='screenpack']")?.textContent,
    ).toContain("assumed to be 320 × 240");

    choice?.dispatchEvent(
      new CustomEvent("wuik-change", { detail: { value: "1280x720" } }),
    );

    expect(window.localStorage.getItem("lifebar-viewer-screenpack")).toBe(
      "1280x720",
    );
    expect(
      root.querySelector("[data-note='screenpack']")?.textContent,
    ).toContain("the size you chose");
    window.localStorage.removeItem("lifebar-viewer-screenpack");
  });

  it("puts the states to try beside the preview, starting at the middle of a match", async () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    const layout = root.querySelector(".preview-layout");
    const sliders = (name: string) =>
      layout
        ?.querySelector(`wuik-slider[data-control="${name}"]`)
        ?.getAttribute("value");
    expect(sliders("life-0")).toBe("72");
    expect(sliders("life-1")).toBe("45");
    expect(layout?.textContent).toContain("States to try");
    expect(layout?.querySelector('[data-control="call-ko"]')).not.toBeNull();
    expect(layout?.querySelector('[data-control="guard-0"]')).toBeNull();
    await vi.waitFor(() =>
      expect(
        root.querySelector(".preview-layout__canvas-host canvas"),
      ).not.toBeNull(),
    );
  });

  it("offers to export the picture under the stage once the preview exists, and nothing before", async () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    const exportHost = root.querySelector(".preview-layout__export");
    expect(
      exportHost?.querySelector('[data-control="export-save"]'),
    ).toBeNull();
    await vi.waitFor(
      () =>
        expect(
          exportHost?.querySelector('[data-control="export-save"]'),
        ).not.toBeNull(),
      { timeout: 15000 },
    );
    const sizes = [
      ...(exportHost?.querySelectorAll("wuik-select option") ?? []),
    ].map((option) => option.getAttribute("value"));
    expect(sizes[0]).toBe("lifebar");
  });

  it("offers guard, stun and red life only when the file has them", () => {
    const { root, handle } = mount();
    setLifebarDocument({
      ...lifebar,
      document: {
        sections: [
          ...lifebar.document.sections,
          { name: "Guardbar", entries: [], line: 20 },
        ],
      },
    });
    handle.showLifebar(source());
    expect(root.querySelector('[data-control="guard-0"]')).not.toBeNull();
    expect(root.querySelector('[data-control="stun-0"]')).toBeNull();
  });

  it("starts every state over when another lifebar is shown", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar(source());
    root
      .querySelector('wuik-slider[data-control="life-0"]')
      ?.dispatchEvent(new CustomEvent("wuik-input", { detail: { value: 10 } }));

    handle.showLifebar(source());

    expect(
      root
        .querySelector('wuik-slider[data-control="life-0"]')
        ?.getAttribute("value"),
    ).toBe("72");
  });

  it("says why the lifebar could not be drawn when the library cannot open it", async () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);

    handle.showLifebar({
      relativePath: "pack/other.def",
      files: source().files,
    });

    await vi.waitFor(
      () => {
        expect(
          root.querySelector(".preview-layout__status")?.textContent,
        ).toContain("could not be drawn");
      },
      { timeout: 15000 },
    );
    expect(root.querySelector(".files-section__view")?.textContent).toContain(
      "could not open",
    );
  });

  it("says the library draws nothing of a lifebar written with the older per-player sections", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const handle = renderWorkspaceShell(root, "1.2.3", {
      input: { onLoaded: vi.fn() },
      bridgeOptions: lifebarWasmTestOptions,
      readFileBytes: async (file) => {
        if (file.name === "v1-basic.sff") return sffBytes;
        return new Uint8Array(
          new TextEncoder().encode(
            "[Files]\nsff = v1-basic.sff\n[P1 Life Bar]\npos = 20,20\n0.spr = 0,0\n",
          ),
        );
      },
    });
    setLifebarDocument(lifebar);

    handle.showLifebar(source());

    await vi.waitFor(
      () => {
        expect(
          root.querySelector(".preview-layout__status")?.textContent,
        ).toContain("The library draws nothing of this lifebar");
      },
      { timeout: 15000 },
    );
  });

  it("shows what the selected element is made of in the Elements section", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar(source());

    const elementsSection = root.querySelector(
      ".workspace-shell__section-body--elements",
    );
    const rows = elementsSection?.querySelectorAll<HTMLElement>(
      ".elements-panel__item",
    );
    rows?.[1].click();

    expect(
      elementsSection?.querySelector(".elements-panel__detail h3")?.textContent,
    ).toBe("P2 Life Bar");
  });

  it("says which sprite sheet was paired once it settles", () => {
    const { root, handle } = mount();
    setLifebarDocument(lifebar);
    handle.showLifebar(source());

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
    await vi.waitFor(
      () => {
        expect(onLoaded).toHaveBeenCalledTimes(1);
      },
      { timeout: 15000 },
    );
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

  describe("the toolbar on a narrow screen", () => {
    let matches = false;
    let listener: (event: { matches: boolean }) => void = () => {};
    function stubViewport(narrow: boolean): void {
      matches = narrow;
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
          get matches() {
            return matches;
          },
          addEventListener: (_: string, fn: typeof listener) => {
            listener = fn;
          },
          removeEventListener: () => {},
        })),
      );
    }
    afterEach(() => {
      vi.unstubAllGlobals();
    });
    const button = (root: HTMLElement, action: string) =>
      root.querySelector(`[data-action="${action}"]`) as HTMLElement;

    it("keeps the long text of Open on a wide screen and shows 'Open…' on a narrow one, the full text staying its name", () => {
      stubViewport(false);
      const wide = mount().root;
      expect(button(wide, "open-lifebar").textContent).toBe(
        "Open another lifebar…",
      );
      expect(button(wide, "open-lifebar").hasAttribute("aria-label")).toBe(
        false,
      );
      document.body.innerHTML = "";
      stubViewport(true);
      const narrow = mount().root;
      expect(button(narrow, "open-lifebar").textContent).toBe("Open…");
      expect(button(narrow, "open-lifebar").getAttribute("aria-label")).toBe(
        "Open another lifebar…",
      );
    });

    it("shows the shortcuts button as a keyboard icon on a narrow screen, named in full, and follows the screen both ways", () => {
      stubViewport(true);
      const { root } = mount();
      expect(button(root, "shortcuts").hasAttribute("icon")).toBe(true);
      expect(button(root, "shortcuts").textContent).toBe("⌨");
      expect(button(root, "shortcuts").getAttribute("aria-label")).toBe(
        "Shortcuts",
      );
      listener({ matches: false });
      expect(button(root, "shortcuts").hasAttribute("icon")).toBe(false);
      expect(button(root, "shortcuts").textContent).toBe("Shortcuts");
      expect(button(root, "open-lifebar").textContent).toBe(
        "Open another lifebar…",
      );
    });
  });

  describe("the keyboard shortcuts", () => {
    const press = (name: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      document.body.dispatchEvent(event);
      return event;
    };
    const life = (root: HTMLElement, side: number) =>
      root
        .querySelector(`wuik-slider[data-control="life-${side}"]`)
        ?.getAttribute("value");

    it("has a Shortcuts button that opens the kit's panel listing the five actions with their keys", () => {
      const { root } = mount();
      const button = root.querySelector(
        '[data-action="shortcuts"]',
      ) as HTMLElement;
      const dialog = root.querySelector(
        ".workspace-shell__shortcuts-dialog",
      ) as HTMLElement;
      expect(button.textContent).toBe("Shortcuts");
      expect(dialog.hasAttribute("open")).toBe(false);

      button.click();

      expect(dialog.hasAttribute("open")).toBe(true);
      const panel = dialog.querySelector(
        "wuik-shortcuts-panel",
      ) as HTMLElement & {
        manager?: { list(): Array<{ id: string; key: string }> };
      };
      expect(panel.manager?.list().map((b) => [b.id, b.key])).toEqual([
        ["hit-1", "1"],
        ["hit-2", "2"],
        ["message-1", "3"],
        ["message-2", "4"],
        ["save-picture", "S"],
      ]);
    });

    it("names the actions in the language in use, and again when it changes", async () => {
      const instance = await initAppI18n();
      await instance.changeLanguage("fr");
      const { root } = mount();
      const panel = root.querySelector(
        "wuik-shortcuts-panel",
      ) as HTMLElement & { manager?: { list(): Array<{ label: string }> } };
      expect(panel.manager?.list().map((b) => b.label)[0]).toBe(
        "Coup sur le Joueur 1",
      );
      await instance.changeLanguage("en");
      expect(panel.manager?.list()[0]?.label).toBe("Hit Player 1");
    });

    it("hit a player from anywhere on the Preview section, and keep the page's own keys", () => {
      const { root, handle } = mount();
      setLifebarDocument(lifebar);
      handle.showLifebar(source());
      expect(life(root, 0)).toBe("72");

      const hit = press("1");
      const browser = press("1", { metaKey: true });
      const space = press(" ");

      expect(life(root, 0)).toBe("52");
      expect(life(root, 1)).toBe("45");
      expect(hit.defaultPrevented).toBe(true);
      expect(browser.defaultPrevented).toBe(false);
      expect(space.defaultPrevented).toBe(false);
      press("2");
      expect(life(root, 1)).toBe("25");
    });

    it("do nothing while another section is shown: a hit nobody sees is not wanted", () => {
      const { root, handle } = mount();
      setLifebarDocument(lifebar);
      handle.showLifebar(source());
      (
        root
          .querySelectorAll("wuik-tabs")[0]
          ?.shadowRoot?.querySelectorAll('[role="tab"]')[2] as HTMLElement
      ).click();

      const event = press("1");

      expect(life(root, 0)).toBe("72");
      expect(event.defaultPrevented).toBe(false);
    });

    it("save the picture as its button does, once the preview exists", async () => {
      const { root, handle } = mount();
      setLifebarDocument(lifebar);
      handle.showLifebar(source());
      await vi.waitFor(
        () =>
          expect(
            root.querySelector('[data-control="export-save"]'),
          ).not.toBeNull(),
        { timeout: 15000 },
      );
      const save = root.querySelector(
        '[data-control="export-save"]',
      ) as HTMLElement;
      const clicked = vi.fn();
      save.addEventListener("click", clicked);

      const event = press("s");

      expect(clicked).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBe(true);
      expect(save.title).toBe("Save as PNG (S)");
    });

    it("are not doubled when the workspace is drawn again", () => {
      const first = mount();
      setLifebarDocument(lifebar);
      first.handle.showLifebar(source());
      document.body.innerHTML = "";
      const second = mount();
      second.handle.showLifebar(source());

      press("1");

      expect(life(second.root, 0)).toBe("52");
    });
  });
});
