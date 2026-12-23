// Live value simulation controls (backlog item 005): a `<wuik-slider>` for
// each simulatable section the loaded lifebar actually defines, grouped by
// player. The slider is the only control of a value: it is a native range
// underneath (arrow keys step by 1, Home and End jump to the ends) and shows
// its own value, so a separate number field would only repeat it. Its
// min/max/step/value are set as attributes (not the native `<input>` IDL
// properties, which this component doesn't expose), and it is driven through
// its documented `wuik-input` event rather than a native "input" listener.
// See .ux/decisions/001-lifebar-viewer-structure.md.
import { t } from "../i18n/i18n.ts";
import type { LifebarDocument } from "../lifebar/document.ts";
import {
  type SimulatableSlot,
  clampSimulatedValue,
  defaultSimulatedValue,
  detectSimulatableSlots,
} from "./simulated-values.ts";

/**
 * The translated label shown for a slot. `slot.label` (pure logic, never
 * translated -- .vibe/decisions/007) is always passed as the `t()`
 * `defaultValue`, so the rendered English text is identical whichever path
 * `t()` takes.
 */
function slotLabel(slot: SimulatableSlot): string {
  const player = String(slot.player);
  switch (slot.kind) {
    case "life":
      return t("simulation.lifeLabel", slot.label, { player });
    case "power":
      return t("simulation.powerLabel", slot.label, { player });
    case "combo":
      return t("simulation.comboLabel", slot.label);
  }
}

const RANGE_BOUNDS: Record<
  SimulatableSlot["kind"],
  { min: number; max: number }
> = {
  life: { min: 0, max: 100 },
  power: { min: 0, max: 100 },
  combo: { min: 0, max: 50 },
};

/** Renders live value simulation controls into `root`, replacing its previous content. */
export function renderSimulationControls(
  root: HTMLElement,
  document_: LifebarDocument | null,
  values: Readonly<Record<string, number>>,
  onChange: (key: string, value: number) => void,
): void {
  root.replaceChildren();
  if (document_ === null) return;

  const slots = detectSimulatableSlots(document_);
  if (slots.length === 0) {
    const empty = document.createElement("p");
    empty.className = "simulation-controls__empty";
    empty.textContent = t(
      "simulation.empty",
      "This lifebar has no life, power or combo section to try.",
    );
    root.appendChild(empty);
    return;
  }

  const container = document.createElement("div");
  container.className = "simulation-controls";

  // One group per kind of value (life, power, combo), in the order each kind
  // first appears, so both players' values of a kind sit together.
  const groups = new Map<SimulatableSlot["kind"], HTMLElement>();
  for (const slot of slots) {
    let group = groups.get(slot.kind);
    if (group === undefined) {
      group = buildGroup(slot.kind);
      groups.set(slot.kind, group);
      container.appendChild(group);
    }
    group.appendChild(buildSlotRow(slot, values[slot.key], onChange));
  }

  root.appendChild(container);
}

function buildGroup(kind: SimulatableSlot["kind"]): HTMLElement {
  const group = document.createElement("div");
  group.className = "simulation-controls__group";
  // The combo has one row, named by its own label: a heading would repeat it.
  if (kind === "life") {
    const heading = document.createElement("h4");
    heading.textContent = t("simulation.lifeHeading", "Life");
    group.appendChild(heading);
  }
  if (kind === "power") {
    const heading = document.createElement("h4");
    heading.textContent = t("simulation.powerHeading", "Power");
    group.appendChild(heading);
  }
  return group;
}

/** The short label of a row: its player, or "Combo" for the one value no player owns. */
function rowLabel(slot: SimulatableSlot): string {
  if (slot.player === null) {
    return t("simulation.comboLabel", slot.label);
  }
  return t("simulation.playerHeading", `P${slot.player}`, {
    player: String(slot.player),
  });
}

function buildSlotRow(
  slot: SimulatableSlot,
  initialValue: number | undefined,
  onChange: (key: string, value: number) => void,
): HTMLElement {
  const { min, max } = RANGE_BOUNDS[slot.kind];
  const startValue = clampSimulatedValue(
    slot.kind,
    initialValue ?? defaultSimulatedValue(slot.kind),
  );

  const row = document.createElement("div");
  row.className = "simulation-controls__row";

  const label = document.createElement("span");
  label.className = "simulation-controls__label";
  label.textContent = rowLabel(slot);
  row.appendChild(label);

  const range = document.createElement("wuik-slider");
  range.setAttribute("min", String(min));
  range.setAttribute("max", String(max));
  range.setAttribute("step", "1");
  range.setAttribute("value", String(startValue));
  range.setAttribute("label", slotLabel(slot));
  range.dataset.slotKey = slot.key;
  row.appendChild(range);

  range.addEventListener("wuik-input", (event) => {
    const raw = Number((event as CustomEvent<{ value: number }>).detail.value);
    const clamped = clampSimulatedValue(slot.kind, raw);
    range.setAttribute("value", String(clamped));
    onChange(slot.key, clamped);
  });

  return row;
}
