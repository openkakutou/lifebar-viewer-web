import "@openkakutou/web-ui-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initAppI18n } from "../i18n/i18n.ts";
import { renderLaunchScreen } from "./launch-screen.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("renderLaunchScreen", () => {
  it("names the app as the page's heading and says what it does in one sentence", () => {
    const root = document.createElement("div");
    renderLaunchScreen(root, { onLoaded: vi.fn() });

    expect(root.querySelector("h1")?.textContent).toBe("Lifebar Viewer");
    expect(root.querySelector(".launch-screen__intro")?.textContent).toBe(
      "See a MUGEN or Ikemen GO lifebar the way a match shows it, try its life, power and combo values, and check what it is made of.",
    );
  });

  it("offers one folder drop zone and no other control but the language switcher", () => {
    const root = document.createElement("div");
    renderLaunchScreen(root, { onLoaded: vi.fn() });

    expect(root.querySelectorAll("wuik-file-drop-zone")).toHaveLength(1);
    expect(root.querySelector("input")).toBeNull();
    expect(root.querySelector("wuik-locale-switcher")).not.toBeNull();
  });

  it("lists one line per section of the viewer, in the section list's own words", () => {
    const root = document.createElement("div");
    renderLaunchScreen(root, { onLoaded: vi.fn() });

    const lines = Array.from(root.querySelectorAll("li")).map(
      (li) => li.textContent,
    );
    expect(lines).toEqual([
      "Preview: see the lifebar as its sprites place it and move its life, power and combo values.",
      "Elements: list every part the viewer recognized, with its position and sprite layers.",
      "Files: check the lifebar file, its sprite sheet and the sections that were skipped.",
    ]);
  });

  it("translates the intro and the section lines when the language changes", async () => {
    const instance = await initAppI18n();
    const root = document.createElement("div");
    renderLaunchScreen(root, { onLoaded: vi.fn() });
    try {
      await instance.changeLanguage("fr");

      expect(
        root.querySelector(".launch-screen__intro")?.textContent,
      ).toContain("Voyez une barre de vie MUGEN ou Ikemen GO");
      expect(root.querySelector("li")?.textContent).toMatch(/^Aperçu: voir/);
    } finally {
      await instance.changeLanguage("en");
      window.localStorage.clear();
    }
  });
});
