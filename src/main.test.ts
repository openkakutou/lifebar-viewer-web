import "@openkakutou/web-ui-kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetLifebarDocumentForTests } from "./document/lifebar-document-store.ts";
import { resetSffSpriteSheetForTests } from "./document/sff-sprite-sheet-store.ts";
import { initAppI18n } from "./i18n/i18n.ts";
import { designTokensLoaded, renderApp } from "./main.ts";
import { resetLifebarBridgeForTests } from "./wasm/lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "./wasm/lifebar-wasm-test-options.ts";

// The app fetches the lifebar WASM assets by URL; under jsdom there is no
// server, so those two URLs are served from the downloaded files instead.
function stubLifebarWasmFetch(): void {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/lifebar.wasm")) {
      const bytes = await lifebarWasmTestOptions.fetchWasmBytes?.();
      return new Response(bytes as BufferSource);
    }
    if (url.endsWith("/wasm_exec.js")) {
      const source = await lifebarWasmTestOptions.fetchWasmExecSource?.();
      return new Response(source);
    }
    return new Response(null, { status: 404, statusText: "Not Found" });
  });
}

function makeFile(name: string, contents = "x"): File {
  return new File([contents], name);
}

/** Reports a folder to the app the way the kit's drop zone does. */
function chooseFolder(root: HTMLElement, files: File[]): void {
  const dropZone = root.querySelector("wuik-file-drop-zone");
  if (!dropZone) throw new Error("drop zone not found");
  dropZone.dispatchEvent(
    new CustomEvent("wuik-files-selected", {
      detail: { files, paths: files.map((file) => `pack/${file.name}`) },
    }),
  );
}

const lifebarFile = makeFile(
  "fight.def",
  "[P1 Life Bar]\npos = 5, 17\n[P2 Life Bar]\npos = 5, 17\n",
);

describe("renderApp", () => {
  beforeEach(() => {
    document.title = "";
    resetLifebarDocumentForTests();
    resetSffSpriteSheetForTests();
    resetLifebarBridgeForTests();
    stubLifebarWasmFetch();
    // jsdom draws nothing and logs an error for every canvas context asked of it.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens on the launch screen: the app name, what it does and a folder drop zone, with no section list yet", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    expect(root.querySelector("h1")?.textContent).toBe("Lifebar Viewer");
    expect(root.querySelector(".launch-screen__intro")?.textContent).toContain(
      "lifebar",
    );
    expect(
      root.querySelector("wuik-file-drop-zone")?.hasAttribute("directory"),
    ).toBe(true);
    expect(root.querySelector("wuik-tabs")).toBeNull();
    expect(root.querySelector("wuik-app-shell")).toBeNull();
  });

  it("sets the document title to the app name and version", () => {
    const root = document.createElement("div");

    renderApp(root, "0.2.3", { designTokensLoaded: () => true });

    expect(document.title).toBe("Lifebar Viewer — v0.2.3");
  });

  it("replaces previous content instead of appending on repeated renders", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });
    renderApp(root, "0.2.0", { designTokensLoaded: () => true });

    expect(root.querySelectorAll(".launch-screen")).toHaveLength(1);
  });

  it("swaps the launch screen for the workspace shell once a lifebar loads, with the version in its toolbar", async () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    chooseFolder(root, [lifebarFile]);

    await vi.waitFor(
      () => {
        expect(root.querySelector("wuik-app-shell")).not.toBeNull();
      },
      { timeout: 15000 },
    );
    expect(root.querySelector(".launch-screen")).toBeNull();
    const toolbar = root.querySelector('[slot="toolbar"]');
    expect(toolbar?.getAttribute("role")).toBe("banner");
    expect(toolbar?.textContent).toContain("Lifebar Viewer");
    expect(toolbar?.textContent).toContain("v0.1.0");
    expect(toolbar?.textContent).toContain("fight.def");
    expect(root.querySelector('[slot="sidebar"]')).toBeNull();
  });

  it("renders without throwing and keeps a valid structure when given an empty version string", () => {
    const root = document.createElement("div");

    expect(() =>
      renderApp(root, "", { designTokensLoaded: () => true }),
    ).not.toThrow();
    expect(root.querySelector("h1")?.textContent).toBe("Lifebar Viewer");
  });

  it("shows a visible error message instead of a blank page when the design tokens stylesheet fails to load", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => false });

    expect(root.querySelector("wuik-app-shell")).toBeNull();
    const error = root.querySelector(".design-tokens-error");
    expect(error).not.toBeNull();
    expect(error?.textContent).toMatch(/failed to load/i);
  });

  it("still sets a document title when the design tokens stylesheet fails to load", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => false });

    expect(document.title).toBe("Lifebar Viewer — v0.1.0");
  });

  it("lists the lifebar's elements once a folder with a lifebar file is chosen", async () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    chooseFolder(root, [lifebarFile]);

    await vi.waitFor(
      () => {
        expect(root.querySelector(".elements-panel__item")).not.toBeNull();
      },
      { timeout: 15000 },
    );

    expect(root.querySelectorAll(".elements-panel__item")).toHaveLength(2);
  });

  it("shows no elements panel before any lifebar folder has loaded", () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    expect(root.querySelector(".elements-panel")).toBeNull();
  });

  it("offers a locale switcher on the launch screen, which the kit names itself", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    const switcher = root.querySelector("wuik-locale-switcher");
    expect(switcher).not.toBeNull();
    expect(switcher?.hasAttribute("label")).toBe(false);
  });

  it("keeps a locale switcher in the workspace toolbar, which the kit names itself", async () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });
    chooseFolder(root, [lifebarFile]);
    await vi.waitFor(
      () => {
        expect(root.querySelector("wuik-app-shell")).not.toBeNull();
      },
      { timeout: 15000 },
    );

    const switcher = root.querySelector("wuik-locale-switcher");
    expect(switcher).not.toBeNull();
    expect(switcher?.hasAttribute("label")).toBe(false);
    expect(root.querySelector('[slot="toolbar"]')?.contains(switcher)).toBe(
      true,
    );
  });

  describe("live locale switching", () => {
    afterEach(async () => {
      window.localStorage.clear();
    });

    it("re-renders already-visible translated text and keeps the current element selection and simulated values when the locale changes", async () => {
      const instance = await initAppI18n();
      await instance.changeLanguage("en");
      const root = document.createElement("div");
      renderApp(root, "0.1.0", { designTokensLoaded: () => true });

      chooseFolder(root, [lifebarFile]);

      await vi.waitFor(
        () => {
          expect(root.querySelectorAll(".elements-panel__item")).toHaveLength(
            2,
          );
        },
        { timeout: 15000 },
      );
      const items = root.querySelectorAll(".elements-panel__item");
      (items[1] as HTMLElement).click();
      expect(items[1].hasAttribute("selected")).toBe(true);

      await instance.changeLanguage("fr");

      await vi.waitFor(
        () => {
          // The kit names its own switcher; the app's headings follow the language.
          expect(
            root.querySelector("wuik-section-header")?.getAttribute("heading"),
          ).not.toBe("Preview");
        },
        { timeout: 15000 },
      );
      // The selection made before the locale switch survived the re-render.
      const itemsAfter = root.querySelectorAll(".elements-panel__item");
      expect(itemsAfter[1].hasAttribute("selected")).toBe(true);
      expect(itemsAfter[0].hasAttribute("selected")).toBe(false);

      await instance.changeLanguage("en");
    });
  });
});

describe("designTokensLoaded", () => {
  it("returns true when the probe token resolves to a real value on the given element", () => {
    const el = document.createElement("div");
    el.style.setProperty("--wuik-color-bg", "#ffffff");

    expect(designTokensLoaded(el)).toBe(true);
  });

  it("returns false when the probe token was never declared on the given element", () => {
    const el = document.createElement("div");

    expect(designTokensLoaded(el)).toBe(false);
  });

  it("returns false when the probe token is set but whitespace-only", () => {
    const el = document.createElement("div");
    el.style.setProperty("--wuik-color-bg", "   ");

    expect(designTokensLoaded(el)).toBe(false);
  });
});
