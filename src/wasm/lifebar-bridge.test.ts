import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { loadSpriteSheet, resetWasmBridgeForTests } from "./bridge.ts";
import {
  readLifebarDocument,
  resetLifebarBridgeForTests,
} from "./lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "./lifebar-wasm-test-options.ts";

function textBytes(text: string): Uint8Array {
  // Wrapped so the bytes are jsdom-realm: see bridge.test.ts.
  return new Uint8Array(new TextEncoder().encode(text));
}

const publicWasmDir = path.resolve(
  import.meta.dirname,
  "..",
  "..",
  "public",
  "wasm",
);
const sffTestOptions = {
  fetchWasmExecSource: async () =>
    readFileSync(path.join(publicWasmDir, "wasm_exec.js"), "utf-8"),
  fetchWasmBytes: async () =>
    new Uint8Array(readFileSync(path.join(publicWasmDir, "sff.wasm"))),
};
const sffBytes = new Uint8Array(
  readFileSync(path.join(import.meta.dirname, "testdata", "v1-basic.sff")),
);

beforeEach(() => {
  resetLifebarBridgeForTests();
  resetWasmBridgeForTests();
});

describe("readLifebarDocument", () => {
  it("returns every section with its entries and 1-indexed lines", async () => {
    const result = await readLifebarDocument(
      textBytes("[Files]\nfont1 = font.def\n\n[Debug Overlay]\nenabled = 1"),
      lifebarWasmTestOptions,
    );

    expect(result).toEqual({
      ok: true,
      document: {
        sections: [
          {
            name: "Files",
            line: 1,
            entries: [{ key: "font1", value: "font.def", line: 2 }],
          },
          {
            name: "Debug Overlay",
            line: 4,
            entries: [{ key: "enabled", value: "1", line: 5 }],
          },
        ],
      },
    });
  });

  it("rejects when the module cannot be fetched, then recovers on a later call", async () => {
    await expect(
      readLifebarDocument(textBytes("[Files]"), {
        ...lifebarWasmTestOptions,
        fetchWasmBytes: async () => {
          throw new Error("network down");
        },
      }),
    ).rejects.toThrow("network down");

    const retry = await readLifebarDocument(
      textBytes("[Files]"),
      lifebarWasmTestOptions,
    );

    expect(retry).toEqual({
      ok: true,
      document: { sections: [{ name: "Files", line: 1, entries: [] }] },
    });
  });

  it("works alongside the sff module in the same process, in either order", async () => {
    const sffBefore = await loadSpriteSheet(sffBytes, sffTestOptions);
    const lifebar = await readLifebarDocument(
      textBytes("[Files]\nsff = fight.sff"),
      lifebarWasmTestOptions,
    );
    const sffAfter = await loadSpriteSheet(sffBytes, sffTestOptions);

    expect(sffBefore.ok).toBe(true);
    expect(lifebar).toEqual({
      ok: true,
      document: {
        sections: [
          {
            name: "Files",
            line: 1,
            entries: [{ key: "sff", value: "fight.sff", line: 2 }],
          },
        ],
      },
    });
    expect(sffAfter).toEqual(sffBefore);
  });
});
