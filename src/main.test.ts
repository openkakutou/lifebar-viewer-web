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

function fakeFileEntry(fullPath: string, file: File) {
  return {
    isFile: true,
    isDirectory: false,
    fullPath,
    file: (success: (file: File) => void) => success(file),
  };
}

/** jsdom's DragEvent does not implement DataTransfer, so it is stubbed directly. */
function dispatchDrop(target: Element, entries: unknown[]): void {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", {
    value: {
      items: entries.map((entry) => ({ webkitGetAsEntry: () => entry })),
    },
  });
  target.dispatchEvent(event);
}

describe("renderApp", () => {
  beforeEach(() => {
    document.title = "";
    resetLifebarDocumentForTests();
    resetSffSpriteSheetForTests();
    resetLifebarBridgeForTests();
    stubLifebarWasmFetch();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mounts a wuik-app-shell root frame with a toolbar title (including the version) when design tokens are loaded", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    const shell = root.querySelector("wuik-app-shell");
    expect(shell).not.toBeNull();

    const toolbar = shell?.querySelector('[slot="toolbar"]');
    expect(toolbar?.tagName.toLowerCase()).toBe("wuik-toolbar");
    expect(toolbar?.getAttribute("role")).toBe("banner");
    expect(toolbar?.textContent).toBe("Lifebar Viewer — v0.1.0");

    expect(shell?.querySelector("main")).not.toBeNull();
  });

  it("does not slot anything into the sidebar region", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    expect(root.querySelector('[slot="sidebar"]')).toBeNull();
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

    expect(root.querySelectorAll("wuik-app-shell")).toHaveLength(1);
    expect(root.querySelector('[slot="toolbar"]')?.textContent).toBe(
      "Lifebar Viewer — v0.2.0",
    );
  });

  it("renders without throwing and keeps a valid structure when given an empty version string", () => {
    const root = document.createElement("div");

    expect(() =>
      renderApp(root, "", { designTokensLoaded: () => true }),
    ).not.toThrow();
    expect(root.querySelector('[slot="toolbar"]')?.textContent).toBe(
      "Lifebar Viewer — v",
    );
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

  it("renders the elements panel once a folder with a lifebar file is dropped", async () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    const dropZone = root.querySelector(".lifebar-folder-input__dropzone");
    if (!dropZone) throw new Error("dropzone not found");
    dispatchDrop(dropZone, [
      fakeFileEntry(
        "/pack/fight.def",
        makeFile("fight.def", "[P1 Life Bar]\npos = 5, 17\n"),
      ),
    ]);

    await vi.waitFor(() => {
      expect(root.querySelector(".elements-panel__item")).not.toBeNull();
    });

    expect(root.querySelectorAll(".elements-panel__item")).toHaveLength(1);
    // No .sff candidate was in the dropped folder, so the preview stays in
    // the "waiting for a sheet" state rather than an error one.
    expect(
      root.querySelector(".elements-panel__waiting-message"),
    ).not.toBeNull();
  });

  it("renders no elements panel before any lifebar folder has loaded", () => {
    const root = document.createElement("div");
    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    expect(root.querySelector(".elements-panel")).toBeNull();
  });

  it("renders a locale switcher in the toolbar, labelled for accessibility", () => {
    const root = document.createElement("div");

    renderApp(root, "0.1.0", { designTokensLoaded: () => true });

    const switcher = root.querySelector("wuik-locale-switcher");
    expect(switcher).not.toBeNull();
    expect(switcher?.getAttribute("label")).toBe("Language");
    // Shadow-DOM content never contributes to the host's own light-DOM
    // textContent, so the toolbar's exact-text assertions above are
    // unaffected by the switcher living inside it.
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

      const dropZone = root.querySelector(".lifebar-folder-input__dropzone");
      if (!dropZone) throw new Error("dropzone not found");
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", {
        value: {
          items: [
            {
              webkitGetAsEntry: () => ({
                isFile: true,
                isDirectory: false,
                fullPath: "/pack/fight.def",
                file: (success: (file: File) => void) =>
                  success(
                    new File(
                      [
                        "[P1 Life Bar]\npos = 5, 17\n[P2 Life Bar]\npos = 5, 17\n",
                      ],
                      "fight.def",
                    ),
                  ),
              }),
            },
          ],
        },
      });
      dropZone.dispatchEvent(event);

      await vi.waitFor(() => {
        expect(root.querySelectorAll(".elements-panel__item")).toHaveLength(2);
      });
      const items = root.querySelectorAll(".elements-panel__item");
      (items[1] as HTMLButtonElement).click();
      expect(items[1].getAttribute("aria-pressed")).toBe("true");

      await instance.changeLanguage("fr");

      await vi.waitFor(() => {
        expect(
          root.querySelector("wuik-locale-switcher")?.getAttribute("label"),
        ).toBe("Langue");
      });
      // The selection made before the locale switch survived the re-render.
      const itemsAfter = root.querySelectorAll(".elements-panel__item");
      expect(itemsAfter[1].getAttribute("aria-pressed")).toBe("true");
      expect(itemsAfter[0].getAttribute("aria-pressed")).toBe("false");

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
