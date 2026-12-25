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
const turnedDir = path.resolve(
  import.meta.dirname,
  "fixtures",
  "lifebar-pack-turned",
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

    // The groups the states are folded into: "Timer and round" is closed at first.
    await page.locator('wuik-list-row[data-group="timer"]').click();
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

  test("preview matches its baseline with frames scaled, turned and blended", async ({
    page,
  }) => {
    await loadFixture(page, turnedDir);
    await waitForPicture(page);
    await waitForVisualReady(page);

    await expect(page.locator(CANVAS_SELECTOR)).toHaveScreenshot(
      "preview-turned.png",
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

test.describe("the blends of a canvas", () => {
  // A 2D canvas has no subtractive operation: the painter inverts the box,
  // adds the sprite and inverts again. Run in a real browser on known colours.
  test("the subtractive blend equals the arithmetic on a known backdrop", async ({
    page,
  }) => {
    await page.goto("/");
    const painted = await page.evaluate(async () => {
      const { createListPainter } = await import(
        "/src/preview/list-painter.ts"
      );
      const run = (ops: number[][]) => {
        const canvas = document.createElement("canvas");
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
        ctx.fillStyle = "rgb(200,100,50)";
        ctx.fillRect(0, 0, 8, 8);
        const painter = createListPainter({
          resolveSprites: (requests) =>
            requests.map(() => {
              const pixels = new Uint8Array(4 * 4 * 4);
              for (let i = 0; i < pixels.length; i += 4) {
                pixels.set([100, 100, 100, 255], i);
              }
              return { ok: true as const, pixels, width: 4, height: 4 };
            }),
          glyph: () => ({ ok: false as const, error: "none" }),
          face: () => null,
          bake: (pixels, width, height) => {
            const image = document.createElement("canvas");
            image.width = width;
            image.height = height;
            const c = image.getContext("2d") as CanvasRenderingContext2D;
            c.putImageData(
              new ImageData(new Uint8ClampedArray(pixels), width, height),
              0,
              0,
            );
            return image;
          },
          // The darkening pass draws a black copy of the sprite (a tint that multiplies by 0).
          tint: (source, width, height) => {
            const copy = document.createElement("canvas");
            copy.width = width;
            copy.height = height;
            const c = copy.getContext("2d") as CanvasRenderingContext2D;
            c.drawImage(source, 0, 0);
            c.globalCompositeOperation = "source-atop";
            c.fillStyle = "#000";
            c.fillRect(0, 0, width, height);
            return copy;
          },
          onAssetError: () => {},
        });
        painter.paint(ctx, { ops, texts: [] }, 1);
        const inside = Array.from(ctx.getImageData(1, 1, 1, 1).data);
        const outside = Array.from(ctx.getImageData(6, 6, 1, 1).data);
        return { inside, outside };
      };
      const sprite = [0, 1, 0, 0, 0, 4, 4, 0];
      return {
        full: run([[8, 2, 255, 255], sprite, [9]]),
        half: run([[8, 2, 128, 255], sprite, [9]]),
        darkened: run([[8, 2, 255, 128], sprite, [9]]),
        clipped: run([[4, 0, 0, 8, 8], [8, 2, 255, 255], sprite, [9], [5]]),
      };
    });
    const near = (got: number[], want: number[]) => {
      got.forEach((v, i) =>
        expect(Math.abs(v - want[i])).toBeLessThanOrEqual(2),
      );
    };
    // 200,100,50 less 100 each, cut at 0
    near(painted.full.inside, [100, 0, 0, 255]);
    // less 100 * 128/255 = 50
    near(painted.half.inside, [150, 50, 0, 255]);
    // darkened to 128/255 of itself (the destination share), then 100 taken off
    near(painted.darkened.inside, [0, 0, 0, 255]);
    // outside the sprite the backdrop is untouched by the two inversions
    near(painted.full.outside, [200, 100, 50, 255]);
    near(painted.clipped.inside, [100, 0, 0, 255]);
  });
});
