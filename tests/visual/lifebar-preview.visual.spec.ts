import path from "node:path";
import { waitForVisualReady } from "@openkakutou/web-ui-kit/testing/visual-preset";
import { expect, test } from "@playwright/test";

/**
 * Visual-regression baselines for the launch screen and the three sections
 * (Preview, Elements, Files) -- driven against a real, purpose-authored
 * lifebar fixture loaded through the app's real folder drop zone, with
 * sprites decoded through the real `lifebar` WASM bridge. See
 * .vibe/decisions/010-visual-regression-fixture-uses-real-sprite-decode.md
 * for why the fixture pairs a synthetic `.def` with the project's existing
 * real `.sff` fixture, and
 * .vibe/decisions/011-visual-regression-served-via-vite-dev-not-build-preview.md
 * for why the app is served via the plain dev server rather than a build.
 */

// A real folder (fight.def + a byte-for-byte copy of the project's
// existing real v1-basic.sff sprite fixture -- see fight.def's own header
// comment and .vibe/decisions/010) uploaded via Playwright's
// directory-upload support, since the real app only accepts a folder
// through its `<wuik-file-drop-zone directory>`, not an arbitrary file list.
const lifebarPackDir = path.resolve(
  import.meta.dirname,
  "fixtures",
  "lifebar-pack",
);

const PREVIEW_SELECTOR = ".preview-layout";

type Page = import("@playwright/test").Page;

/**
 * Loads the fixture lifebar pack through the real folder drop zone, then
 * waits for the composite preview to have actually drawn real decoded sprite
 * pixels -- the sprite sheet's async decode-and-draw isn't otherwise
 * observable from the DOM/status text alone. Scans the whole canvas for any
 * non-transparent pixel rather than checking one hardcoded coordinate, so
 * this readiness wait stays valid regardless of where a (possibly
 * regressed) layout actually draws.
 */
async function loadFixtureLifebar(page: Page) {
  await page.goto("/");
  await page.setInputFiles(
    'wuik-file-drop-zone input[type="file"]',
    lifebarPackDir,
  );
  await expect(page.locator(".files-section")).toContainText(
    "Sprite sheet: v1-basic.sff",
  );
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        "canvas.elements-panel__canvas",
      );
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return false;
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 0) return true;
      }
      return false;
    },
    undefined,
    { timeout: 10_000 },
  );
}

test.describe("lifebar viewer screens", () => {
  test("launch screen matches its baseline", async ({ page }) => {
    await page.goto("/");
    await waitForVisualReady(page);

    await expect(page).toHaveScreenshot("launch-screen.png");
  });

  test("preview matches its baseline at rest (default simulated values)", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);
    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-at-rest.png",
    );
  });

  test("preview matches its baseline after driving simulated values, with diagnostic overlays visible", async ({
    page,
  }) => {
    await loadFixtureLifebar(page);

    // Section order in the fixture (Files=0, P1 Life=1, P2 Life=2, P1
    // Power=3, P2 Power=4, Combo=5) gives these slot keys -- see
    // src/simulation/simulated-values.ts's `detectSimulatableSlots`.
    const driven: Record<string, string> = {
      "life-1": "35",
      "life-2": "80",
      "power-3": "60",
      "power-4": "15",
      "combo-5": "12",
    };
    for (const [slotKey, value] of Object.entries(driven)) {
      const slider = page.locator(
        `wuik-slider[data-slot-key="${slotKey}"] input`,
      );
      await slider.fill(value);
      await expect(slider).toHaveValue(value);
    }

    await waitForVisualReady(page);

    await expect(page.locator(PREVIEW_SELECTOR)).toHaveScreenshot(
      "preview-with-simulated-values.png",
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

  test("files section matches its baseline", async ({ page }) => {
    await loadFixtureLifebar(page);
    await page.getByRole("tab", { name: "Files" }).click();
    await waitForVisualReady(page);

    await expect(page.locator(".files-section")).toHaveScreenshot(
      "files-section.png",
    );
  });
});
