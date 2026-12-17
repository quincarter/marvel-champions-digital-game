import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Card corners (Settings ▸ Cards ▸ Card corners, a Discord request): every card square, as the scans come (the default),
 * or rounded like a printed card. The table's scans are cut when they are decoded (`art/card-corners.ts`), so the
 * corners are read off the decoded textures; the HTML pages (Inspect) round theirs with a clip.
 */

/** A card scan's texture on the table: its key and the alpha of its top-left pixel and of its middle. */
interface ScanAlpha {
  readonly key: string;
  readonly corner: number;
  readonly middle: number;
}

/** The Core Set scans the table holds (`art:` keys under bundles/cards), with their corner and middle alpha. */
const scanAlphas = (page: Page): Promise<ScanAlpha[]> =>
  page.evaluate(() => {
    type Source = CanvasImageSource & { width: number; height: number };
    const game = (
      window as unknown as {
        __mcGame: {
          textures: { getTextureKeys(): string[]; get(key: string): { getSourceImage(): Source } };
        };
      }
    ).__mcGame;
    return game.textures
      .getTextureKeys()
      .filter((key) => key.startsWith("art:") && key.includes("bundles") && /\/01\d{3}/.test(key))
      .map((key) => {
        const source = game.textures.get(key).getSourceImage();
        const copy = document.createElement("canvas");
        copy.width = source.width;
        copy.height = source.height;
        const context = copy.getContext("2d")!;
        context.drawImage(source, 0, 0);
        const alphaAt = (x: number, y: number): number => context.getImageData(x, y, 1, 1).data[3]!;
        return { key, corner: alphaAt(0, 0), middle: alphaAt(source.width >> 1, source.height >> 1) };
      });
  });

/**
 * What the screen shows at the identity card's top-left corner and at its middle (`snapshotPixel`, in game units), read
 * off the Board scene's drawn identity scan, so the check is of what is drawn, frame and all, not of the texture alone.
 */
const identityPixels = (page: Page): Promise<{ corner: number[]; middle: number[] } | null> =>
  page.evaluate(async () => {
    interface Drawn {
      type: string;
      visible: boolean;
      list?: Drawn[];
      texture?: { key: string };
      getBounds(): { x: number; y: number; centerX: number; centerY: number };
    }
    type Color = { red: number; green: number; blue: number };
    const game = (
      window as unknown as {
        __mcGame: {
          scene: { getScene(key: string): { children: { list: Drawn[] } } | null };
          renderer: { snapshotPixel(x: number, y: number, done: (color: Color) => void): void };
        };
      }
    ).__mcGame;
    const found: Drawn[] = [];
    const walk = (list: Drawn[]): void => {
      for (const item of list) {
        if (item.list) walk(item.list);
        else if (item.type === "Image" && item.visible && /\/01001[ab]\./.test(item.texture?.key ?? ""))
          found.push(item);
      }
    };
    walk(game.scene.getScene("Board")?.children.list ?? []);
    const card = found[0];
    if (!card) return null;
    const bounds = card.getBounds();
    const at = (x: number, y: number): Promise<number[]> =>
      new Promise((done) =>
        game.renderer.snapshotPixel(Math.round(x), Math.round(y), (c) => done([c.red, c.green, c.blue])),
      );
    return { corner: await at(bounds.x + 1, bounds.y + 1), middle: await at(bounds.centerX, bounds.centerY) };
  });

const storedCorners = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => {
    const raw = localStorage.getItem("mc-settings");
    return raw ? (JSON.parse(raw) as { cardCorners?: string }).cardCorners : undefined;
  });

test("a new player's cards keep square corners", async ({ page }) => {
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  await settle(page);
  // The Core Set scans are square to their edges.
  for (const scan of await scanAlphas(page)) expect(scan, scan.key).toMatchObject({ corner: 255, middle: 255 });
});

test("saved rounded corners cut every card on the table and the card in Inspect", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardCorners: "rounded" })),
  );
  await openApp(page, "screen=inspect", { landing: "Board" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  await settle(page);
  for (const scan of await scanAlphas(page)) expect(scan, scan.key).toMatchObject({ corner: 0, middle: 255 });

  const scan = page.locator("#mc-ui mc-picture-tile[corners] img.cut").first();
  await expect(scan).toBeVisible({ timeout: 30000 });
  await expect.poll(() => scan.evaluate((img) => getComputedStyle(img).clipPath)).toMatch(/round [1-9]/);
});

test("rounded corners show on the table: the identity card's corner is drawn differently, its middle the same", async ({
  page,
}) => {
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => identityPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const square = (await identityPixels(page))!;
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, version: 1, cardCorners: "rounded" }));
  });
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => identityPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const rounded = (await identityPixels(page))!;
  expect(rounded.middle).toEqual(square.middle);
  expect(rounded.corner).not.toEqual(square.corner);
});

test("picking Rounded in Settings saves it and recuts the table's cards behind", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  const before = await scanAlphas(page);
  expect(before.every((scan) => scan.corner === 255)).toBe(true);

  const settings = page.locator('#mc-ui [data-scene="SettingsOverlay"] mc-settings-page');
  await expect(settings).toBeVisible();
  await settings.getByText("Cards", { exact: true }).first().click();
  const option = settings.locator('[data-stop="row:card-corners:rounded"]');
  await option.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(option).toBeVisible();
  const box = (await option.boundingBox())!;
  if (info.project.name === "phone") await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect.poll(() => storedCorners(page), { timeout: 5000 }).toBe("rounded");
  // The same cards come back cut, once their scans are decoded again.
  const shown = new Set(before.map((scan) => scan.key));
  await expect
    .poll(
      async () => {
        const after = (await scanAlphas(page)).filter((scan) => shown.has(scan.key));
        return after.length > 0 && after.every((scan) => scan.corner === 0 && scan.middle === 255);
      },
      { timeout: 30000 },
    )
    .toBe(true);
  expect(errors).toEqual([]);
});
