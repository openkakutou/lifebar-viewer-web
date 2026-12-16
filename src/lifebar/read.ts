// Reads a MUGEN/Ikemen GO lifebar `.def` file into a LifebarDocument through
// the shared `lifebar` library (see
// .vibe/decisions/012-lifebar-read-through-shared-library-document.md): the
// library returns every section it finds, following Ikemen GO's reading
// rules; this app keeps only the section families it recognizes
// (known-sections.ts) and reports every other one as a warning instead — see
// .vibe/decisions/002-folder-only-input-and-warn-on-unrecognized-sections.md.
import {
  type LifebarBridgeOptions,
  readLifebarDocument,
} from "../wasm/lifebar-bridge.ts";
import type { LifebarDocument, LifebarSection } from "./document.ts";
import { isKnownSectionName } from "./known-sections.ts";

export type LifebarReadResult =
  | { status: "success"; document: LifebarDocument; warnings: string[] }
  | { status: "error"; message: string };

/**
 * Reads `bytes` into a LifebarDocument. An empty (or comment-only) input
 * returns an explicit empty document, not an error. Rejects when the WASM
 * module itself cannot be brought up, as `readLifebarDocument` does.
 */
export async function readLifebar(
  bytes: Uint8Array,
  options: LifebarBridgeOptions = {},
): Promise<LifebarReadResult> {
  const result = await readLifebarDocument(bytes, options);
  if (!result.ok) {
    return { status: "error", message: result.error };
  }

  const sections: LifebarSection[] = [];
  const warnings: string[] = [];
  for (const section of result.document.sections) {
    if (isKnownSectionName(section.name)) {
      sections.push(section);
    } else {
      warnings.push(
        `line ${section.line}: unrecognized section "${section.name}" skipped.`,
      );
    }
  }

  return { status: "success", document: { sections }, warnings };
}
