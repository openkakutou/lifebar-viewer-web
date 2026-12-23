// The launch screen (backlog item 013): the app's one genuinely sequential
// step -- loading the first lifebar of the session. Full frame, no toolbar or
// section list (there is nothing to navigate to yet), apart from the language
// switcher, since a first-time user may not read the language it opened in.
// See .ux/screens/launch-screen.md.
import type { WuikLocaleSwitcherElement } from "@openkakutou/web-ui-kit";
import { getI18n, onLocaleChange, t } from "../i18n/i18n.ts";
import {
  type LifebarFolderInputViewOptions,
  renderLifebarFolderInput,
} from "../input/lifebar-folder-input-view.ts";

// The app's own brand name -- a proper noun, deliberately never translated
// (see .vibe/decisions/007-i18n-integration-approach.md).
const APP_TITLE = "Lifebar Viewer";

/** One line per section: its translated name (same key as the section list) and what it shows. */
const FEATURES: readonly {
  id: string;
  sectionKey: string;
  sectionDefault: string;
  textDefault: string;
}[] = [
  {
    id: "preview",
    sectionKey: "shell.section.preview",
    sectionDefault: "Preview",
    textDefault:
      "see the lifebar as its sprites place it and move its life, power and combo values.",
  },
  {
    id: "elements",
    sectionKey: "shell.section.elements",
    sectionDefault: "Elements",
    textDefault:
      "list every part the viewer recognized, with its position and sprite layers.",
  },
  {
    id: "files",
    sectionKey: "shell.section.files",
    sectionDefault: "Files",
    textDefault:
      "check the lifebar file, its sprite sheet and the sections that were skipped.",
  },
];

/** Same "torn down at the top of every call" shape as every other screen's locale subscription. */
let currentUnsubscribeLocaleChange: (() => void) | undefined;

/**
 * Renders the launch screen into `root`, replacing its previous content.
 * `root` itself is expected to fill the viewport (the height chain is
 * established once, in `style.css`).
 */
export function renderLaunchScreen(
  root: HTMLElement,
  input: LifebarFolderInputViewOptions,
): void {
  currentUnsubscribeLocaleChange?.();
  currentUnsubscribeLocaleChange = undefined;
  root.replaceChildren();

  const frame = document.createElement("div");
  frame.className = "launch-screen";

  const localeSwitcher = document.createElement(
    "wuik-locale-switcher",
  ) as unknown as WuikLocaleSwitcherElement;
  localeSwitcher.className = "launch-screen__locale";
  localeSwitcher.setAttribute("label", t("app.languageLabel", "Language"));
  localeSwitcher.i18n = getI18n();

  const card = document.createElement("div");
  card.className = "launch-screen__card";

  // Names the app and says what it does: the one place a first-time user
  // learns where they are before choosing a folder.
  const header = document.createElement("header");
  const title = document.createElement("h1");
  title.className = "launch-screen__title";
  title.textContent = APP_TITLE;
  const intro = document.createElement("p");
  intro.className = "launch-screen__intro";
  header.append(title, intro);

  const inputContainer = document.createElement("div");
  renderLifebarFolderInput(inputContainer, input);

  const features = document.createElement("ul");
  features.className = "launch-screen__features";
  const featureItems = FEATURES.map((feature) => {
    const item = document.createElement("li");
    item.className = "launch-screen__feature";
    const name = document.createElement("strong");
    const text = document.createElement("span");
    item.append(name, text);
    features.appendChild(item);
    return { feature, name, text };
  });

  function translate(): void {
    localeSwitcher.setAttribute("label", t("app.languageLabel", "Language"));
    intro.textContent = t(
      "launchScreen.intro",
      "See a MUGEN or Ikemen GO lifebar the way a match shows it, try its life, power and combo values, and check what it is made of.",
    );
    for (const { feature, name, text } of featureItems) {
      name.textContent = t(feature.sectionKey, feature.sectionDefault);
      text.textContent = `: ${t(`launchScreen.features.${feature.id}`, feature.textDefault)}`;
    }
  }
  translate();

  card.append(header, inputContainer, features);
  frame.append(localeSwitcher, card);
  root.appendChild(frame);

  currentUnsubscribeLocaleChange = onLocaleChange(translate);
}
