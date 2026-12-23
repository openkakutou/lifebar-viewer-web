// The workspace shell (backlog item 013): a toolbar and a vertical section
// list -- Preview, Elements, Files -- with exactly one section visible at a
// time and no page-level scroll. See .ux/screens/workspace-shell.md and
// .ux/decisions/001-lifebar-viewer-structure.md.
//
// The Preview section is the heart of the app: the preview takes all the
// room there is and the values to try sit beside it, acting at once. The
// Elements section lists what the lifebar is made of; selecting an element
// there (or in the preview) outlines it in the preview. The sections stay
// mounted when hidden, so a selection, a simulated value and the preview's
// zoom survive a switch.
import type {
  TabChangeDetail,
  WuikLocaleSwitcherElement,
} from "@openkakutou/web-ui-kit";
import { getLifebarDocument } from "../document/lifebar-document-store.ts";
import { getSffSpriteSheet } from "../document/sff-sprite-sheet-store.ts";
import {
  type ElementSelection,
  type ElementsPanelHandle,
  type ElementsPanelOptions,
  renderElementsPanel,
} from "../elements/elements-panel.ts";
import { getI18n, onLocaleChange, t } from "../i18n/i18n.ts";
import {
  type LifebarFolderInputViewOptions,
  renderLifebarFolderInput,
} from "../input/lifebar-folder-input-view.ts";
import {
  defaultSimulatedValue,
  detectSimulatableSlots,
} from "../simulation/simulated-values.ts";
import { renderSimulationControls } from "../simulation/simulation-controls.ts";
import { type SpriteSheetState, renderFilesSection } from "./files-section.ts";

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
      "The lifebar as its sprites place it. Move a value and the preview follows at once.",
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
  /** Forwarded to the elements panel; injectable for testing. */
  elements?: Pick<
    ElementsPanelOptions,
    "resolveSpritePixels" | "bridgeOptions" | "getContext2d" | "drawSprite"
  >;
}

/** What the app tells the shell as a lifebar and its sprite sheet arrive. */
export interface WorkspaceHandle {
  /** A lifebar was loaded (the first one or a new one): read it from the stores and start over. */
  showLifebar(): void;
  /** The sprite sheet of the lifebar settled, or is still being read. */
  setSpriteSheet(state: SpriteSheetState): void;
}

/** Same "torn down at the top of every call" shape as the other screens' subscriptions. */
let currentUnsubscribeLocaleChange: (() => void) | undefined;
let currentStopFollowingViewport: (() => void) | undefined;
let currentPanelHandle: ElementsPanelHandle | undefined;

/**
 * Keeps `tabs` vertical on a wide viewport and horizontal on a narrow one,
 * following the viewport live. Returns the function that stops following.
 * `window.matchMedia` is absent in some test environments: the list then
 * simply stays vertical.
 */
function followNarrowViewport(tabs: HTMLElement): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(NARROW_VIEWPORT_QUERY);
  const apply = (narrow: boolean): void => {
    tabs.setAttribute("orientation", narrow ? "horizontal" : "vertical");
  };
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
  const content = document.createElement("div");
  content.className = `workspace-shell__section-body workspace-shell__section-body--${definition.id}`;

  frame.append(header, content);
  panel.appendChild(frame);
  tabs.appendChild(panel);
  return { definition, panel, header, content };
}

function translateHeader(section: Section): void {
  const { definition, header } = section;
  header.setAttribute(
    "heading",
    t(definition.labelKey, definition.labelDefault),
  );
  header.setAttribute(
    "description",
    t(definition.helpKey, definition.helpDefault),
  );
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
  currentPanelHandle?.destroy();
  currentPanelHandle = undefined;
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

  const localeSwitcher = document.createElement(
    "wuik-locale-switcher",
  ) as unknown as WuikLocaleSwitcherElement;
  localeSwitcher.className = "locale-switcher";
  localeSwitcher.setAttribute("label", t("app.languageLabel", "Language"));
  localeSwitcher.i18n = getI18n();

  actions.append(openButton, openDialog, localeSwitcher);
  toolbarRow.append(brand, lifebarName, actions);
  toolbar.appendChild(toolbarRow);
  shell.appendChild(toolbar);

  // --- Section list -------------------------------------------------------
  const tabs = document.createElement("wuik-tabs");
  tabs.setAttribute("orientation", "vertical");
  tabs.className = "workspace-shell__nav";
  currentStopFollowingViewport = followNarrowViewport(tabs);

  // Order matters: `<wuik-tabs>` selects index 0 by default with no
  // programmatic API to change it, so Preview must be created first.
  const sections = SECTIONS.map((definition) =>
    createSection(tabs, definition),
  );
  const [preview, elements, files] = sections;
  for (const section of sections) translateHeader(section);
  shell.appendChild(tabs);
  root.appendChild(shell);

  // --- Preview section: the stage, with the values beside it --------------
  const outlineSwitch = document.createElement("wuik-switch");
  outlineSwitch.slot = "actions";
  outlineSwitch.className = "workspace-shell__outline-switch";
  preview.header.appendChild(outlineSwitch);

  const stagePanel = panelWithHeading("preview-layout__stage");
  // The section header already names the stage; only the values panel has a title.
  stagePanel.heading.remove();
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
  // sprite sheet resolves and the preview re-renders with real sprites.
  const elementSelection: ElementSelection = { index: null };
  // Simulated values (backlog item 005), keyed by `SimulatableSlot.key`.
  const simulatedValues: Record<string, number> = {};
  let spriteSheetState: SpriteSheetState = { kind: "loading" };
  let showOutlines = false;

  function refreshControls(): void {
    renderSimulationControls(
      valuesPanel.body,
      getLifebarDocument()?.document ?? null,
      simulatedValues,
      (key, value) => {
        simulatedValues[key] = value;
        currentPanelHandle?.setSimulatedValues(simulatedValues);
      },
    );
  }

  function refreshElementsPanel(): void {
    currentPanelHandle?.destroy();
    const sheet = getSffSpriteSheet();
    currentPanelHandle = renderElementsPanel(
      stagePanel.body,
      getLifebarDocument()?.document ?? null,
      sheet?.spriteGroups ?? null,
      sheet?.sffBytes ?? null,
      {
        ...options.elements,
        listRoot: elementsBody,
        selection: elementSelection,
        simulatedValues,
        showOutlines,
        spriteSheetLoading: spriteSheetState.kind === "loading",
      },
    );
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
    });
  }

  function translateStaticText(): void {
    for (const section of sections) translateHeader(section);
    valuesPanel.heading.textContent = t(
      "preview.valuesHeading",
      "Values to try",
    );
    outlineSwitch.setAttribute(
      "label",
      t("preview.outlines", "Outline elements"),
    );
    openButton.textContent = t("shell.openLifebar", "Open another lifebar…");
    openHeading.textContent = t(
      "shell.openDialog.heading",
      "Open another lifebar",
    );
    localeSwitcher.setAttribute("label", t("app.languageLabel", "Language"));
    retranslateSectionTabs(tabs, sections);
  }

  function showLifebarName(): void {
    const name = getLifebarDocument()?.fileName ?? "";
    lifebarName.textContent = name;
    lifebarName.title = name;
  }

  translateStaticText();

  outlineSwitch.addEventListener("wuik-change", (event) => {
    showOutlines = (event as CustomEvent<{ checked: boolean }>).detail.checked;
    currentPanelHandle?.setOutlines(showOutlines);
  });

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

  currentUnsubscribeLocaleChange = onLocaleChange(() => {
    translateStaticText();
    refreshControls();
    refreshElementsPanel();
    refreshFiles();
  });

  return {
    showLifebar() {
      for (const key of Object.keys(simulatedValues)) {
        delete simulatedValues[key];
      }
      const loaded = getLifebarDocument();
      if (loaded !== null) {
        // A freshly-loaded file starts every simulatable slot at its own
        // default (life/power full, combo zero) so the controls and the
        // preview overlay agree from the very first render.
        for (const slot of detectSimulatableSlots(loaded.document)) {
          simulatedValues[slot.key] = defaultSimulatedValue(slot.kind);
        }
      }
      elementSelection.index = null;
      spriteSheetState = { kind: "loading" };
      showLifebarName();
      refreshControls();
      refreshElementsPanel();
      refreshFiles();
    },
    setSpriteSheet(state) {
      spriteSheetState = state;
      refreshElementsPanel();
      refreshFiles();
    },
  };
}
