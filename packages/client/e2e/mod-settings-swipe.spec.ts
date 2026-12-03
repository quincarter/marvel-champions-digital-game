import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog, answerModNotice } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1135 (and the "no tap on finger lift" rule, #227): on a phone, the lift that ends a swipe over the Mod
 * settings list must not flip the switch it lands on. The spec stages the repo's sample scenario pack with a toggle
 * and a choice added to its `pack.json`, installs it from the local Mod Store, opens Extras on the Mod settings tab,
 * swipes the list with a real touch sequence that lifts over the switch, and expects the saved settings
 * (`mc-pack-settings`) unchanged; a real tap on the switch then saves it.
 */
const PACK = "sample-scenario";
const SETTING = "hard-mode";
const SAMPLE = fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url));
const SWITCH = `#mc-ui [data-scene="Extras"] [data-stop="mod:${PACK}:${SETTING}"]`;

/** A copy of the sample pack that declares a toggle and a choice. */
function withSettings(): string {
  const root = mkdtempSync(join(tmpdir(), "mc-e2e-mod-settings-"));
  const dir = join(root, PACK);
  cpSync(SAMPLE, dir, { recursive: true });
  const file = join(dir, "pack.json");
  const manifest = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  writeFileSync(
    file,
    JSON.stringify({
      ...manifest,
      settings: [
        { id: SETTING, kind: "toggle", default: false, label: { en: "Hard mode", es: "Modo difícil" } },
        {
          id: "art",
          kind: "choice",
          default: "classic",
          label: "Art",
          options: [
            { value: "classic", label: "Classic" },
            { value: "dark", label: "Dark" },
          ],
        },
      ],
    }),
  );
  return dir;
}

const saved = (page: Page): Promise<string | null> => page.evaluate(() => localStorage.getItem("mc-pack-settings"));

async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("a swipe that lifts over a mod setting's switch changes nothing; a tap saves it (#1135)", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "phone", "the lift of a finger is a phone's");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [PACK], { [PACK]: withSettings() });
  await serveCatalog(page, staged);
  await installPageHelpers(page);
  await quietGuide(page);

  await page.goto(`/?screen=mod-store&pack=${PACK}`);
  await waitForScene(page, "ModStore");
  await answerModNotice(page);
  await settle(page);
  await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
  await waitFor(
    async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
    `${PACK} installs`,
    90_000,
  );

  // Extras, on the Mod settings tab (a fresh load reads the installed pack at startup).
  await page.goto("/?screen=extras&tab=mods");
  await waitForScene(page, "Extras");
  const row = page.locator(SWITCH);
  await row.waitFor({ state: "visible", timeout: 60_000 });
  await settle(page);
  expect(await saved(page)).toBeNull();

  // A finger that starts lower in the list and lifts on the switch: not a press.
  const box = (await row.boundingBox())!;
  const target = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const start = { x: target.x, y: Math.min(target.y + 90, page.viewportSize()!.height - 8) };
  await swipe(page, start, target);
  await settle(page);
  expect(await saved(page), "the lift of a swipe saved nothing").toBeNull();
  await expect(row).not.toHaveAttribute("on", "");

  // A real tap does.
  await page.touchscreen.tap(target.x, target.y);
  await settle(page);
  await waitFor(async () => ((await saved(page)) ? true : null), "the tap saves the setting", 10_000);
  expect(JSON.parse((await saved(page))!)).toEqual({ [PACK]: { [SETTING]: true } });
  expect(errors).toEqual([]);
  staged.dispose();
});
