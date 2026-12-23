// What a lifebar file asks for that the viewer does not draw yet, read from
// the lifebar's own text so the Files section can name it: palette effects
// (tints), slanted or turned elements, blends of animation frames and
// TrueType fonts. The library's list holds none of them (its decision 006:
// the lifebar's palette effects are parsed but not yet composed, and a
// TrueType text is the built-in font's), so the preview draws the lifebar
// without them.

export type UnsupportedKind = "tint" | "slant" | "blend" | "truetype";

export interface UnsupportedPlace {
  section: string;
  line: number;
}

export interface Unsupported {
  kind: UnsupportedKind;
  count: number;
  where: UnsupportedPlace[];
}

const KIND_ORDER: UnsupportedKind[] = ["tint", "slant", "blend", "truetype"];

const SECTION_HEADER = /^\s*\[([^\]]*)\]?/;
const KEY_VALUE = /^\s*([^=;\s][^=;]*?)\s*=\s*([^;]*)/;
const TINT_KEY = /(^|\.)palfx\.[a-z]/i;
const SLANT_KEY = /(^|\.)(xshear|yshear|angle|xangle|yangle)$/i;
const FONT_KEY = /^font\d+$/i;
const BLEND_FLAG = /^(a\d*|s|sa|as\d*(d\d*)?)$/i;
const BEGIN_ACTION = /^begin\s+action\b/i;

function baseName(path: string): string {
  const parts = path.trim().replace(/\\/g, "/").split("/");
  return parts[parts.length - 1];
}

function isTrueTypeFont(
  value: string,
  readText: (name: string) => string | null,
): boolean {
  const name = baseName(value);
  const lower = name.toLowerCase();
  if (lower.endsWith(".ttf") || lower.endsWith(".otf")) return true;
  if (!lower.endsWith(".def")) return false;
  const text = readText(name);
  return text !== null && /^\s*type\s*=\s*truetype/im.test(text);
}

/** Whether an animation frame line (`group,image,x,y,time,flip,blend`) asks for a blend. */
function frameBlends(line: string): boolean {
  const fields = line.split(";")[0].split(",");
  if (fields.length < 7) return false;
  return BLEND_FLAG.test(fields[6].trim());
}

/**
 * Reads `defText` for what the viewer cannot draw. `readText` gives the text
 * of a font definition of the folder by file name, `null` when it has none.
 */
export function findUnsupported(
  defText: string,
  readText: (name: string) => string | null,
): Unsupported[] {
  const places = new Map<UnsupportedKind, UnsupportedPlace[]>();
  const note = (kind: UnsupportedKind, section: string, line: number): void => {
    const list = places.get(kind) ?? [];
    list.push({ section, line });
    places.set(kind, list);
  };

  let section = "";
  defText.split(/\r\n|\r|\n/).forEach((text, index) => {
    const line = index + 1;
    const header = text.match(SECTION_HEADER);
    if (header !== null && text.trim().startsWith("[")) {
      section = header[1].trim();
      return;
    }
    if (BEGIN_ACTION.test(section)) {
      if (frameBlends(text)) note("blend", section, line);
      return;
    }
    const entry = text.match(KEY_VALUE);
    if (entry === null) return;
    const key = entry[1].trim();
    if (TINT_KEY.test(key)) note("tint", section, line);
    if (SLANT_KEY.test(key)) note("slant", section, line);
    if (FONT_KEY.test(key) && isTrueTypeFont(entry[2], readText)) {
      note("truetype", section, line);
    }
  });

  return KIND_ORDER.flatMap((kind): Unsupported[] => {
    const where = places.get(kind);
    if (where === undefined) return [];
    return [{ kind, count: where.length, where }];
  });
}
