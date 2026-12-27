/** Picking a target on a phone, where the villain is a whole side of the table: his outcome lies clear of his name. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { centre, splashGone } from "../shared.js";
import { keepLayout, rectOf } from "./helpers.js";

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`the villain's side is attacked with one press at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1", { landing: "Board" });
    await splashGone(page);
    await settle(page);
    const press = async (key: string) => {
      const at = centre((await waitFor(() => focusRect(page, key), key))!);
      await page.touchscreen.tap(at.x, at.y);
      await settle(page);
    };
    await press("basic:changeForm");
    await press("basic:attack");

    /** Where the words are drawn, wherever they are nested; null when out of sight. */
    const drawn = (words: string) =>
      page.evaluate((wanted) => {
        type Drawn = {
          type: string;
          text?: string;
          visible: boolean;
          list?: Drawn[];
          getBounds?: () => { x: number; y: number; width: number; height: number };
        };
        const find = (list: Drawn[]): Drawn | undefined => {
          for (const each of list) {
            if (!each.visible) continue;
            if (each.type === "Text" && each.text?.replace(/\s+/g, " ").toLowerCase() === wanted.toLowerCase())
              return each;
            const inside = each.list && find(each.list);
            if (inside) return inside;
          }
          return undefined;
        };
        const at = find(window.__mcGame!.scene.getScene("Board").children.list as never)?.getBounds?.();
        return at ? { x: at.x, y: at.y, width: at.width, height: at.height } : null;
      }, words);
    const outcome = await waitFor(() => drawn("14 HP → 11 HP"), "what the attack does to the villain");
    const name = (await drawn("Rhino"))!;
    const side = await rectOf(page, "villain");
    expect(outcome.x).toBeGreaterThanOrEqual(side.x);
    expect(outcome.y).toBeGreaterThanOrEqual(side.y);
    const clear =
      outcome.x + outcome.width <= name.x ||
      name.x + name.width <= outcome.x ||
      outcome.y + outcome.height <= name.y ||
      name.y + name.height <= outcome.y;
    expect(clear, "the outcome is clear of the villain's name").toBe(true);

    const damage = () => gameFacts<number>(page, '(s) => s.game.instances["i1"].damage');
    expect(await damage()).toBe(0);
    await press("card:i1");
    await expect.poll(damage, "one press attacks").toBe(3);
  });
