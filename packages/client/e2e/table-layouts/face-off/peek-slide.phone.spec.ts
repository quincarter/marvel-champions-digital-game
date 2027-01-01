import { test } from "@playwright/test";
import { slidesAlongTheHand, slidesAlongTheHeldHand, staysOnTheCardSlidTo } from "../peek-slide.js";

/** A phone, a phone held sideways, and a tablet, where the hand does not scroll. */
for (const size of [
  { width: 375, height: 667 },
  { width: 860, height: 360 },
  { width: 1180, height: 820 },
])
  test(`a finger that holds a hand card slides on to the others at ${size.width}x${size.height} (#1856)`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await slidesAlongTheHand(page, "face-off", size);
  });

test("with Long press on Inspect, the card slid to is the one that stays up (#1856)", async ({ page }) => {
  test.setTimeout(120_000);
  await staysOnTheCardSlidTo(page, "face-off", { width: 375, height: 667 });
});

test("a finger slides along the hand held large for a discard, and scrolls it (#1856)", async ({ page }) => {
  test.setTimeout(150_000);
  await slidesAlongTheHeldHand(page, "face-off", { width: 375, height: 667 });
});
