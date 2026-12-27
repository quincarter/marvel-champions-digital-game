import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { cast, centre, expectOnScreen } from "../shared.js";
import { closeTableView, openPicked, rectOf } from "./helpers.js";

const ZONES = ["threat", "enemies", "encounter", "playArea", "hand", "actionBar"] as const;

const over = (a: Rect, b: Rect): boolean =>
  a.x + 1 < b.x + b.width && b.x + 1 < a.x + a.width && a.y + 1 < b.y + b.height && b.y + 1 < a.y + a.height;

test("a phone shows both faces and the whole table at once, upright and sideways, and a tap plays on it", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openPicked(page);
  await closeTableView(page);
  const { villain, hero, scheme } = await cast(page);
  for (const size of [
    { width: 412, height: 924 },
    { width: 924, height: 412 },
    { width: 375, height: 667 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(size);
    await settle(page);
    const name = `${size.width} by ${size.height}`;
    expect(await zoneRect(page, "tabs"), `${name}: no tabs`).toBeNull();
    const rects = new Map<string, Rect>();
    for (const zone of ZONES) {
      const rect = await rectOf(page, zone);
      expectOnScreen(page, rect, `${name}: ${zone}`);
      for (const [other, at] of rects) {
        // The encounter deck stands in the villain's row.
        if (other === "enemies" && zone === "encounter") continue;
        expect(over(rect, at), `${name}: ${zone} over ${other}`).toBe(false);
      }
      rects.set(zone, rect);
    }
    const faces: Rect[] = [];
    for (const id of [hero, villain, scheme]) {
      const card = await waitFor(() => focusRect(page, `card:${id}`), `${name}: a card everyone needs`);
      expectOnScreen(page, card, `${name}: a card everyone needs`);
      faces.push(card);
    }
    expect(faces[0]!.x + faces[0]!.width, `${name}: the hero left of the villain`).toBeLessThanOrEqual(faces[1]!.x + 1);
  }
  const form = () => gameFacts<string>(page, "(s) => s.game.players[0].identity.form");
  const before = await form();
  const flip = centre((await focusRect(page, "basic:changeForm"))!);
  await page.touchscreen.tap(flip.x, flip.y);
  await waitFor(async () => ((await form()) === before ? null : true), "the hero changed form");
  expect(errors).toEqual([]);
});
