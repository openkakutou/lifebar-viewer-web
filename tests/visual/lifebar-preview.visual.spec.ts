import path from "node:path";
import { waitForVisualReady } from "@openkakutou/web-ui-kit/testing/visual-preset";
import { expect, test } from "@playwright/test";

/**
 * Visual-regression baselines for the launch screen and the three sections
 * (Preview, Elements, Files) -- driven against purpose-authored lifebar
 * fixtures loaded through the app's real folder drop zone, composed by the
 * real `lifebar` WASM module and painted on the real canvas. See
 * .vibe/decisions/010-visual-regression-fixture-uses-real-sprite-decode.md
 * for why the fixture pairs a synthetic `.def` with the project's existing
 * real `.sff` fixture, and
 * .vibe/decisions/011-visual-regression-served-via-vite-dev-not-build-preview.md
 * for why the app is served via the plain dev server rather than a build.
 */

// Real folders (a fight.def, a copy of the project's real v1-basic.sff
// sprite fixture, a bitmap font) uploaded via Playwright's directory-upload
// support, since the real app only accepts a folder through its
// `<wuik-file-drop-zone directory>`, not an arbitrary file list.
const lifebarPackDir = path.resolve(
  import.meta.dirname,
  "fixtures",
  "lifebar-pack",
);
const perPlayerSectionsDir = path.resolve(
  import.meta.dirname,
  "fixtures",
  "lifebar-pack-per-player-sections",
);

const PREVIEW_SELECTOR = ".preview-layout";
const CANVAS_SELECTOR = ".preview-layout__canvas-host canvas";

type Page = import("@playwright/test").Page;

/** A cheap fingerprint of what the preview canvas shows, or null while it shows nothing. */
function canvasFingerprint(selector: string): string | null {
  const canvas = document.querySelector<HTMLCanvasElement>(selector);
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return null;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let hash = 0;
  let painted = false;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 0) painted = true;
    hash = (hash * 31 + data[i] + data[i + 1] * 3 + data[i + 3] * 7) | 0;
  }
  if (!painted) return null;
  return String(hash);
}

/**
 * Waits for the preview to have painted, then to have come to rest: a life
 * that just changed trails for a moment, and a baseline must not catch it
 * halfway.
 */
async function waitForPicture(page: Page) {
  await page.waitForFunction(canvasFingerprint, CANVAS_SELECTOR, {
    timeout: 10_000,
  });
  let previous = "";
  await expect
    .poll(
      async () => {
        const current = await page.evaluate(canvasFingerprint, CANVAS_SELECTOR);
        const same = current === previous;
        previous = current ?? "";
        return same;
      },
      { timeout: 15_000, intervals: [500] },
    )
    .toBe(true);
}

/** Loads a fixture folder through the real folder drop zone, in English. */
async function loadFixture(page: Page, folder: string) {
  await page.goto("/");
  await page.setInputFiles('wuik-file-drop-zone input[type="file"]', folder);
  await expect(page.locator(CANVAS_SELECTOR)).toBeVisible({ timeout: 20_000 });
}

async function loadFixtureLifebar(page: Page) {
  await loadFixture(page, lifebarPackDir);
  await waitForPicture(page);
}

test.describe("lifebar viewer screens", () => {
  test("launch screen matches its baseline", async ({ page }) => {
    await page.goto("/");
    await waitForVisualReady(page);

    await expect(page).toHaveScreenshot("launch-screen.png");
  });

  test("preview matches its baseline at rest, the lifebar as the middle of a match", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);
    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-at-rest.png",
    );
  });

  test("preview matches its baseline after driving the states, with a hit that has come to rest", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);

    const driven: Record<string, string> = {
      "life-0": "35",
      "power-1": "2400",
      seconds: "12",
    };
    for (const [control, value] of Object.entries(driven)) {
      const slider = page.locator(
        `wuik-slider[data-control="${control}"] input`,
      );
      await slider.fill(value);
      await expect(slider).toHaveValue(value);
    }
    await page.locator('[data-control="hit-1"]').click();
    await waitForPicture(page);
    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-with-states.png",
    );
  });

  test("elements section matches its baseline with an element selected", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);
    await page.getByRole("tab", { name: "Elements" }).click();
    await page.locator(".elements-panel__item").nth(1).click();
    await waitForVisualReady(page);

    await expect(
      page.locator(".workspace-shell__section-body--elements"),
    ).toHaveScreenshot("elements-section.png");
  });

  test("preview outlines the selected element where it is drawn", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);
    await page.getByRole("tab", { name: "Elements" }).click();
    await page.locator(".elements-panel__item").nth(1).click();
    await page.getByRole("tab", { name: "Preview" }).click();
    await waitForPicture(page);
    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-with-outline.png",
    );
  });

  test("files section matches its baseline", async ({ page }) => {
    await loadFixtureLifebar(page);
    await page.getByRole("tab", { name: "Files" }).click();
    await waitForVisualReady(page);

    await expect(page.locator(".files-section")).toHaveScreenshot(
      "files-section.png",
    );
  });

  test("preview says the library draws nothing of a lifebar of the older per-player sections", async ({
    page,
  }) => {
    await loadFixture(page, perPlayerSectionsDir);
    await expect(page.locator(".preview-layout__status")).toContainText(
      "draws nothing of this lifebar",
    );
    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-nothing-composed.png",
    );
  });
});
