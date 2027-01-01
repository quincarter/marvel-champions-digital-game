import { expect, test, type Page } from "@playwright/test";
import { clickFocus, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { landed } from "./playmat/helpers.js";
import { centre } from "./shared.js";

/** A hero's power over their attack: a real sheet from `art/powers/`, loaded, drawn and taken away. */

type OpenGame = (page: Page) => Promise<void>;

interface Sheets {
  readonly loaded: readonly string[];
  /** How many of them are drawn now. */
  readonly drawn: number;
}

const sheets = (page: Page): Promise<Sheets> =>
  page.evaluate(() => {
    const { scene, textures } = (
      window as unknown as {
        __mcGame: {
          textures: { getTextureKeys(): string[] };
          scene: {
            getScene(key: string): {
              children: { list: { textures?: readonly { key: string }[]; visible: boolean }[] };
            };
          };
        };
      }
    ).__mcGame;
    const ours = (key: string | undefined): boolean => key?.startsWith("art/powers/") ?? false;
    return {
      loaded: textures.getTextureKeys().filter(ours),
      drawn: scene
        .getScene("Board")
        .children.list.filter((object) => object.visible && Array.isArray(object.textures))
        .filter((object) => object.textures!.some((texture) => ours(texture.key))).length,
    };
  });

async function readyToAttack(page: Page, openGame: OpenGame): Promise<void> {
  await openGame(page);
  await clickFocus(page, "basic:changeForm");
  await waitFor(() => focusRect(page, "basic:attack"), "Attack is offered");
  await landed(page);
  await settle(page);
}

export function powersPlay(openGame: OpenGame): void {
  test.describe("with motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("plays over the attack and is gone after it", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await readyToAttack(page, openGame);
      await waitFor(
        async () => (await sheets(page)).loaded.includes("art/powers/spider-man") || null,
        "his sheet is loaded",
      );
      const attack = centre((await focusRect(page, "basic:attack"))!);
      await page.mouse.click(attack.x, attack.y);
      await waitFor(async () => (await sheets(page)).drawn > 0 || null, "the power is drawn over the attack");
      await landed(page);
      expect((await sheets(page)).drawn).toBe(0);
      expect(errors).toEqual([]);
    });
  });

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("loads no sheet at all", async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (request) => void asked.push(request.url()));
      await readyToAttack(page, openGame);
      expect(asked.filter((url) => /\/spider-man[^/]*\.webp/.test(url))).toEqual([]);
      expect(await sheets(page)).toEqual({ loaded: [], drawn: 0 });
    });
  });
}
