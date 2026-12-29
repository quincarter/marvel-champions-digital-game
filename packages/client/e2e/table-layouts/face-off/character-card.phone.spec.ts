import { expect, test } from "@playwright/test";
import { trackPageErrors, waitFor } from "../../helpers.js";
import { changing } from "../layout-helpers.js";
import { between, framesOf } from "./character-card-moves.js";
import { openPicked } from "./helpers.js";

test.use({ reducedMotion: "no-preference", viewport: { width: 412, height: 924 } });

test("on an upright phone the cards slide out from under the faces and back", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openPicked(page);
  // Face-off is on the table, its cards out of sight, and has come in.
  const cards = () =>
    page.evaluate(
      () =>
        (window as unknown as { __mcBoardDebug: { characterCards(): unknown[] } }).__mcBoardDebug.characterCards()
          .length,
    );
  await waitFor(async () => ((await cards()) === 2 ? true : null), "the picked table");
  await expect(changing(page)).toHaveCount(0);
  const out = await framesOf(page, "cards-tucked");
  for (const card of [0, 1]) expect(between(out, card, "y"), "places on the way out").toBeGreaterThan(3);
  const back = await framesOf(page, "cards-shown");
  expect(back.at(-1), "nothing left of them").toEqual([]);
  for (const card of [0, 1]) {
    const seen = back.flatMap((frame) => (frame[card] ? [frame[card]] : []));
    expect(seen.at(-1)!.y, "up under the face").toBeLessThan(seen[0]!.y);
  }
  expect(errors).toEqual([]);
});
