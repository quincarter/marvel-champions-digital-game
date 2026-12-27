import { expect, test } from "@playwright/test";
import { focusRect, pressAt, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { installPad, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { keepLayout, rectOf, unreached } from "./helpers.js";

/** What is attached to the villain (#659): his side has no cards on it, so each lies on the field as one of his own. */
for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 820, height: 1180 },
])
  test(`shows a card attached to the villain, for a press and for a pad, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await installPad(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=klaw-attachment", { landing: "Board" });
    await settle(page);
    const attached = await gameFacts<string>(
      page,
      "(s) => s.game.instances[s.game.villains[0].instanceId].attachments[0]",
    );
    const card = await waitFor(() => focusRect(page, `card:${attached}`), "Solid-Sound Body on the table");
    const field = await rectOf(page, "enemies");
    expect(card.x).toBeGreaterThanOrEqual(field.x);
    expect(card.x + card.width).toBeLessThanOrEqual(field.x + field.width);
    expect(card.width).toBeGreaterThan(50);

    await padWake(page);
    expect(await unreached(page)).not.toContain(`card:${attached}`);

    await pressAt(page, card.x + card.width / 2, card.y + card.height / 2);
    const inspected = () =>
      page.evaluate(() => {
        const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
        return sys.isActive() ? (sys.settings.data as { instanceId: string }).instanceId : null;
      });
    await waitFor(async () => ((await inspected()) === attached ? true : null), "the attached card opened");
    expect(errors).toEqual([]);
  });
