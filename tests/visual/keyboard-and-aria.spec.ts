import path from "node:path";
import { waitForVisualReady } from "@openkakutou/web-ui-kit/testing/visual-preset";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * What a keyboard user and a screen reader are given, in the real browser:
 * the accessibility tree Chromium builds for each screen (Playwright's
 * `ariaSnapshot`, kept as a YAML file per screen, made in the pinned
 * container like the baselines: delete a file to make it again, then read
 * it), the Tab walk of the Preview counted, the keyboard shortcuts, and the
 * height of the toolbar on a phone. Same approach as web-ui-kit's
 * `tests/visual/aria-tree.spec.ts` and stage-viewer-web's
 * `tests/visual/keyboard-and-aria.spec.ts`.
 */

const FIXTURE = path.resolve(import.meta.dirname, "fixtures", "lifebar-pack");
const CANVAS = ".preview-layout__canvas-host canvas";

async function loadLifebar(page: Page): Promise<void> {
  await page.goto("/");
  await page.setInputFiles('wuik-file-drop-zone input[type="file"]', FIXTURE);
  await expect(page.locator(CANVAS)).toBeVisible({ timeout: 20_000 });
  await waitForVisualReady(page);
}

/** The control that has the focus, down through the shadow roots: its host's name or text. */
async function focusedControl(page: Page): Promise<string> {
  return page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    if (!active || active === document.body) return "body";
    const host = (active.getRootNode() as ShadowRoot).host ?? active;
    const named =
      host.getAttribute?.("aria-label") ?? active.getAttribute("aria-label");
    return `${host.localName}: ${named ?? active.textContent?.trim() ?? ""}`;
  });
}

test("the launch screen has the accessibility tree its snapshot says", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("body")).toMatchAriaSnapshot({
    name: "launch.aria.yml",
  });
});

test("the toolbar and each section have the accessibility tree their snapshot says", async ({
  page,
}) => {
  await loadLifebar(page);
  await expect(
    page.locator('wuik-toolbar[slot="toolbar"]'),
  ).toMatchAriaSnapshot({ name: "toolbar.aria.yml" });
  for (const [index, id] of ["preview", "elements", "files"].entries()) {
    await page.locator('wuik-tabs [role="tab"]').nth(index).click();
    await expect(
      page.locator("wuik-tab-panel:not([hidden])"),
    ).toMatchAriaSnapshot({ name: `section-${id}.aria.yml` });
  }
});

test("the Open dialog and the Shortcuts dialog have the tree their snapshot says", async ({
  page,
}) => {
  await loadLifebar(page);
  await page.locator('[data-action="open-lifebar"]').click();
  await expect(
    page.locator(".workspace-shell__open-dialog"),
  ).toMatchAriaSnapshot({ name: "dialog-open.aria.yml" });
  await page.keyboard.press("Escape");
  await page.locator('[data-action="shortcuts"]').click();
  await expect(
    page.locator(".workspace-shell__shortcuts-dialog"),
  ).toMatchAriaSnapshot({ name: "dialog-shortcuts.aria.yml" });
});

test("the states' group headings are one stop of the Tab key, and the arrow keys walk them", async ({
  page,
}) => {
  await loadLifebar(page);
  await page.getByRole("tab", { name: "Preview" }).focus();
  const stops: string[] = [];
  for (let press = 0; press < 80; press += 1) {
    await page.keyboard.press("Tab");
    const control = await focusedControl(page);
    if (control === "body") break;
    stops.push(control);
  }
  expect(stops.filter((stop) => stop.startsWith("wuik-list-row"))).toHaveLength(
    1,
  );

  const headings = page.locator("wuik-list-row.state-controls__heading");
  await headings.first().locator("button").focus();
  await page.keyboard.press("ArrowDown");
  await expect(headings.nth(1).locator("button")).toBeFocused();
});

test("the keys hit a player, from anywhere on the Preview, and not on another section", async ({
  page,
}) => {
  await loadLifebar(page);
  const life = async (side: number) =>
    Number(
      await page
        .locator(`wuik-slider[data-control="life-${side}"]`)
        .getAttribute("value"),
    );
  const before = await life(0);
  await page.keyboard.press("1");
  await expect.poll(() => life(0)).toBe(before - 20);
  await page.locator('wuik-tabs [role="tab"]').nth(2).click();
  await page.keyboard.press("1");
  await page.locator('wuik-tabs [role="tab"]').nth(0).click();
  expect(await life(0)).toBe(before - 20);
});

test("on a 390 px screen the toolbar takes two rows at most", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loadLifebar(page);
  const box = await page.locator('wuik-toolbar[slot="toolbar"]').boundingBox();
  if (!box) throw new Error("the toolbar has no box");
  // A control is 34 px tall: two rows and their gaps are under 100 px, three are not.
  expect(box.height).toBeLessThan(110);
  // The visible controls of the toolbar (the dialogs it holds are closed: no box).
  const tops = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'wuik-toolbar[slot="toolbar"] wuik-button, wuik-toolbar[slot="toolbar"] wuik-theme-switch, wuik-toolbar[slot="toolbar"] wuik-locale-switcher',
      ),
    ]
      .map((el) => el.getBoundingClientRect())
      .filter((rect) => rect.height > 0)
      .map((rect) => Math.round(rect.top)),
  );
  // One row for the actions: their tops differ by a few pixels at most (a select is shorter than a button).
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(10);
});
