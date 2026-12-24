// This app's keyboard shortcuts: a hit and a message for each player, and the
// picture saved as PNG, registered with `web-ui-kit`'s headless
// `ShortcutManager` as `lifebar-editor`, `stage-editor` and `stage-viewer-web`
// register theirs, and dispatched from one `keydown` listener.
//
// The page keeps its own keys. Every default is a plain digit or letter, so no
// browser shortcut (Ctrl+S, Cmd+1...) matches one, and none is a key the page
// uses (Space, the arrows, Page Up and Down, Home, End, Tab, Enter and Escape,
// which the section list, the buttons, the sliders and the dialogs take).
// A key typed in a field, or chosen in a list (typing "1" in a `<select>`
// jumps to the option that begins with 1), goes to that control.
//
// `ShortcutManager` only tracks bindings; turning a `KeyboardEvent` into the
// combo string it stores is the kit's own unexported `shortcut-key.ts`, whose
// rule `normalizeKeyCombo` below repeats (modifiers Ctrl, Meta, Alt, Shift in
// that order, a single character uppercased).
import type { ShortcutManager } from "@openkakutou/web-ui-kit";
import { t } from "../i18n/i18n.ts";

interface ActionInfo {
  id: string;
  labelKey: string;
  labelDefault: string;
  defaultKey: string;
}

export const APP_SHORTCUT_ACTIONS: readonly ActionInfo[] = [
  {
    id: "hit-1",
    labelKey: "shortcuts.action.hit1",
    labelDefault: "Hit Player 1",
    defaultKey: "1",
  },
  {
    id: "hit-2",
    labelKey: "shortcuts.action.hit2",
    labelDefault: "Hit Player 2",
    defaultKey: "2",
  },
  {
    id: "message-1",
    labelKey: "shortcuts.action.message1",
    labelDefault: "Send the message for Player 1",
    defaultKey: "3",
  },
  {
    id: "message-2",
    labelKey: "shortcuts.action.message2",
    labelDefault: "Send the message for Player 2",
    defaultKey: "4",
  },
  {
    id: "save-picture",
    labelKey: "shortcuts.action.savePicture",
    labelDefault: "Save the picture as PNG",
    defaultKey: "S",
  },
];

export interface AppShortcutHandlers {
  /** `side` is 0 for Player 1, 1 for Player 2. */
  onHit: (side: 0 | 1) => void;
  onMessage: (side: 0 | 1) => void;
  onSavePicture: () => void;
}

/** Registers every action on `manager`, in the language now in use, with its saved or default key. Registering again (a language switch) renames them and keeps the keys. */
export function registerAppShortcuts(manager: ShortcutManager): void {
  for (const action of APP_SHORTCUT_ACTIONS) {
    manager.register({
      id: action.id,
      label: t(action.labelKey, action.labelDefault),
      defaultKey: action.defaultKey,
    });
  }
}

const TEXT_ENTRY_INPUT_TYPES = new Set([
  "text",
  "number",
  "email",
  "url",
  "tel",
  "password",
  "search",
  "date",
  "datetime-local",
  "month",
  "time",
  "week",
]);

/**
 * True when a key typed at `target` means something to it: a text field, a text
 * area, a list (type-ahead) or an editable region. A button, a range and the
 * page itself give a letter no meaning.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  if (target.tagName === "INPUT") {
    const type = (target as HTMLInputElement).type || "text";
    return TEXT_ENTRY_INPUT_TYPES.has(type);
  }
  return (
    target.closest('[contenteditable]:not([contenteditable="false"])') !== null
  );
}

const MODIFIER_KEY_NAMES = new Set(["Shift", "Control", "Alt", "Meta"]);

interface ComboSourceEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

function normalizeKeyCombo(event: ComboSourceEvent): string | undefined {
  if (MODIFIER_KEY_NAMES.has(event.key)) return undefined;
  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.metaKey) parts.push("Meta");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
  return parts.join("+");
}

/** The action that owns the combo `event` is now: the live binding, default or rebound. */
export function resolveAppShortcutActionId(
  manager: ShortcutManager,
  event: ComboSourceEvent,
): string | undefined {
  const combo = normalizeKeyCombo(event);
  if (combo === undefined) return undefined;
  return manager.list().find((binding) => binding.key === combo)?.id;
}

/**
 * Calls the handler of the action whose key was pressed and stops the page's
 * own use of that key. Returns whether it acted. It does nothing for an event
 * already handled (the shortcuts panel's rebinding capture calls
 * `preventDefault()` on the key it takes but lets it bubble: without this guard
 * the key that rebinds an action would also fire it) and for a key typed where
 * it means something else.
 */
export function handleAppShortcutKeydown(
  event: KeyboardEvent,
  manager: ShortcutManager,
  handlers: AppShortcutHandlers,
): boolean {
  if (event.defaultPrevented) return false;
  // A kit control keeps its `<select>` or `<input>` in a shadow root, where the
  // event is retargeted to the control itself: the real target is first in the path.
  const target = event.composedPath()[0] ?? event.target;
  if (isEditableTarget(target)) return false;
  const actionId = resolveAppShortcutActionId(manager, event);
  if (actionId === undefined) return false;

  const byAction: Record<string, () => void> = {
    "hit-1": () => handlers.onHit(0),
    "hit-2": () => handlers.onHit(1),
    "message-1": () => handlers.onMessage(0),
    "message-2": () => handlers.onMessage(1),
    "save-picture": handlers.onSavePicture,
  };
  const handler = byAction[actionId];
  if (handler === undefined) return false;
  event.preventDefault();
  handler();
  return true;
}
