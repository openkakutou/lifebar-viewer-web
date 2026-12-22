import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { resetLifebarBridgeForTests } from "../wasm/lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "../wasm/lifebar-wasm-test-options.ts";
import { readLifebar } from "./read.ts";

const testdataDir = path.resolve(import.meta.dirname, "testdata");
function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(path.join(testdataDir, name)));
}

// Wrapped in `new Uint8Array(...)`: see src/wasm/lifebar-bridge.test.ts.
function read(text: string) {
  return readLifebar(
    new Uint8Array(new TextEncoder().encode(text)),
    lifebarWasmTestOptions,
  );
}

beforeEach(() => {
  resetLifebarBridgeForTests();
});

describe("readLifebar", () => {
  it("reads a well-formed MUGEN-style lifebar file into recognized sections", async () => {
    const result = await read(
      [
        "[Files]",
        "font1 = font.def",
        "",
        "[P1 Life Bar]",
        "pos = 27,17",
        "range.x = 0, 165",
      ].join("\n"),
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.document.sections.map((section) => section.name)).toEqual([
      "Files",
      "P1 Life Bar",
    ]);
    expect(result.document.sections[1].entries).toEqual([
      { key: "pos", value: "27,17", line: 5 },
      { key: "range.x", value: "0, 165", line: 6 },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("excludes an unrecognized section from the document and reports it as a warning", async () => {
    const result = await read(
      [
        "[Files]",
        "font1 = font.def",
        "",
        "[Debug Overlay]",
        "enabled = 1",
        "",
        "[Other Thing]",
      ].join("\n"),
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.document.sections.map((section) => section.name)).toEqual([
      "Files",
    ]);
    expect(result.warnings).toEqual([
      'line 4: unrecognized section "Debug Overlay" skipped.',
      'line 7: unrecognized section "Other Thing" skipped.',
    ]);
  });

  it("keeps duplicate section names and duplicate keys as separate entries", async () => {
    const result = await read(
      [
        "[P1 Face]",
        "pos = 0,0",
        "pos = 1,1",
        "",
        "[P1 Face]",
        "pos = 2,2",
      ].join("\n"),
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.document.sections).toHaveLength(2);
    expect(result.document.sections[0].entries).toHaveLength(2);
  });

  it("ends a key at its first space, as Ikemen GO does", async () => {
    const result = await read("[Files]\np1 . pos = 1");

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.document.sections[0].entries).toEqual([
      { key: "p1", value: "1", line: 2 },
    ]);
  });

  it("reads a stray line without '=' inside a section as a key with an empty value instead of failing the file", async () => {
    const result = await read("[Files]\nnot a key value line\nsff = fight.sff");

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.document.sections[0].entries).toEqual([
      { key: "not", value: "", line: 2 },
      { key: "sff", value: "fight.sff", line: 3 },
    ]);
  });

  it("treats a header missing its closing bracket as no header, so the lines after it belong to no section", async () => {
    const result = await read("[Files\nfont1 = font.def");

    expect(result).toEqual({
      status: "success",
      document: { sections: [] },
      warnings: [],
    });
  });

  it("returns an explicit empty document for empty or comment-only input", async () => {
    expect(await read("")).toEqual({
      status: "success",
      document: { sections: [] },
      warnings: [],
    });
    expect(await read("\n; just a comment\n   \n")).toEqual({
      status: "success",
      document: { sections: [] },
      warnings: [],
    });
  });

  it("reports an error reported by the module as an error status", async () => {
    const result = await readLifebar(
      "not bytes" as unknown as Uint8Array,
      lifebarWasmTestOptions,
    );

    expect(result).toEqual({
      status: "error",
      message: expect.stringContaining("OpenKakutouLifebar.document"),
    });
  });

  it("rejects when the WASM module cannot be brought up", async () => {
    await expect(
      readLifebar(new Uint8Array(), {
        fetchWasmExecSource: async () => {
          throw new Error("assets missing");
        },
      }),
    ).rejects.toThrow("assets missing");
  });
});

// Fixture-driven compatibility against real, hand-authored community files
// (backlog item 006), now read through the shared lifebar library. See
// testdata/README.md for what each fixture is and where it came from.
// `Info`, `FightFx`, embedded `Begin Action N` animation blocks and the
// `Guardbar`/`Stunbar` families stay unrecognized on purpose.
describe("readLifebar — real-file fixtures (item 006)", () => {
  it("reads a real classic-MUGEN-convention pack, asserting its actual recognized structure", async () => {
    const result = await readLifebar(
      fixture("mfj2-classic-mugen-fixture.def"),
      lifebarWasmTestOptions,
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");

    expect(result.document.sections.map((section) => section.name)).toEqual([
      "Files",
      "Lifebar",
      "Powerbar",
      "Combo",
      "WinIcon",
    ]);

    const files = result.document.sections[0];
    expect(files.line).toBe(10);
    expect(files.entries).toEqual([
      { key: "sff", value: "sff/fight.sff", line: 11 },
      { key: "snd", value: "snd/fight.snd", line: 12 },
      { key: "font1", value: "font/p1power.fnt", line: 13 },
      { key: "font2", value: "font/p2power.fnt", line: 14 },
      { key: "font3", value: "font/14x14.fnt", line: 15 },
      { key: "font4", value: "font/14x14-2.fnt", line: 16 },
      { key: "font5", value: "font/timer.fnt", line: 17 },
      { key: "font6", value: "font/counter.fnt", line: 18 },
      { key: "font7", value: "font/18x18.fnt", line: 19 },
      { key: "font8", value: "font/18x18-2.fnt", line: 20 },
      { key: "fightfx.sff", value: "sff/fightfx.sff", line: 21 },
      { key: "fightfx.air", value: "sff/fightfx.air", line: 22 },
      { key: "common.snd", value: "snd/common.snd", line: 23 },
    ]);

    const combo = result.document.sections[3];
    expect(combo.line).toBe(217);
    expect(combo.entries).toEqual([
      { key: "team1.pos", value: "60, 172", line: 219 },
      { key: "team1.start.x", value: "-80", line: 220 },
      { key: "team1.text.font", value: "6,0", line: 221 },
      { key: "team1.text.text", value: "%iH", line: 222 },
      { key: "team1.text.offset", value: "0,0", line: 223 },
      { key: "team1.text.layerno", value: "2", line: 224 },
      { key: "team1.displaytime", value: "90", line: 225 },
      { key: "team2.pos", value: "580, 172", line: 227 },
      { key: "team2.start.x", value: "720", line: 228 },
      { key: "team2.text.font", value: "6,0", line: 229 },
      { key: "team2.text.text", value: "%iH", line: 230 },
      { key: "team2.text.offset", value: "0,0", line: 231 },
      { key: "team2.text.layerno", value: "2", line: 232 },
      { key: "team2.displaytime", value: "90", line: 233 },
    ]);

    expect(result.warnings).toEqual([
      'line 3: unrecognized section "Info" skipped.',
      'line 104: unrecognized section "Begin Action 111" skipped.',
      'line 107: unrecognized section "Begin Action 112" skipped.',
      'line 111: unrecognized section "Begin Action 121" skipped.',
      'line 114: unrecognized section "Begin Action 122" skipped.',
      'line 118: unrecognized section "Begin Action 131" skipped.',
      'line 121: unrecognized section "Begin Action 132" skipped.',
    ]);
  });

  it("reads a real Ikemen GO pack with genuine GO-only extensions, asserting its actual recognized structure", async () => {
    const result = await readLifebar(
      fixture("gms-ikemen-go-fixture.def"),
      lifebarWasmTestOptions,
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");

    expect(result.document.sections.map((section) => section.name)).toEqual([
      "Files",
      "Lifebar",
      "Simul_3P Lifebar",
      "Powerbar",
      "Combo",
      "WinIcon",
    ]);

    const files = result.document.sections[0];
    expect(files.entries).toEqual([
      { key: "sff", value: "fight.sff", line: 8 },
      { key: "snd", value: "fight.snd", line: 9 },
      { key: "font1", value: "font/font2.fnt", line: 10 },
      { key: "font2", value: "font/timer.fnt", line: 11 },
      { key: "font3", value: "font/round.fnt", line: 12 },
      { key: "font4", value: "font/combo.fnt", line: 13 },
      { key: "font5", value: "font/wincount.fnt", line: 14 },
      { key: "fightfx.sff", value: "fightfx.sff", line: 15 },
      { key: "fightfx.air", value: "fightfx.air", line: 16 },
      { key: "common.snd", value: "common.snd", line: 17 },
      // A real inline `; comment` after the value is stripped.
      { key: "fx1", value: "gofx.def", line: 18 },
    ]);

    const combo = result.document.sections[4];
    expect(combo.line).toBe(214);
    expect(combo.entries).toHaveLength(30);
    expect(combo.entries[0]).toEqual({
      key: "team1.pos",
      value: "10,98",
      line: 215,
    });
    expect(combo.entries).toContainEqual({
      key: "team2.pos",
      value: "309,98",
      line: 231,
    });
    expect(combo.entries).toContainEqual({
      key: "format.decimal.separator",
      value: ".",
      line: 249,
    });

    expect(result.warnings).toEqual([
      'line 3: unrecognized section "Info" skipped.',
      'line 21: unrecognized section "FightFx" skipped.',
      'line 268: unrecognized section "Guardbar" skipped.',
      'line 299: unrecognized section "Stunbar" skipped.',
    ]);
  });

  it("reads a real Ikemen GO pack using the modern generic section-naming convention, recognizing every in-scope family (backlog item 010)", async () => {
    const result = await readLifebar(
      fixture("vhd-ikemen-go-fixture.def"),
      lifebarWasmTestOptions,
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");

    expect(result.document.sections.map((section) => section.name)).toEqual([
      "Files",
      "Lifebar",
      "Simul Lifebar",
      "Turns Lifebar",
      "Powerbar",
      "Face",
      "Simul Face",
      "Turns Face",
      "Name",
      "Simul Name",
      "Turns Name",
      "Time",
      "Combo",
      "Round",
      "WinIcon",
    ]);

    expect(result.warnings).toEqual([
      'line 9: unrecognized section "Info" skipped.',
      'line 24: unrecognized section "FightFx" skipped.',
      'line 44: unrecognized section "Begin Action 170" skipped.',
      'line 81: unrecognized section "Begin Action 220" skipped.',
      'line 160: unrecognized section "Begin Action 300" skipped.',
    ]);
  });

  it("reads a real fixture truncated mid-section-header as Ikemen GO does, keeping the sections before the cut", async () => {
    const result = await readLifebar(
      fixture("truncated-real-fixture.def"),
      lifebarWasmTestOptions,
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    const files = result.document.sections[0];
    expect(files.name).toBe("Files");
    expect(files.line).toBe(10);
    expect(files.entries).toHaveLength(3);
  });
});
