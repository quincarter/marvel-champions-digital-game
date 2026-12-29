import { expect, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";

/** A game with two villains (#659), the one who is not active played against by a mouse, a finger or a pad. */

/** Presses a stop of the table, given its key. */
export type Press = (key: string) => Promise<void>;

/** Opens the table and gives the second villain's id, that of the card attached to him, and what the page got wrong. */
export async function twoVillains(page: Page, keepLayout: (page: Page) => Promise<unknown>) {
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=villains&scenario=tower-defense&heroes=1&minions=0", {
    landing: "Board",
  });
  await settle(page);
  const [second, attached] = await gameFacts<string[]>(
    page,
    `(s) => {
      const { instanceId } = s.game.villains.find((v) => v.instanceId !== s.game.activeVillainId);
      return [instanceId, s.game.instances[instanceId].attachments[0]];
    }`,
  );
  return { second: second!, attached: attached!, errors };
}

/** Changes to hero form and hits the second villain, and only him. */
export async function attackSecond(page: Page, second: string, press: Press): Promise<void> {
  const damage = () =>
    gameFacts<Record<string, number>>(
      page,
      "(s) => Object.fromEntries(s.game.villains.map((v) => [v.instanceId, s.game.instances[v.instanceId].damage]))",
    );
  const before = await damage();
  const form = () => gameFacts<string>(page, "(s) => s.game.players[0].identity.form");
  const was = await form();
  await press("basic:changeForm");
  await waitFor(async () => ((await form()) === was ? null : true), "the change of form");
  await settle(page);
  await press("basic:attack");
  await settle(page);
  await press(`card:${second}`);
  await waitFor(async () => ((await damage())[second] === before[second] ? null : true), "the attack on him");
  expect(await damage()).toEqual({ ...before, [second]: before[second]! + 2 });
}

/** Waits until Inspect shows the card. */
export const opened = (page: Page, id: string, what: string) =>
  waitFor(
    () =>
      page.evaluate((wanted) => {
        const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
        return (sys.isActive() && (sys.settings.data as { instanceId: string }).instanceId === wanted) || null;
      }, id),
    `${what} opened`,
  );
