import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppShortcutManager } from "../shortcuts/app-shortcut-manager.ts";
import {
  type ExportControlsOptions,
  renderExportControls,
} from "./export-controls.ts";
import { pictureSizes } from "./export-picture.ts";

let root: HTMLElement;
let exportPicture: Mock<ExportControlsOptions["exportPicture"]>;
let save: Mock<NonNullable<ExportControlsOptions["save"]>>;
let scale: number;

function render(overrides: Partial<ExportControlsOptions> = {}) {
  return renderExportControls(root, {
    sizes: () => pictureSizes(640, scale),
    fileBase: () => "fight.def",
    exportPicture,
    save,
    ...overrides,
  });
}

function control(name: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-control="${name}"]`);
  if (found === null) throw new Error(`no control ${name}`);
  return found;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  root = document.createElement("div");
  scale = 3;
  exportPicture = vi.fn<ExportControlsOptions["exportPicture"]>(
    async () => new Blob(["png"]),
  );
  save = vi.fn<NonNullable<ExportControlsOptions["save"]>>();
});

describe("renderExportControls", () => {
  it("offers the lifebar's own size first and the window's, with their pixels", () => {
    render();

    const options = [...control("export-size").querySelectorAll("option")];
    expect(options.map((option) => option.value)).toEqual([
      "lifebar",
      "window",
    ]);
    expect(options[0].textContent).toContain("640 × 480");
    expect(options[1].textContent).toContain("960 × 720");
    expect(control("export-size").getAttribute("value")).toBe("lifebar");
  });

  it("exports at the size chosen and with the ground kept, then saves the picture under its name", async () => {
    render();
    control("export-size").dispatchEvent(
      new CustomEvent("wuik-change", { detail: { value: "window" } }),
    );

    control("export-save").click();
    await settle();

    expect(exportPicture).toHaveBeenCalledWith({
      scale: 3,
      transparent: false,
    });
    expect(save).toHaveBeenCalledWith(expect.any(Blob), "fight-960x720.png");
    expect(root.querySelector("[role=status]")?.textContent).toContain(
      "fight-960x720.png",
    );
  });

  it("exports with a transparent ground when the switch is on", async () => {
    render();
    control("export-transparent").dispatchEvent(
      new CustomEvent("wuik-change", { detail: { checked: true } }),
    );

    control("export-save").click();
    await settle();

    expect(exportPicture).toHaveBeenCalledWith({ scale: 2, transparent: true });
    expect(save).toHaveBeenCalledWith(
      expect.any(Blob),
      "fight-640x480-transparent.png",
    );
  });

  it("shows why the picture could not be exported, and saves nothing", async () => {
    exportPicture.mockRejectedValue(new Error("the browser could not encode"));
    render();

    control("export-save").click();
    await settle();

    expect(save).not.toHaveBeenCalled();
    const status = root.querySelector("[role=status]");
    expect(status?.textContent).toContain("could not be exported");
    expect(status?.textContent).toContain("the browser could not encode");
    expect(status?.classList.contains("export-controls__status--error")).toBe(
      true,
    );
  });

  it("says so when saving fails after the picture was made", async () => {
    save.mockImplementation(() => {
      throw new Error("blocked");
    });
    render();

    control("export-save").click();
    await settle();

    expect(root.querySelector("[role=status]")?.textContent).toContain(
      "blocked",
    );
  });

  it("keeps the button off while a picture is being made", async () => {
    let finish: (blob: Blob) => void = () => {};
    exportPicture.mockReturnValue(
      new Promise<Blob>((resolve) => {
        finish = resolve;
      }),
    );
    render();

    control("export-save").click();
    expect(control("export-save").hasAttribute("disabled")).toBe(true);
    finish(new Blob(["x"]));
    await settle();

    expect(control("export-save").hasAttribute("disabled")).toBe(false);
  });

  it("brings the window's size up to date when the stage is resized", () => {
    const handle = render();
    scale = 4;

    handle.refresh();

    const options = [...control("export-size").querySelectorAll("option")];
    expect(options[1].textContent).toContain("1280 × 960");
  });

  it("keeps the size chosen when it refreshes", () => {
    const handle = render();
    control("export-size").dispatchEvent(
      new CustomEvent("wuik-change", { detail: { value: "window" } }),
    );
    scale = 4;

    handle.refresh();

    expect(control("export-size").getAttribute("value")).toBe("window");
  });

  describe("from the keyboard", () => {
    it("saves the picture as its button does, from the handle", async () => {
      const handle = render();

      handle.save();
      await settle();

      expect(exportPicture).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledTimes(1);
    });

    it("does not start a second export while one is going on", async () => {
      const handle = render();

      handle.save();
      handle.save();
      await settle();

      expect(exportPicture).toHaveBeenCalledTimes(1);
    });

    it("shows its key on the Save button, and follows a rebinding", () => {
      const data = new Map<string, string>();
      const manager = createAppShortcutManager({
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
        removeItem: (key) => void data.delete(key),
        clear: () => data.clear(),
        key: () => null,
        get length() {
          return data.size;
        },
      });
      render({ shortcutManager: manager });

      expect(control("export-save").title).toBe("Save as PNG (S)");
      manager.rebind("save-picture", "P");
      expect(control("export-save").title).toBe("Save as PNG (P)");
    });
  });
});
