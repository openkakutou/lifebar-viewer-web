// The picture export beside the preview: a size, a transparent ground, a
// button, and a line that says what happened.
import type { ShortcutManager } from "@openkakutou/web-ui-kit";
import { t } from "../i18n/i18n.ts";
import { bindShortcutLabel } from "../shortcuts/shortcut-label.ts";
import {
  type PictureSize,
  pictureFileName,
  saveBlob,
} from "./export-picture.ts";
import type { PictureRequest } from "./lifebar-preview.ts";

export interface ExportControlsOptions {
  /** The sizes on offer now: the window's one follows the stage. */
  sizes(): PictureSize[];
  /** The name of the opened lifebar's file, which names the picture. */
  fileBase(): string;
  exportPicture(request: PictureRequest): Promise<Blob>;
  /** Hands the picture to the browser; injectable for tests. */
  save?(blob: Blob, name: string): void;
  /** Shows the live key of the Save button when given. */
  shortcutManager?: ShortcutManager;
}

export interface ExportControlsHandle {
  /** The stage changed size or the lifebar changed: offer the sizes as they are now. */
  refresh(): void;
  /** Saves the picture as pressing the button does (nothing while an export is going on). */
  save(): void;
}

function sizeLabel(size: PictureSize): string {
  const dimensions = `${size.width} × ${size.height}`;
  if (size.id === "lifebar") {
    return t("export.sizeLifebar", "Lifebar's size ({{size}})", {
      size: dimensions,
    });
  }
  return t("export.sizeWindow", "Window's size ({{size}})", {
    size: dimensions,
  });
}

function failure(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function renderExportControls(
  root: HTMLElement,
  options: ExportControlsOptions,
): ExportControlsHandle {
  root.replaceChildren();
  root.classList.add("export-controls");
  const save = options.save ?? saveBlob;
  let chosen: PictureSize["id"] = "lifebar";
  let transparent = false;

  const select = document.createElement("wuik-select");
  select.dataset.control = "export-size";
  select.setAttribute("label", t("export.size", "Picture size"));
  select.addEventListener("wuik-change", (event) => {
    chosen = (event as CustomEvent<{ value: string }>).detail
      .value as PictureSize["id"];
  });

  const ground = document.createElement("wuik-switch");
  ground.dataset.control = "export-transparent";
  ground.setAttribute(
    "label",
    t("export.transparent", "Transparent background"),
  );
  ground.addEventListener("wuik-change", (event) => {
    transparent = Boolean(
      (event as CustomEvent<{ checked: boolean }>).detail.checked,
    );
  });

  const button = document.createElement("wuik-button");
  button.dataset.control = "export-save";
  button.setAttribute("variant", "primary");
  button.textContent = t("export.save", "Save as PNG");

  const status = document.createElement("p");
  status.className = "export-controls__status";
  status.setAttribute("role", "status");

  function say(message: string, error: boolean): void {
    status.textContent = message;
    status.classList.toggle("export-controls__status--error", error);
  }

  function refresh(): void {
    const sizes = options.sizes();
    if (!sizes.some((size) => size.id === chosen)) chosen = sizes[0].id;
    select.replaceChildren();
    for (const size of sizes) {
      const child = document.createElement("option");
      child.value = size.id;
      child.textContent = sizeLabel(size);
      select.appendChild(child);
    }
    select.setAttribute("value", chosen);
  }

  button.addEventListener("click", async () => {
    const size = options.sizes().find((candidate) => candidate.id === chosen);
    if (size === undefined || button.hasAttribute("disabled")) return;
    button.setAttribute("disabled", "");
    say("", false);
    try {
      const blob = await options.exportPicture({
        scale: size.scale,
        transparent,
      });
      const name = pictureFileName(options.fileBase(), size, transparent);
      save(blob, name);
      say(t("export.saved", "Saved {{name}}.", { name }), false);
    } catch (error) {
      say(
        t("export.failed", "The picture could not be exported: {{message}}", {
          message: failure(error),
        }),
        true,
      );
    } finally {
      button.removeAttribute("disabled");
    }
  });

  if (options.shortcutManager !== undefined) {
    bindShortcutLabel(
      button,
      options.shortcutManager,
      "save-picture",
      t("export.save", "Save as PNG"),
    );
  }

  refresh();
  root.append(select, ground, button, status);
  return {
    refresh,
    save() {
      button.click();
    },
  };
}
