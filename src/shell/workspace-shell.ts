// The workspace shell (backlog item 013): a toolbar and a vertical section
// list -- Preview, Elements, Files -- with exactly one section visible at a
// time and no page-level scroll. See .ux/screens/workspace-shell.md and
// .ux/decisions/001-lifebar-viewer-structure.md.
//
// The Preview section is the heart of the app: the lifebar as a match draws
// it (the library composes the list, a canvas paints it) takes all the room
// there is and the states to try sit beside it, acting at once. The Elements
// section lists what the lifebar is made of; selecting an element there
// outlines it where the preview draws it. The sections stay mounted when
// hidden, so a selection and the states survive a switch.
import type { TabChangeDetail } from "@openkakutou/web-ui-kit";
import { getLifebarDocument } from "../document/lifebar-document-store.ts";
import { getSffSpriteSheet } from "../document/sff-sprite-sheet-store.ts";
import {
  type ElementSelection,
  type ElementsPanelHandle,
  renderElementsPanel,
} from "../elements/elements-panel.ts";
import {
  type LifebarElement,
  detectFaceScale,
  detectFeatures,
  detectLocalcoordWidth,
  elementShownInMode,
  spriteKeysOf,
} from "../elements/lifebar-elements.ts";
import { getI18n, onLocaleChange, t } from "../i18n/i18n.ts";
import type { GatheredFile } from "../input/folder-entries.ts";
import {
  type LifebarFolderInputViewOptions,
  renderLifebarFolderInput,
} from "../input/lifebar-folder-input-view.ts";
import { readFileAsBytes } from "../input/sprite-sheet-folder-input.ts";
import {
  type ExportControlsHandle,
  renderExportControls,
} from "../preview/export-controls.ts";
import { pictureSizes } from "../preview/export-picture.ts";
import {
  type LifebarPreview,
  createLifebarPreview,
} from "../preview/lifebar-preview.ts";
import {
  type MatchControls,
  defaultMatchControls,
} from "../preview/match-state.ts";
import {
  SCREENPACK_SIZES,
  lifebarNamesItsSize,
  screenpackSizeFromFolder,
} from "../preview/screenpack.ts";
import { standInSize } from "../preview/stand-in.ts";
import {
  type StateControlsHandle,
  renderStateControls,
} from "../preview/state-controls.ts";
import { type Unsupported, findUnsupported } from "../preview/unsupported.ts";
import { collectViewFiles } from "../preview/view-files.ts";
import { appShortcutManager } from "../shortcuts/app-shortcut-manager.ts";
import {
  handleAppShortcutKeydown,
  registerAppShortcuts,
} from "../shortcuts/app-shortcuts.ts";
import {
  type LifebarBridgeOptions,
  closeLifebarView,
  openLifebarView,
} from "../wasm/lifebar-bridge.ts";
import {
  type SpriteSheetState,
  type ViewReport,
  renderFilesSection,
} from "./files-section.ts";
import { createThemeSwitch } from "./theme.ts";

// The app's own brand name -- a proper noun, deliberately never translated
// (see .vibe/decisions/007-i18n-integration-approach.md).
const APP_TITLE = "Lifebar Viewer";

// The kit's own `<wuik-app-shell>` restacks at this width; the section list
// turns into a horizontal strip at the same point (it is a media query for
// `matchMedia`, so it cannot be a design token).
const NARROW_VIEWPORT_QUERY = "(max-width: 640px)";

interface SectionDefinition {
  id: "preview" | "elements" | "files";
  labelKey: string;
  labelDefault: string;
  helpKey: string;
  helpDefault: string;
}

const SECTIONS: readonly SectionDefinition[] = [
  {
    id: "preview",
    labelKey: "shell.section.preview",
    labelDefault: "Preview",
    helpKey: "shell.help.preview",
    helpDefault:
      "The lifebar as a match draws it. Change a state and the preview follows at once.",
  },
  {
    id: "elements",
    labelKey: "shell.section.elements",
    labelDefault: "Elements",
    helpKey: "shell.help.elements",
    helpDefault:
      "Every part of the lifebar the viewer recognized. Select one to see what it is made of and where it sits in the preview.",
  },
  {
    id: "files",
    labelKey: "shell.section.files",
    labelDefault: "Files",
    helpKey: "shell.help.files",
    helpDefault:
      "The lifebar file, its sprite sheet and the sections the viewer read or skipped.",
  },
];

export interface WorkspaceShellOptions {
  /** What the "Open another lifebar" dialog's folder input reports and reads through. */
  input: LifebarFolderInputViewOptions;
  /** Forwarded to the library bridge that opens the lifebar for the preview; injectable for testing. */
  bridgeOptions?: LifebarBridgeOptions;
  /** Reads a file's bytes for the preview; injectable for testing. */
  readFileBytes?: (file: File) => Promise<Uint8Array>;
}

/** The folder a lifebar was loaded from: what opens it for the preview. */
export interface LifebarSource {
  /** The lifebar file's path among `files`. */
  relativePath: string;
  files: readonly GatheredFile[];
}

/** What the app tells the shell as a lifebar and its sprite sheet arrive. */
export interface WorkspaceHandle {
  /** A lifebar was loaded (the first one or a new one): read it from the stores and start over. */
  showLifebar(source: LifebarSource): void;
  /** The sprite sheet of the lifebar settled, or is still being read. */
  setSpriteSheet(state: SpriteSheetState): void;
}

/** Same "torn down at the top of every call" shape as the other screens' subscriptions. */
let currentUnsubscribeLocaleChange: (() => void) | undefined;
let currentStopFollowingViewport: (() => void) | undefined;
let currentPreview: LifebarPreview | undefined;
let currentViewHandle: number | undefined;
let currentStopWatchingStage: (() => void) | undefined;
let currentStopShortcuts: (() => void) | undefined;

/** Calls `onResize` whenever `element` changes size; returns the function that stops. */
function watchSize(element: HTMLElement, onResize: () => void): () => void {
  if (typeof ResizeObserver !== "function") return () => {};
  const observer = new ResizeObserver(onResize);
  observer.observe(element);
  return () => observer.disconnect();
}

/** Stops the preview and forgets the opened lifebar in the library. */
function closeCurrentView(): void {
  currentStopWatchingStage?.();
  currentStopWatchingStage = undefined;
  currentPreview?.destroy();
  currentPreview = undefined;
  if (currentViewHandle !== undefined) closeLifebarView(currentViewHandle);
  currentViewHandle = undefined;
}

/**
 * Calls `apply(narrow)` now and each time the viewport crosses the narrow
 * width: `tabs` are vertical on a wide viewport and horizontal on a narrow
 * one, and the toolbar's actions take their short text on a narrow one.
 * Returns the function that stops following. `window.matchMedia` is absent in
 * some test environments: the viewport then counts as wide.
 */
function followNarrowViewport(apply: (narrow: boolean) => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(NARROW_VIEWPORT_QUERY);
  const onChange = (event: { matches: boolean }): void => apply(event.matches);
  apply(query.matches);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Moves focus to a newly visible section's own heading. Every section opens
 * with a `<wuik-section-header>`, whose heading is programmatically
 * focusable through its own `focusHeading()`.
 */
function focusSectionHeading(panel: HTMLElement): void {
  const header = panel.querySelector<
    HTMLElement & { focusHeading?: () => void }
  >("wuik-section-header");
  header?.focusHeading?.();
}

interface Section {
  definition: SectionDefinition;
  /** The `<wuik-tab-panel>` itself -- what `<wuik-tabs>` toggles `hidden` on. */
  panel: HTMLElement;
  header: HTMLElement;
  /** The "?" beside the heading, holding the section's sentence. */
  hint: HTMLElement;
  /** Where the section's own content goes, under its header. */
  content: HTMLElement;
}

function createSection(
  tabs: HTMLElement,
  definition: SectionDefinition,
): Section {
  const panel = document.createElement("wuik-tab-panel");
  panel.setAttribute("label", t(definition.labelKey, definition.labelDefault));
  panel.className = "workspace-shell__section";

  const frame = document.createElement("div");
  frame.className = "workspace-shell__section-content";

  const header = document.createElement("wuik-section-header");
  // The sentence is a help hint beside the heading, so the header is one line
  // and the preview has the room.
  const hint = document.createElement("wuik-help-hint");
  hint.slot = "help";
  header.appendChild(hint);
  const content = document.createElement("div");
  content.className = `workspace-shell__section-body workspace-shell__section-body--${definition.id}`;

  frame.append(header, content);
  panel.appendChild(frame);
  tabs.appendChild(panel);
  return { definition, panel, header, hint, content };
}

function translateHeader(section: Section): void {
  const { definition, header } = section;
  header.setAttribute(
    "heading",
    t(definition.labelKey, definition.labelDefault),
  );
  section.hint.setAttribute(
    "label",
    t("shell.helpLabel", "Help: {{section}}", {
      section: t(definition.labelKey, definition.labelDefault),
    }),
  );
  section.hint.textContent = t(definition.helpKey, definition.helpDefault);
}

/**
 * Retranslates every already-mounted section tab in place: `<wuik-tabs>` has
 * no supported API to relabel a tab after its initial `slotchange`-driven
 * build, so this updates each `<wuik-tab-panel>`'s own `label` attribute
 * (the source of truth for any future rebuild) *and* reaches into
 * `<wuik-tabs>`'s shadow DOM to rewrite the already-rendered tab buttons'
 * `textContent` directly by index -- only `textContent`, never the button
 * element itself, so `aria-selected` and keyboard focus survive untouched.
 */
function retranslateSectionTabs(
  tabs: HTMLElement,
  sections: readonly Section[],
): void {
  const tabButtons =
    tabs.shadowRoot?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  sections.forEach((section, index) => {
    const label = t(
      section.definition.labelKey,
      section.definition.labelDefault,
    );
    section.panel.setAttribute("label", label);
    const button = tabButtons?.[index];
    if (button) button.textContent = label;
  });
}

function textButton(
  variant: string,
  action: string,
  text: string,
): HTMLElement {
  const button = document.createElement("wuik-button");
  button.setAttribute("variant", variant);
  button.dataset.action = action;
  button.textContent = text;
  return button;
}

function panelWithHeading(className: string): {
  panel: HTMLElement;
  heading: HTMLElement;
  body: HTMLElement;
} {
  const panel = document.createElement("wuik-panel");
  panel.className = className;
  const heading = document.createElement("span");
  heading.slot = "header";
  const body = document.createElement("div");
  body.className = `${className}-body`;
  panel.append(heading, body);
  return { panel, heading, body };
}

/**
 * Renders the workspace shell into `root`, replacing its previous content,
 * and returns the handle the app uses to feed it as lifebars and sprite
 * sheets arrive.
 */
export function renderWorkspaceShell(
  root: HTMLElement,
  version: string,
  options: WorkspaceShellOptions,
): WorkspaceHandle {
  currentUnsubscribeLocaleChange?.();
  currentUnsubscribeLocaleChange = undefined;
  currentStopFollowingViewport?.();
  currentStopFollowingViewport = undefined;
  currentStopShortcuts?.();
  currentStopShortcuts = undefined;
  closeCurrentView();
  root.replaceChildren();

  const shell = document.createElement("wuik-app-shell");

  // --- Toolbar: brand, the loaded lifebar's name, actions ---------------
  const toolbar = document.createElement("wuik-toolbar");
  toolbar.slot = "toolbar";
  toolbar.setAttribute("role", "banner");
  const toolbarRow = document.createElement("div");
  toolbarRow.className = "workspace-shell__toolbar";

  const title = document.createElement("span");
  title.className = "app-title";
  title.textContent = APP_TITLE;
  const versionLabel = document.createElement("span");
  versionLabel.className = "app-version";
  versionLabel.textContent = `v${version}`;
  const brand = document.createElement("div");
  brand.className = "workspace-shell__brand";
  brand.append(title, versionLabel);

  const lifebarName = document.createElement("span");
  lifebarName.className = "workspace-shell__lifebar-name";

  const actions = document.createElement("div");
  actions.className = "workspace-shell__actions";

  const openButton = textButton(
    "secondary",
    "open-lifebar",
    t("shell.openLifebar", "Open another lifebar…"),
  );
  // On a narrow screen the toolbar's actions fit one row with a short text
  // here; the full text stays the accessible name (label in name).
  let narrow = false;
  function showOpenLabel(): void {
    const full = t("shell.openLifebar", "Open another lifebar…");
    if (narrow) {
      openButton.textContent = t("shell.openLifebarShort", "Open…");
      openButton.setAttribute("aria-label", full);
    } else {
      openButton.textContent = full;
      openButton.removeAttribute("aria-label");
    }
  }

  const openDialog = document.createElement("wuik-dialog");
  openDialog.className = "workspace-shell__open-dialog";
  const openHeading = document.createElement("span");
  openHeading.slot = "heading";
  openHeading.textContent = t(
    "shell.openDialog.heading",
    "Open another lifebar",
  );
  openDialog.appendChild(openHeading);
  const openInputContainer = document.createElement("div");
  openDialog.appendChild(openInputContainer);

  const localeSwitcher = document.createElement("wuik-locale-switcher");
  localeSwitcher.className = "locale-switcher";
  localeSwitcher.i18n = getI18n();

  // The keyboard shortcuts: a button opening the kit's panel (it lists and
  // rebinds them), in a dialog as the other apps do.
  const shortcutsButton = document.createElement("wuik-button");
  shortcutsButton.setAttribute("variant", "secondary");
  shortcutsButton.dataset.action = "shortcuts";
  const shortcutsDialog = document.createElement("wuik-dialog");
  shortcutsDialog.className = "workspace-shell__shortcuts-dialog";
  const shortcutsHeading = document.createElement("span");
  shortcutsHeading.slot = "heading";
  const shortcutsPanel = document.createElement("wuik-shortcuts-panel");
  // The actions are named in the language now in use (they were registered
  // when the module loaded, before the language was known).
  registerAppShortcuts(appShortcutManager);
  shortcutsPanel.manager = appShortcutManager;
  shortcutsDialog.append(shortcutsHeading, shortcutsPanel);
  function showShortcutsText(): void {
    const full = t("shell.shortcuts", "Shortcuts");
    // A glyph on a narrow screen, the full text staying its accessible name.
    if (narrow) {
      shortcutsButton.setAttribute("icon", "");
      shortcutsButton.textContent = "⌨";
      shortcutsButton.setAttribute("aria-label", full);
    } else {
      shortcutsButton.removeAttribute("icon");
      shortcutsButton.textContent = full;
      shortcutsButton.removeAttribute("aria-label");
    }
    shortcutsHeading.textContent = t("shortcuts.heading", "Keyboard shortcuts");
  }
  showOpenLabel();
  showShortcutsText();
  shortcutsButton.addEventListener("click", () => {
    shortcutsDialog.toggleAttribute("open", true);
  });

  actions.append(
    openButton,
    openDialog,
    shortcutsButton,
    shortcutsDialog,
    createThemeSwitch(),
    localeSwitcher,
  );
  toolbarRow.append(brand, lifebarName, actions);
  toolbar.appendChild(toolbarRow);
  shell.appendChild(toolbar);

  // --- Section list -------------------------------------------------------
  const tabs = document.createElement("wuik-tabs");
  tabs.setAttribute("orientation", "vertical");
  tabs.className = "workspace-shell__nav";
  currentStopFollowingViewport = followNarrowViewport((isNarrow) => {
    narrow = isNarrow;
    let orientation = "vertical";
    if (isNarrow) {
      orientation = "horizontal";
    }
    tabs.setAttribute("orientation", orientation);
    showOpenLabel();
    showShortcutsText();
  });

  // Order matters: `<wuik-tabs>` selects index 0 by default with no
  // programmatic API to change it, so Preview must be created first.
  const sections = SECTIONS.map((definition) =>
    createSection(tabs, definition),
  );
  const [preview, elements, files] = sections;
  for (const section of sections) translateHeader(section);
  shell.appendChild(tabs);
  root.appendChild(shell);

  // --- Preview section: the stage, with the states beside it ---------------
  const stagePanel = panelWithHeading("preview-layout__stage");
  // The section header already names the stage; only the states panel has a title.
  stagePanel.heading.remove();
  const stageHost = document.createElement("div");
  stageHost.className = "preview-layout__canvas-host";
  const stageStatus = document.createElement("p");
  stageStatus.className = "preview-layout__status";
  stageStatus.setAttribute("role", "status");
  const stageNotes = document.createElement("div");
  stageNotes.className = "preview-layout__notes";
  const exportHost = document.createElement("div");
  exportHost.className = "preview-layout__export";
  // The size of the screenpack the lifebar is made for, offered when the lifebar says no size of its own.
  const screenpackChoice = document.createElement("wuik-select");
  screenpackChoice.className = "preview-layout__screenpack";
  screenpackChoice.hidden = true;
  for (const [width, height] of SCREENPACK_SIZES) {
    const option = document.createElement("option");
    option.value = `${width}x${height}`;
    option.textContent = `${width} × ${height}`;
    screenpackChoice.appendChild(option);
  }
  stagePanel.body.append(
    screenpackChoice,
    stageStatus,
    stageHost,
    exportHost,
    stageNotes,
  );
  const valuesPanel = panelWithHeading("preview-layout__values");
  const layout = document.createElement("div");
  layout.className = "preview-layout";
  layout.append(stagePanel.panel, valuesPanel.panel);
  preview.content.appendChild(layout);

  // --- Elements section: the list and the selected element's detail -------
  const elementsPanelBody = document.createElement("wuik-panel");
  elementsPanelBody.className = "elements-layout";
  const elementsBody = document.createElement("div");
  elementsBody.className = "elements-layout__body";
  elementsPanelBody.appendChild(elementsBody);
  elements.content.appendChild(elementsPanelBody);

  // --- Files section ------------------------------------------------------
  const filesBody = document.createElement("div");
  filesBody.className = "files-section";
  files.content.appendChild(filesBody);

  // --- State shared by the sections ---------------------------------------
  // Persisted across re-renders so a selected element stays selected once the
  // sprite sheet resolves.
  const elementSelection: ElementSelection = { index: null };
  let selectedElement: LifebarElement | null = null;
  let controls: MatchControls = defaultMatchControls();
  let features = { guard: false, stun: false, redLife: false, action: false };
  let faceScale = 1;
  let localcoordWidth = 320;
  let lifebarFile = "";
  let spriteSheetState: SpriteSheetState = { kind: "loading" };
  let viewReport: ViewReport | null = null;
  let panelHandle: ElementsPanelHandle | undefined;
  let stateControls: StateControlsHandle | undefined;
  let exportControls: ExportControlsHandle | undefined;
  /** What the stage says in place of, or beside, the picture. */
  let stageMessage: {
    kind: "opening" | "error" | "blank";
    text?: string;
  } | null = null;
  // A lifebar opened later than another was asked for is dropped.
  let openingToken = 0;

  function showStageStatus(): void {
    stageStatus.hidden = stageMessage === null;
    if (stageMessage === null) {
      stageStatus.textContent = "";
      return;
    }
    if (stageMessage.kind === "opening") {
      stageStatus.textContent = t("preview.opening", "Opening the lifebar…");
    } else if (stageMessage.kind === "blank") {
      stageStatus.textContent = t(
        "preview.blank",
        "The library draws nothing of this lifebar: it composes the sections of Ikemen GO's format ([Lifebar], [Powerbar], [Face], …), and this file has none it can compose.",
      );
    } else {
      stageStatus.textContent = t(
        "preview.error",
        "The lifebar could not be drawn: {{message}}",
        { message: stageMessage.text ?? "" },
      );
    }
  }

  /** The size a lifebar with no size of its own is opened at, and where it comes from. */
  let screenpack: {
    size: [number, number];
    source: "chosen" | "folder" | "assumed";
    file: string;
  } = { size: [320, 240], source: "assumed", file: "" };
  let lastSource: LifebarSource | null = null;
  const SCREENPACK_KEY = "lifebar-viewer-screenpack";

  function chooseScreenpack(
    defPath: string,
    given: Record<string, Uint8Array>,
  ): void {
    const saved = window.localStorage.getItem(SCREENPACK_KEY);
    const chosen = SCREENPACK_SIZES.find(
      ([width, height]) => `${width}x${height}` === saved,
    );
    if (chosen !== undefined) {
      screenpack = { size: [chosen[0], chosen[1]], source: "chosen", file: "" };
      return;
    }
    const decoder = new TextDecoder();
    const found = screenpackSizeFromFolder(
      defPath,
      Object.keys(given),
      (path) => {
        const bytes = given[path];
        if (bytes === undefined) return null;
        return decoder.decode(bytes);
      },
    );
    if (found !== null) {
      screenpack = { size: found.size, source: "folder", file: found.file };
      return;
    }
    screenpack = { size: [320, 240], source: "assumed", file: "" };
  }

  function showScreenpackChoice(): void {
    const loaded = getLifebarDocument();
    const needed = loaded !== null && !lifebarNamesItsSize(loaded.document);
    screenpackChoice.hidden = !needed;
    screenpackChoice.setAttribute(
      "aria-label",
      t(
        "preview.screenpackLabel",
        "Size of the screenpack this lifebar is made for",
      ),
    );
    screenpackChoice.setAttribute(
      "value",
      `${screenpack.size[0]}x${screenpack.size[1]}`,
    );
  }

  screenpackChoice.addEventListener("wuik-change", (event) => {
    const value = String(
      (event as CustomEvent<{ value: string }>).detail.value,
    );
    window.localStorage.setItem(SCREENPACK_KEY, value);
    const [width, height] = value.split("x").map(Number);
    screenpack = { size: [width, height], source: "chosen", file: "" };
    showScreenpackChoice();
    showStageNotes();
    if (lastSource !== null) void openPreview(lastSource);
  });

  function screenpackNote(): string {
    const size = `${screenpack.size[0]} × ${screenpack.size[1]}`;
    if (screenpack.source === "folder") {
      return t(
        "preview.screenpackFolder",
        "This lifebar says no size of its own: it is drawn for a screenpack of {{size}}, as {{file}} says.",
        { size, file: screenpack.file },
      );
    }
    if (screenpack.source === "chosen") {
      return t(
        "preview.screenpackChosen",
        "This lifebar says no size of its own: it is drawn for a screenpack of {{size}}, the size you chose.",
        { size },
      );
    }
    return t(
      "preview.screenpackAssumed",
      "This lifebar says no size of its own: its screenpack's size is assumed to be {{size}}. Choose the one it is made for.",
      { size },
    );
  }

  function showStageNotes(): void {
    stageNotes.replaceChildren();
    const loaded = getLifebarDocument();
    if (loaded !== null && !lifebarNamesItsSize(loaded.document)) {
      const size = document.createElement("p");
      size.dataset.note = "screenpack";
      size.textContent = screenpackNote();
      stageNotes.appendChild(size);
    }
    if (currentPreview === undefined) return;
    const standIn = document.createElement("p");
    standIn.textContent = t(
      "preview.standIn",
      "Portraits are a stand-in drawn by the viewer, not a character's own.",
    );
    stageNotes.appendChild(standIn);
    const unsupported = viewReport?.unsupported ?? [];
    if (unsupported.length === 0) return;
    const names = unsupported.map((item) => unsupportedName(item.kind));
    const line = document.createElement("p");
    line.textContent = t(
      "preview.unsupportedLine",
      "This lifebar also asks for {{what}}, which the viewer does not draw (see Files).",
      { what: names.join(", ") },
    );
    stageNotes.appendChild(line);
  }

  function applyOutline(): void {
    if (currentPreview === undefined) return;
    const element = selectedElement;
    if (
      element === null ||
      element.sprites.length === 0 ||
      !elementShownInMode(element, controls.mode)
    ) {
      currentPreview.setOutline(null);
      return;
    }
    let side: 0 | 1 | null = null;
    if (element.player !== null) side = element.player % 2 === 1 ? 0 : 1;
    currentPreview.setOutline({ sprites: spriteKeysOf(element), side });
  }

  function refreshControls(): void {
    stateControls = renderStateControls(valuesPanel.body, {
      shortcutManager: appShortcutManager,
      controls,
      features,
      currentTick: () => currentPreview?.currentTick() ?? 0,
      prepareCall: (name) => currentPreview?.prepareCall(name),
      prepareMessage: (side, id) => currentPreview?.prepareMessage(side, id),
      onChange: () => {
        panelHandle?.setMode(controls.mode);
        applyOutline();
        currentPreview?.wake();
      },
    });
  }

  function refreshElementsPanel(): void {
    const sheet = getSffSpriteSheet();
    panelHandle = renderElementsPanel(elementsBody, {
      document: getLifebarDocument()?.document ?? null,
      spriteGroups: sheet?.spriteGroups ?? null,
      mode: controls.mode,
      selection: elementSelection,
      onSelect: (element) => {
        selectedElement = element;
        applyOutline();
      },
    });
  }

  function refreshFiles(): void {
    const loaded = getLifebarDocument();
    if (loaded === null) {
      renderFilesSection(filesBody, null);
      return;
    }
    renderFilesSection(filesBody, {
      fileName: loaded.fileName,
      document: loaded.document,
      warnings: loaded.warnings,
      spriteSheet: spriteSheetState,
      view: viewReport,
    });
  }

  function translateStaticText(): void {
    for (const section of sections) translateHeader(section);
    valuesPanel.heading.textContent = t(
      "preview.valuesHeading",
      "States to try",
    );
    showOpenLabel();
    // The actions' names follow the language; their keys stay.
    registerAppShortcuts(appShortcutManager);
    shortcutsPanel.manager = appShortcutManager;
    showShortcutsText();
    openHeading.textContent = t(
      "shell.openDialog.heading",
      "Open another lifebar",
    );
    retranslateSectionTabs(tabs, sections);
    showStageStatus();
    showStageNotes();
  }

  function showLifebarName(): void {
    const name = getLifebarDocument()?.fileName ?? "";
    lifebarName.textContent = name;
    lifebarName.title = name;
  }

  /** Opens the lifebar in the library and starts the preview, unless a newer one was asked for. */
  async function openPreview(source: LifebarSource): Promise<void> {
    openingToken += 1;
    const token = openingToken;
    const readBytes = options.readFileBytes ?? readFileAsBytes;
    const collected = await collectViewFiles(
      source.files,
      source.relativePath,
      readBytes,
    );
    lastSource = source;
    chooseScreenpack(source.relativePath, collected.files);
    showScreenpackChoice();
    const opened = await openLifebarView(
      source.relativePath,
      collected.files,
      options.bridgeOptions,
      screenpack.size,
    );
    if (token !== openingToken) {
      if (opened.ok) closeLifebarView(opened.view);
      return;
    }
    if (!opened.ok) {
      stageMessage = { kind: "error", text: opened.error };
      viewReport = {
        error: opened.error,
        sheet: null,
        problems: [],
        unreadable: collected.unreadable,
        unsupported: [],
      };
      showStageStatus();
      refreshFiles();
      return;
    }
    const defBytes = collected.files[source.relativePath];
    const defText = new TextDecoder().decode(defBytes);
    viewReport = {
      error: null,
      sheet: opened.info.sheet,
      problems: opened.info.problems,
      unreadable: collected.unreadable,
      unsupported: findUnsupported(defText, collected.textOf),
    };
    currentViewHandle = opened.view;
    stageMessage = null;
    currentPreview = createLifebarPreview({
      stage: stageHost,
      view: opened.view,
      sheet: collected.files[opened.info.sheet] ?? null,
      controls,
      features,
      faceSize: standInSize(faceScale),
      onOutline: (bounds) => panelHandle?.setDrawn(bounds),
      onBlank: (blank) => {
        stageMessage = blank ? { kind: "blank" } : null;
        showStageStatus();
      },
      onProblem: (message) => {
        stageMessage =
          message === null ? null : { kind: "error", text: message };
        showStageStatus();
      },
    });
    showStageStatus();
    showStageNotes();
    renderExport();
    refreshFiles();
    applyOutline();
    currentPreview.wake();
  }

  /** The export of the picture, built again when the preview or the language changes. */
  function renderExport(): void {
    const shown = currentPreview;
    if (shown === undefined) {
      exportHost.replaceChildren();
      exportControls = undefined;
      return;
    }
    const handle = renderExportControls(exportHost, {
      shortcutManager: appShortcutManager,
      sizes: () => pictureSizes(localcoordWidth, shown.canvasScale()),
      fileBase: () => lifebarFile,
      exportPicture: (request) => shown.exportPicture(request),
    });
    exportControls = handle;
    currentStopWatchingStage?.();
    currentStopWatchingStage = watchSize(stageHost, () => handle.refresh());
  }

  translateStaticText();

  // "Open another lifebar…": the folder input is rendered fresh every time
  // the dialog opens, so a cancelled or failed previous attempt never leaks
  // into the next one. Only a real success closes the dialog.
  openButton.addEventListener("click", () => {
    if (openDialog.hasAttribute("open")) return;
    renderLifebarFolderInput(openInputContainer, {
      ...options.input,
      onLoaded: (loaded) => {
        if (!openDialog.hasAttribute("open")) return;
        openDialog.toggleAttribute("open", false);
        options.input.onLoaded(loaded);
      },
    });
    openDialog.toggleAttribute("open", true);
  });

  // Focus: an arrow key (or Home/End) moves between sections without
  // leaving the section list, so it can be pressed again; activating an
  // entry (a click, or Enter/Space) moves focus to the section's heading.
  tabs.addEventListener("wuik-tab-change", (event) => {
    const detail = (event as CustomEvent<TabChangeDetail>).detail;
    if (detail.trigger === "activation") focusSectionHeading(detail.panel);
  });
  focusSectionHeading(preview.panel);

  // What the keys do: the states' own controls and the export button, reached
  // from anywhere on the page while the Preview is the section shown (a hit
  // nobody sees is not wanted), the keys the page and its controls use being
  // left to them.
  const onKeydown = (event: KeyboardEvent): void => {
    if (preview.panel.hidden) return;
    handleAppShortcutKeydown(event, appShortcutManager, {
      onHit: (side) => stateControls?.hit(side),
      onMessage: (side) => {
        stateControls?.sendMessage(side);
      },
      onSavePicture: () => exportControls?.save(),
    });
  };
  window.addEventListener("keydown", onKeydown);
  currentStopShortcuts = () => window.removeEventListener("keydown", onKeydown);

  currentUnsubscribeLocaleChange = onLocaleChange(() => {
    translateStaticText();
    refreshControls();
    renderExport();
    refreshElementsPanel();
    refreshFiles();
  });

  return {
    showLifebar(source) {
      closeCurrentView();
      stageHost.replaceChildren();
      stageNotes.replaceChildren();
      exportHost.replaceChildren();
      exportControls = undefined;
      controls = defaultMatchControls();
      const loaded = getLifebarDocument();
      features = { guard: false, stun: false, redLife: false, action: false };
      faceScale = 1;
      localcoordWidth = 320;
      lifebarFile = source.relativePath.split("/").pop() ?? "";
      if (loaded !== null) {
        localcoordWidth = detectLocalcoordWidth(loaded.document);
        features = detectFeatures(loaded.document);
        faceScale = detectFaceScale(loaded.document);
      }
      elementSelection.index = null;
      selectedElement = null;
      spriteSheetState = { kind: "loading" };
      viewReport = null;
      stageMessage = { kind: "opening" };
      showStageStatus();
      showLifebarName();
      refreshControls();
      refreshElementsPanel();
      refreshFiles();
      void openPreview(source);
    },
    setSpriteSheet(state) {
      spriteSheetState = state;
      refreshElementsPanel();
      refreshFiles();
    },
  };
}

function unsupportedName(kind: Unsupported["kind"]): string {
  switch (kind) {
    case "rotation":
      return t("preview.unsupported.rotation", "rotated elements");
    case "truetype":
      return t("preview.unsupported.truetype", "TrueType fonts");
  }
}
