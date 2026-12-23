import { describe, expect, it } from "vitest";
import type { LifebarDocument } from "../lifebar/document.ts";
import { type FilesSectionInfo, renderFilesSection } from "./files-section.ts";

const document_: LifebarDocument = {
  sections: [
    { name: "Files", entries: [], line: 1 },
    { name: "Lifebar", entries: [], line: 9 },
  ],
};

function info(overrides: Partial<FilesSectionInfo> = {}): FilesSectionInfo {
  return {
    fileName: "fight.def",
    document: document_,
    warnings: [],
    spriteSheet: { kind: "loading" },
    view: null,
    ...overrides,
  };
}

describe("renderFilesSection", () => {
  it("renders nothing before a lifebar is loaded", () => {
    const root = document.createElement("div");
    renderFilesSection(root, null);
    expect(root.children).toHaveLength(0);
  });

  it("names the lifebar file and every recognized section", () => {
    const root = document.createElement("div");
    renderFilesSection(root, info());

    const tags = Array.from(root.querySelectorAll("wuik-tag")).map(
      (tag) => tag.textContent,
    );
    expect(tags).toEqual(["fight.def", "Files", "Lifebar"]);
    expect(root.textContent).toContain("Recognized sections (2)");
  });

  it("says the sprite sheet is being read while it loads", () => {
    const root = document.createElement("div");
    renderFilesSection(root, info());

    expect(root.textContent).toContain("Reading the sprite sheet…");
  });

  it("says which sprite sheet was paired once it settled", () => {
    const root = document.createElement("div");
    renderFilesSection(
      root,
      info({
        spriteSheet: {
          kind: "settled",
          result: {
            status: "success",
            fileName: "fight.sff",
            relativePath: "pack/fight.sff",
            sffBytes: new Uint8Array(),
            spriteGroups: [{ index: 0, sprites: [] }],
          },
        },
      }),
    );

    expect(root.textContent).toContain("Sprite sheet: fight.sff (1 group).");
  });

  it("says when no sprite sheet was found", () => {
    const root = document.createElement("div");
    renderFilesSection(
      root,
      info({
        spriteSheet: { kind: "settled", result: { status: "none-found" } },
      }),
    );

    expect(root.textContent).toContain("No sprite sheet found in this folder.");
  });

  it("lists each skipped section with its line, and omits the panel when none was skipped", () => {
    const withSkipped = document.createElement("div");
    renderFilesSection(
      withSkipped,
      info({
        warnings: [
          'line 40: unrecognized section "Fx Glow" skipped.',
          "something else entirely",
        ],
      }),
    );

    expect(withSkipped.textContent).toContain("Skipped sections (2)");
    const rows = Array.from(withSkipped.querySelectorAll("li")).map(
      (li) => li.textContent,
    );
    expect(rows).toEqual(["line 40 [Fx Glow]", "something else entirely"]);

    const none = document.createElement("div");
    renderFilesSection(none, info());
    expect(none.textContent).not.toContain("Skipped sections");
  });

  it("says nothing of the preview before the library has answered", () => {
    const root = document.createElement("div");
    renderFilesSection(root, info());
    expect(root.querySelector(".files-section__view")).toBeNull();
  });

  it("names the files the lifebar asks for that could not be loaded", () => {
    const root = document.createElement("div");
    renderFilesSection(
      root,
      info({
        view: {
          error: null,
          sheet: "sff/fight.sff",
          unreadable: [],
          unsupported: [],
          problems: [
            {
              key: "fightfx.sff",
              name: "fightfx.sff",
              error: "file not found",
              refusesLifebar: true,
            },
            {
              key: "snd",
              name: "fight.snd",
              error: "file not found",
              refusesLifebar: true,
            },
          ],
        },
      }),
    );
    const text = root.querySelector(".files-section__view")?.textContent ?? "";
    expect(text).toContain("sff/fight.sff");
    expect(text).toContain("fightfx.sff: file not found");
    // The viewer plays no sound: a missing sound file is not worth a line.
    expect(text).not.toContain("fight.snd");
  });

  it("names what the file asks for and the viewer cannot draw, with where", () => {
    const root = document.createElement("div");
    renderFilesSection(
      root,
      info({
        view: {
          error: null,
          sheet: "fight.sff",
          unreadable: [],
          problems: [],
          unsupported: [
            {
              kind: "rotation",
              count: 7,
              where: [
                { section: "Lifebar", line: 12 },
                { section: "Lifebar", line: 14 },
                { section: "Lifebar", line: 16 },
                { section: "Lifebar", line: 18 },
                { section: "Lifebar", line: 20 },
                { section: "Lifebar", line: 22 },
                { section: "Lifebar", line: 24 },
              ],
            },
            {
              kind: "truetype",
              count: 1,
              where: [{ section: "Files", line: 9 }],
            },
          ],
        },
      }),
    );
    const text =
      root.querySelector(".files-section__unsupported")?.textContent ?? "";
    expect(text).toContain("Rotated or projected elements");
    expect(text).toContain("7");
    expect(text).toContain("[Lifebar] line 12");
    expect(text).toContain("and 2 more");
    expect(text).toContain("TrueType fonts");
    expect(text).toContain("[Files] line 9");
  });

  it("shows why the library could not open the lifebar", () => {
    const root = document.createElement("div");
    renderFilesSection(
      root,
      info({
        view: {
          error: "no sheet",
          sheet: null,
          unreadable: [],
          problems: [],
          unsupported: [],
        },
      }),
    );
    expect(root.querySelector(".files-section__view")?.textContent).toContain(
      "no sheet",
    );
  });
});
