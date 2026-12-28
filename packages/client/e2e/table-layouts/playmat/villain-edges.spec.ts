import { expect, test, type Page } from "@playwright/test";
import { focusRect, waitFor, zoneRect } from "../../helpers.js";
import { installPad, padWake } from "../../pad-e2e-helpers.js";
import { unreached } from "../layout-helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { centre, hoverShown, keepLayout, laidOut, newGame } from "./helpers.js";

/** Rhino with his Ivory Horn taken from the encounter deck, on the running game. */
async function attachToRhino(page: Page): Promise<void> {
  await page.evaluate(async () => {
    /* oxlint-disable typescript/no-explicit-any */
    const session = (await import("/src/session.ts" as string)) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts" as string)) as any;
    const { POOL_CARDS, POOL_DEPS } = (await import("/src/content/pool.ts" as string)) as any;
    const { config, game } = session.appSession().store.state;
    const next = structuredClone(game);
    const deck = next.encounterDecks[next.encounterDeckOrder[0]];
    const id = deck.deck.pop();
    const villain = next.villains[0].instanceId;
    next.cardPool["01100"] = POOL_CARDS.find((card: any) => card.id === "01100");
    next.instances[id] = { ...next.instances[id], cardId: "01100", faceup: true, attachedTo: villain };
    next.instances[villain].attachments.push(id);
    session.useDevHost(new DevStateHost(next, POOL_DEPS));
    await session.appSession().store.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
  });
  await laidOut(page);
}

/** What is attached to the villain peeks out beside him as a card edge of its own (#659). */

for (const size of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test(`the villain's attachment is an edge to hover, reach and press at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await installPad(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await newGame(page);
    await attachToRhino(page);
    const attached = await gameFacts<string>(
      page,
      "(s) => s.game.instances[s.game.villains[0].instanceId].attachments[0]",
    );
    const edge = await waitFor(() => focusRect(page, `card:${attached}`), "the attached card's edge");

    // Its own strip, beside the villain's card and clear of it, not the "+1" badge on him.
    const villain = (await zoneRect(page, "villain"))!;
    expect(edge.height).toBeGreaterThan(edge.width * 3);
    expect(edge.x).toBeGreaterThanOrEqual(villain.x - 1);

    await page.mouse.move(centre(edge).x, centre(edge).y);
    await waitFor(async () => ((await hoverShown(page)) === attached ? true : null), "the card under the mouse");

    await padWake(page);
    expect(await unreached(page)).not.toContain(`card:${attached}`);

    await page.mouse.click(centre(edge).x, centre(edge).y);
    const inspected = () =>
      page.evaluate(() => {
        const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
        return sys.isActive() ? (sys.settings.data as { instanceId: string }).instanceId : null;
      });
    await waitFor(async () => ((await inspected()) === attached ? true : null), "the attached card opened");
  });
}
