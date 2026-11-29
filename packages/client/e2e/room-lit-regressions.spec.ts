import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Regressions from the phase 3 review (#1049): a live room update while a press is armed, the Epic rename field's
 * cutout through the pop-up's slide, and the deck picker's "Sending your deck" veil owning every input.
 */

const calls = (page: Page): Promise<string[]> =>
  page.evaluate(() => (globalThis as unknown as { __mcRoomCalls?: string[] }).__mcRoomCalls ?? []);

test("a live update during an armed lobby press: the lift presses nothing for the person it now shows", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a mouse press");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=room-lobby&as=host", { landing: "RoomLobby" });
  const button = page.locator('#mc-ui [data-scene="RoomLobby"] mc-room-lobby-page [data-key="seat:s1"]').first();
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // The same-looking Take back, now for another person.
  await page.evaluate(() =>
    (window as unknown as { __mcLobbyPatchSeat: (id: string, patch: object) => void }).__mcLobbyPatchSeat("s1", {
      holder: "p9",
      holderName: "Bo",
    }),
  );
  await page.mouse.up();
  await settle(page);
  expect(await calls(page), "the lift acted on the new person").toEqual([]);
  await button.click();
  await expect.poll(() => calls(page)).toContainEqual("denySeat(s1,p9)");
  expect(errors).toEqual([]);
});

test("the Epic rename field is a real input inside the sheet's box, and moves with it", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a mouse");
  test.setTimeout(120_000);
  await openApp(page, "screen=room-lobby&epic=organizer", { landing: "RoomLobby" });
  const rename = page.locator('#mc-ui [data-scene="RoomLobby"] mc-room-lobby-page [data-key="rename:t1"]').first();
  await rename.scrollIntoViewIfNeeded();
  await rename.click();
  const sheet = page.locator('#mc-ui [data-scene="EpicSheetOverlay"] mc-epic-sheet');
  const field = sheet.locator('[data-stop="rename-field"]');
  await expect(field).toBeVisible();
  // The field is the sheet's own input (no cut-out in a canvas box): it sits inside the dialog's box and holds the name.
  const inside = await page.evaluate(() => {
    const host = document.querySelector('#mc-ui [data-scene="EpicSheetOverlay"] mc-epic-sheet');
    const dialog = host?.shadowRoot?.querySelector("mc-dialog");
    const box = dialog?.shadowRoot?.querySelector(".box")?.getBoundingClientRect();
    const input = host?.shadowRoot?.querySelector('[data-stop="rename-field"]')?.shadowRoot?.querySelector("input");
    const f = input?.getBoundingClientRect();
    return {
      value: input?.value ?? null,
      within:
        !!box && !!f && f.x >= box.x - 1 && f.y >= box.y - 1 && f.right <= box.right + 1 && f.bottom <= box.bottom + 1,
    };
  });
  expect(inside.within, "the field is inside the sheet's box").toBe(true);
  expect(inside.value).toBeTruthy();
});

test("while a deck is sending, presses, keys and back do nothing until the answer", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a mouse and keys");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.addInitScript(() => {
    (globalThis as unknown as { __mcPickHold: Promise<void> }).__mcPickHold = new Promise<void>((resolve) => {
      (globalThis as unknown as { __mcRelease: () => void }).__mcRelease = resolve;
    });
  });
  await openApp(page, "screen=room-deck-picker&as=guest", { landing: "RoomDeckPicker" });
  const scene = '#mc-ui [data-scene="RoomDeckPicker"]';
  await page.locator(`${scene} mc-room-deck-picker-page [data-stop^="deck:"]`).first().click();
  const use = page.locator(`${scene} mc-room-deck-picker-page [data-stop="panel:use"]`);
  await expect(use).not.toHaveAttribute("disabled", "", { timeout: 30_000 });
  await use.click();
  // Everything under the veil is inert (the page's content wrapper), and the veil itself stands over it.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const page = document.querySelector('#mc-ui [data-scene="RoomDeckPicker"] mc-room-deck-picker-page');
        return {
          inert: (page?.shadowRoot?.querySelector(".content") as HTMLElement | null)?.inert ?? false,
          veil: page?.shadowRoot?.querySelector(".veil") !== null,
        };
      }),
    )
    .toEqual({ inert: true, veil: true });
  for (const key of ["Tab", "Enter", "Escape", "ArrowDown", "Enter"]) await pressKey(page, key);
  await page.mouse.click(60, 30);
  await page.mouse.click(300, 400);
  await settle(page);
  expect(await calls(page), "nothing was sent before the answer").toEqual([]);
  expect(await activeScenes(page)).toContain("RoomDeckPicker");
  await page.evaluate(() => (globalThis as unknown as { __mcRelease: () => void }).__mcRelease());
  await waitFor(async () => ((await calls(page)).length > 0 ? true : null), "the held answer arrives", 10_000);
  expect((await calls(page))[0]).toMatch(/^chooseDeck\(s1,/);
  expect(errors).toEqual([]);
});
