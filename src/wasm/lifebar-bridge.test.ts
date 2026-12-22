import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  loadSpriteSheet,
  readLifebarDocument,
  resetLifebarBridgeForTests,
  resolveSpritePixels,
} from "./lifebar-bridge.ts";
import { lifebarWasmTestOptions } from "./lifebar-wasm-test-options.ts";

function textBytes(text: string): Uint8Array {
  // Wrapped in `new Uint8Array(...)`: under jsdom, TextEncoder is a Node-realm
  // polyfill whose output fails the module's jsdom-realm `instanceof` checks.
  return new Uint8Array(new TextEncoder().encode(text));
}

const sffBytes = new Uint8Array(
  readFileSync(path.join(import.meta.dirname, "testdata", "v1-basic.sff")),
);

beforeEach(() => {
  resetLifebarBridgeForTests();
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
});

describe("loadSpriteSheet", () => {
  it("loads and instantiates the WASM module and returns typed sprite groups for valid input", async () => {
    const result = await loadSpriteSheet(sffBytes, lifebarWasmTestOptions);

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok result");
    expect(result.spriteGroups).toEqual([
      {
        index: 0,
        sprites: [
          {
            group: 0,
            image: 0,
            width: 57,
            height: 103,
            axisX: 25,
            axisY: 99,
            palette: 0,
          },
        ],
      },
    ]);
  });

  it("returns a typed error instead of throwing when the bytes are malformed", async () => {
    const garbageBytes = textBytes("this is not a valid .sff file");

    const result = await loadSpriteSheet(garbageBytes, lifebarWasmTestOptions);

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected error result");
    expect(result.error.length).toBeGreaterThan(0);
  });

  it("returns a typed error instead of throwing for empty input", async () => {
    const result = await loadSpriteSheet(
      new Uint8Array(0),
      lifebarWasmTestOptions,
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected error result");
    expect(typeof result.error).toBe("string");
    expect(result.error.length).toBeGreaterThan(0);
  });

  it("still returns a correct result after a prior call reported an error", async () => {
    const errorResult = await loadSpriteSheet(
      textBytes("garbage"),
      lifebarWasmTestOptions,
    );
    expect(errorResult.ok).toBe(false);

    const okResult = await loadSpriteSheet(sffBytes, lifebarWasmTestOptions);

    expect(okResult.ok).toBe(true);
    if (!okResult.ok) throw new Error("expected ok result");
    expect(okResult.spriteGroups).toHaveLength(1);
  });

  it("reuses the same WASM instantiation across repeated calls instead of re-fetching", async () => {
    let wasmExecFetchCount = 0;
    let wasmBytesFetchCount = 0;
    const countingOptions = {
      fetchWasmExecSource: async () => {
        wasmExecFetchCount++;
        return lifebarWasmTestOptions.fetchWasmExecSource();
      },
      fetchWasmBytes: async () => {
        wasmBytesFetchCount++;
        return lifebarWasmTestOptions.fetchWasmBytes();
      },
    };

    await loadSpriteSheet(sffBytes, countingOptions);
    await loadSpriteSheet(sffBytes, countingOptions);

    expect(wasmExecFetchCount).toBe(1);
    expect(wasmBytesFetchCount).toBe(1);
  });

  it("propagates a fetch failure (e.g. WASM assets not downloaded) instead of hanging or returning a false success", async () => {
    const failingOptions = {
      fetchWasmExecSource: async () => {
        throw new Error("404 not found: ./wasm/lifebar/wasm_exec.js");
      },
      fetchWasmBytes: lifebarWasmTestOptions.fetchWasmBytes,
    };

    await expect(loadSpriteSheet(sffBytes, failingOptions)).rejects.toThrow(
      "404 not found",
    );
  });
});

describe("resolveSpritePixels", () => {
  it("decodes a real sprite's pixels at its correct dimensions", async () => {
    const [result] = await resolveSpritePixels(
      sffBytes,
      [[0, 0]],
      null,
      lifebarWasmTestOptions,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok result");
    expect(result.width).toBe(57);
    expect(result.height).toBe(103);
    expect(result.pixels).toBeInstanceOf(Uint8Array);
    expect(result.pixels.length).toBe(57 * 103 * 4);
  });

  it("decodes several sprites in one batched call, one typed result per request in order", async () => {
    const results = await resolveSpritePixels(
      sffBytes,
      [
        [0, 0],
        [999, 999],
      ],
      null,
      lifebarWasmTestOptions,
    );

    expect(results).toHaveLength(2);
    expect(results[0].ok).toBe(true);
    expect(results[1].ok).toBe(false);
  });

  it("returns a distinguishable error for a sprite that doesn't exist, instead of throwing", async () => {
    const [result] = await resolveSpritePixels(
      sffBytes,
      [[999, 999]],
      null,
      lifebarWasmTestOptions,
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected error result");
    expect(result.error).toContain("sprite not found");
  });

  it("returns a typed error instead of throwing for malformed sffBytes", async () => {
    const garbageBytes = textBytes("this is not a valid .sff file");

    const [result] = await resolveSpritePixels(
      garbageBytes,
      [[0, 0]],
      null,
      lifebarWasmTestOptions,
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected error result");
    expect(result.error.length).toBeGreaterThan(0);
  });
});

describe("resolveSpritePixels after an internal module error", () => {
  it("answers every request with the module's error when one request panics the call", async () => {
    // A null request makes the module panic mid-batch; it recovers into a
    // single error entry, not one entry per request.
    const results = await resolveSpritePixels(
      sffBytes,
      [[0, 0], null as unknown as [number, number]],
      null,
      lifebarWasmTestOptions,
    );

    expect(results).toHaveLength(2);
    expect(results.map((r) => r.ok)).toEqual([false, false]);
    const first = results[0];
    if (first.ok) throw new Error("expected error result");
    expect(first.error).toContain("invalid argument");
  });
});
