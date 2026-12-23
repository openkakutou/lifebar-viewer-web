import { describe, expect, it } from "vitest";
import { findUnsupported } from "./unsupported.ts";

const none = () => null;

describe("findUnsupported", () => {
  it("is empty for a lifebar that asks for nothing the viewer cannot draw", () => {
    const def = "[Lifebar]\np1.pos = 8,8\np1.front.spr = 2,0\n";
    expect(findUnsupported(def, none)).toEqual([]);
  });

  it("names a palette effect (tint) with its section and line, not the palette sharing key", () => {
    const def = [
      "[Lifebar]",
      "p1.pos = 8,8",
      "p1.front.palfx.add = 10,10,10",
      "p1.face.palfxshare = 1",
      "p2.front.palfx.mul = 200,200,200",
    ].join("\n");
    expect(findUnsupported(def, none)).toEqual([
      {
        kind: "tint",
        count: 2,
        where: [
          { section: "Lifebar", line: 3 },
          { section: "Lifebar", line: 5 },
        ],
      },
    ]);
  });

  it("names a slanted element by its shear or angle key", () => {
    const def = "[Powerbar]\np1.front.xshear = 0.3\n[Time]\nangle = 5\n";
    const [slant] = findUnsupported(def, none);
    expect(slant.kind).toBe("slant");
    expect(slant.where).toEqual([
      { section: "Powerbar", line: 2 },
      { section: "Time", line: 4 },
    ]);
  });

  it("names the blend an animation frame asks for, and only on a frame line", () => {
    const def = [
      "[Begin Action 10]",
      "Clsn2: 1",
      " Clsn2[0] = 0,0,1,1",
      "0,0, 0,0, 5, , A",
      "0,1, 0,0, 5, H, AS128D128",
      "0,2, 0,0, 5",
      "[Begin Action 11]",
      "0,0, 0,0, 5, , S",
    ].join("\n");
    const [blend] = findUnsupported(def, none);
    expect(blend.kind).toBe("blend");
    expect(blend.count).toBe(3);
    expect(blend.where[0]).toEqual({ section: "Begin Action 10", line: 4 });
  });

  it("names a TrueType font whether the file names the font or its definition does", () => {
    const def =
      "[Files]\nfont1 = font/big.ttf\nfont2 = font/name.def\nfont3 = font/num.fnt\n";
    const texts: Record<string, string> = {
      "name.def": "[FNT Def]\nType = truetype\nFile = x.ttf",
      "num.fnt": "binary",
    };
    const found = findUnsupported(def, (name) => texts[name] ?? null);
    expect(found).toEqual([
      {
        kind: "truetype",
        count: 2,
        where: [
          { section: "Files", line: 2 },
          { section: "Files", line: 3 },
        ],
      },
    ]);
  });
});
