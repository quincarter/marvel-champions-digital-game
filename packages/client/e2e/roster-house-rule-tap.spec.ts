import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, settle, waitFor } from "./helpers.js";
import { answerModNotice, communityPackIds, serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, installWave6Helpers, openSaga, routeStops, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * House rules on a campaign's roster (issue #1135) on a phone: a swipe of the roster that lifts over a house rule's switch row
 * must not flip it (the no-tap-on-lift rule, issue #227; `onTap` through `mc-switch-row`). Only a tap flips it. The Lost Traits
 * pack is installed from the staged Mod Store the way `campaign-custom-hero.spec.ts` installs a hero pack; the flip is read off
 * the pixels of the row, so the spec needs no hook.
 */
const RULE_PACK = "lost-traits-bf";
const STOP = `house-rule:${RULE_PACK}`;

async function installFromStore(page: Page, packId: string): Promise<void> {
  await page.goto(`/?screen=mod-store&pack=${packId}&unlock=all`);
  await waitForScene(page, "ModStore");
  await answerModNotice(page);
  await settle(page);
  await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
  await waitFor(
    async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
    `${packId} installs`,
    90_000,
  );
  await settle(page);
}

/** A real touch drag from `from` to `to`, lifting at `to`. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    const y = from.y + ((to.y - from.y) * i) / 10;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: to.x, y, id: 1 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
}

test("a touch that lifts on a roster house rule leaves it alone; a tap flips it", async ({ page, baseURL }, info) => {
  test.skip(info.project.name !== "phone", "touch only");
  test.setTimeout(300_000);
  expect(communityPackIds(), "the Lost Traits pack is fetched (pnpm packs:fetch)").toContain(RULE_PACK);
  const staged = await stageCatalog(baseURL!, [RULE_PACK]);
  try {
    const errors = trackErrors(page);
    await serveCatalog(page, staged);
    await installWave6Helpers(page);
    await quietGuide(page);
    await installFromStore(page, RULE_PACK);

    await page.goto("/?unlock=all");
    await openSaga(page);
    await clickStop(page, "vol-1", "CampaignSaga");
    await settle(page);
    await clickStop(page, "cta", "CampaignSaga");
    await waitForScene(page, "CampaignCover");
    await settle(page);
    await clickStop(page, "cta", "CampaignCover");
    await waitForScene(page, "CampaignRoster");
    await settle(page);

    const viewport = page.viewportSize()!;
    const rule = async () => {
      const found = (await routeStops(page, "CampaignRoster"))?.stops.find((stop) => stop.key === STOP);
      expect(found, "the house rule's switch row").toBeTruthy();
      return found!.rect;
    };
    /** The switch's state, read off its element (through the shadow roots): aria-checked, else its `on` attribute. */
    const isOn = () =>
      page.evaluate((stop) => {
        const find = (root: ParentNode): Element | null => {
          const hit = root.querySelector(`[data-stop='${stop}']`);
          if (hit) return hit;
          for (const node of root.querySelectorAll("*")) {
            const inner = node.shadowRoot ? find(node.shadowRoot) : null;
            if (inner) return inner;
          }
          return null;
        };
        const el = find(document);
        if (!el) throw new Error("no switch row " + stop);
        return (el.getAttribute("aria-checked") ?? String(el.hasAttribute("on"))) === "true" || el.hasAttribute("on");
      }, STOP);
    // Bring the row into the middle of the screen with swipes (the body scrolls natively).
    const inBand = (at: { y: number; height: number }) => at.y > 140 && at.y + at.height < viewport.height - 140;
    for (let guard = 0; guard < 6 && !inBand(await rule()); guard++) {
      await drag(page, { x: viewport.width / 2, y: viewport.height - 160 }, { x: viewport.width / 2, y: 160 });
    }
    const rect = await rule();
    expect(inBand(rect), "the row is in the middle band after the swipes").toBe(true);
    expect(await isOn(), "the rule starts off").toBe(false);

    // A scroll that starts ON the row and lifts on it (the row follows the finger): the lift must not flip it.
    const onRow = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await drag(page, onRow, { x: onRow.x, y: onRow.y + 100 });
    const scrolled = await rule();
    expect(Math.abs(scrolled.y - rect.y), "the row moved with the finger, so the lift lands on it").toBeGreaterThan(60);
    expect(await isOn(), "the swipe's lift flipped the rule").toBe(false);

    // A tap flips it.
    await page.touchscreen.tap(scrolled.x + scrolled.width / 2, scrolled.y + scrolled.height / 2);
    await settle(page);
    expect(await isOn(), "a tap flips the rule").toBe(true);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
