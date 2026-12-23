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
});
