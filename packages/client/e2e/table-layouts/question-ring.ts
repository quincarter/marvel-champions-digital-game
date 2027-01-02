/**
 * With a controller in hand, a question on the table (#659) always shows the focus ring: as it comes up, after B, and on
 * the table again once it is gone. Each layout's own specs call these with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake, setAxis } from "../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { installWave6Helpers } from "../wave6-helpers-a.js";
import type { Layout } from "./asked-box.js";
import { focusedKey, padTo, teamUpGone } from "./layout-helpers.js";

interface Hook {
  __mcFocusState: Record<string, (() => { focus: string | null }) | undefined>;
  __mcBoardDebug: {
    focusRingShown(): boolean;
    setBoardPad(pad: { playArea: number }): void;
    selectionKind(): string;
    paymentView(): { sources: { optionId: string }[] } | null;
  };
  __mcChoiceDebug: { focusKey(): string | null; ringShown(): boolean };
}

const RIGHT_STICK_X = 2;

/** What a question on the table opens with the ring on, by the dev table that asks it. */
const QUESTIONS = [
  ["several effects", "asked-box&pick=effects", /^option:/],
  ["a Response to use", "asked-box&pick=response", /^confirm$/],
  ["a pick of schemes", "asked-box&pick=scheme", /^option:/],
  ["cards of the hand", "hand-pick&pick=cards", /^option:/],
  ["a player to pick", "player-pick&pick=one", /^option:/],
] as const;

const pending = (page: Page) => gameFacts<boolean>(page, "(s) => s.game.pendingChoice != null");
const asked = (page: Page) =>
  page.evaluate(() => {
    const { focusKey, ringShown } = (window as unknown as Hook).__mcChoiceDebug;
    return { at: focusKey(), ring: ringShown() };
  });
const onBoard = async (page: Page) => ({
  at: await focusedKey(page),
  ring: await page.evaluate(() => (window as unknown as Hook).__mcBoardDebug.focusRingShown()),
});
const selection = (page: Page) => page.evaluate(() => (window as unknown as Hook).__mcBoardDebug.selectionKind());

/** The ring's name for the first card in the yellow box's row of what can pay. */
async function payerStop(page: Page): Promise<string | null> {
  const sources = await page.evaluate(() => {
    const { paymentView } = (window as unknown as Hook).__mcBoardDebug;
    return (paymentView()?.sources ?? []).map(({ optionId }) => `payer:${optionId}`);
  });
  for (const source of sources) {
    const rect = await focusRect(page, source);
    for (let index = 0; rect && index < 20; index++) {
      const stop = await focusRect(page, `bar:${index}`);
      if (stop && stop.x === rect.x && stop.y === rect.y) return `bar:${index}`;
    }
  }
  return null;
}

async function open(page: Page, layout: Layout, fixture: string): Promise<void> {
  await installPad(page);
  await installWave6Helpers(page);
  await layout.keep(page);
  // No guide: its strip has stops of its own.
  await page.addInitScript(() =>
    localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true })),
  );
  await openApp(page, `screen=board&unlock=all&fixture=${fixture}`, { landing: "Board" });
  await settle(page);
  await padWake(page);
}

const sceneUp = (page: Page, key: string, up: boolean) =>
  waitFor(async () => (await activeScenes(page)).includes(key) === up || null, `${key} ${up ? "up" : "gone"}`);

const shot = async (page: Page, layout: Layout, name: string) => {
  const { width, height } = page.viewportSize()!;
  if (process.env.SHOT_DIR)
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${layout.name}-${name}-${width}x${height}.png` });
};

export function questionRingTests(layout: Layout): void {
  for (const [what, fixture, first] of QUESTIONS)
    test(`a controller's ring is on ${what} from the start, and B never loses it`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await open(page, layout, fixture);
      await waitFor(async () => (await pending(page)) || null, "the question", 60_000);
      // Hero cards fly out first: the ring comes as they land.
      await waitFor(async () => (await asked(page)).ring || null, "the ring, with nothing pressed");
      const start = await asked(page);
      expect(start.at).toMatch(first);
      await shot(page, layout, `ring-${fixture.replace(/\W+/g, "-")}`);

      // The ring follows a step, and B brings it back to where it began.
      for (const way of ["down", "right", "up", "left"] as const) {
        await padTap(page, PAD[way]);
        if ((await asked(page)).at !== start.at) break;
      }
      expect(await asked(page)).not.toEqual(start);
      await padTap(page, PAD.b);
      expect(await asked(page)).toEqual(start);
      expect(errors).toEqual([]);
    });

  test("B out of picking an enemy gives a controller's ring back to Attack", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "play-area-full&enemies=1");
    await teamUpGone(page);
    await padTo(page, "basic:changeForm");
    await padTap(page, PAD.a);
    await settle(page);
    await padTo(page, "basic:attack");
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "targeting" || null, "the enemies to pick from");
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: expect.stringMatching(/^card:/), ring: true });
    await padTap(page, PAD.b);
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: "basic:attack", ring: true });
  });

  test("a controller keeps a ring on the table once the power it stood on is used", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "abilities");
    await padTo(page, "basic:attack");
    await padTap(page, PAD.a);
    const attacked = "(s) => s.game.players[0].playArea.some((id) => s.game.instances[id].exhausted)";
    await waitFor(async () => (await gameFacts<boolean>(page, attacked)) || null, "the ally's attack");
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: expect.stringMatching(/^card:/), ring: true });
  });

  test("from the picture of a card that can pay, B gives the ring back to the card played", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "abilities");
    const [card] = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
    await padTo(page, `card:${card}`);
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "paying" || null, "the payment");
    await settle(page);
    await padTo(page, await waitFor(() => payerStop(page), "a card in the row of what can pay"));
    await padTap(page, PAD.b);
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: `card:${card}`, ring: true });
  });

  tableRingTests(layout);
}

/** What is the same on every table a question is asked on, so one layout runs it: presses too soon, and the banner. */
export function questionPressTests(layout: Layout): void {
  test("the A that raised a question, doubled, does not answer it, and a moment later A does", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "asked-box&pick=effects");
    await waitFor(async () => (await asked(page)).ring || null, "the ring");
    // B puts the ring back afresh, as the question did, and the clock is held so the next press comes at once after.
    await padTap(page, PAD.down);
    await page.evaluate(() => {
      const now = Date.now();
      Date.now = () => now;
    });
    await padTap(page, PAD.b);
    await padTap(page, PAD.a);
    expect(await pending(page)).toBe(true);
    await page.evaluate(() => {
      const later = Date.now() + 600;
      Date.now = () => later;
    });
    await padTap(page, PAD.a);
    await waitFor(async () => !(await pending(page)) || null, "the answer");
  });

  test("the A that leaves Pause, doubled, does not answer the question under it", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "asked-box&pick=effects");
    await waitFor(async () => (await asked(page)).ring || null, "the ring");
    const { at } = await asked(page);
    await padTap(page, PAD.start);
    await sceneUp(page, "PauseOverlay", true);
    await settle(page);
    const onPause = () =>
      page.evaluate(() => (window as unknown as Hook).__mcFocusState["PauseOverlay"]?.().focus ?? null);
    for (let step = 0; step < 40 && (await onPause()) !== "resume"; step++) await padTap(page, PAD.down);
    await page.evaluate(() => {
      const now = Date.now();
      Date.now = () => now;
    });
    await padTap(page, PAD.a);
    await sceneUp(page, "PauseOverlay", false);
    await padTap(page, PAD.a);
    await page.waitForTimeout(500);
    expect(await pending(page), "nothing was answered").toBe(true);
    expect(await asked(page)).toEqual({ at, ring: true });
  });

  test("looking at the table, a controller's ring is on the way back, and A never answers unseen", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "asked-box&pick=response");
    await waitFor(async () => (await asked(page)).ring || null, "the ring, with nothing pressed", 60_000);
    await padTap(page, PAD.view);
    await settle(page);
    expect(await asked(page)).toEqual({ at: "peek-back", ring: true });
    await padTap(page, PAD.b);
    await settle(page);
    expect((await asked(page)).at, "B goes back too").toBe("confirm");
    await padTap(page, PAD.view);
    await settle(page);
    expect((await asked(page)).at).toBe("peek-back");
    expect((await onBoard(page)).ring, "one ring on the screen").toBe(false);
    await shot(page, layout, "ring-peek");
    await padTap(page, PAD.left);
    expect((await asked(page)).at, "Move is a stop too").toBe("peek-move");
    await padTap(page, PAD.a);
    await settle(page);
    expect((await asked(page)).at, "the banner moved, and is still up").toBe("peek-move");
    await padTap(page, PAD.right);
    await padTap(page, PAD.a);
    await settle(page);
    expect(await asked(page), "the question, with its ring").toEqual({ at: "confirm", ring: true });
    expect(await pending(page), "nothing was answered").toBe(true);
    expect(errors).toEqual([]);
  });
}

/** What the table itself asks, on every layout: an attacker to choose, and a card to pay for. */
export function tableRingTests(layout: Layout): void {
  test("a controller's ring is on an attacker to choose, and B gives it back to Attack", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "attackers");
    await padTo(page, "basic:attack");
    // A doubled A: the clock is held, so the second comes at once after the first.
    await page.evaluate(() => {
      const now = Date.now();
      Date.now = () => now;
    });
    await padTap(page, PAD.a);
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "choosingSource" || null, "the attackers");
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: expect.stringMatching(/^card:/), ring: true });
    await shot(page, layout, "ring-attackers");
    // From another attacker too, B goes back to Attack.
    const [other] = await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea");
    await padTo(page, `card:${other}`);
    await padTap(page, PAD.b);
    await settle(page);
    expect(await selection(page)).toBe("idle");
    expect(await onBoard(page)).toEqual({ at: "basic:attack", ring: true });
    expect(errors).toEqual([]);
  });

  test("a doubled A on the attacker makes one attack", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "attackers");
    await padTo(page, "basic:attack");
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "choosingSource" || null, "the attackers");
    await settle(page);
    const [ally] = await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea");
    await padTo(page, `card:${ally}`);
    // The clock is held, so the second A comes at once after the first. Rhino is the one enemy: the first attacks him.
    await page.evaluate(() => {
      const now = Date.now();
      Date.now = () => now;
    });
    await padTap(page, PAD.a);
    await padTap(page, PAD.a);
    const used = () =>
      gameFacts<number>(page, "(s) => Object.values(s.game.instances).filter((c) => c.exhausted).length");
    const spent = `(s) => s.game.instances["${ally}"].exhausted`;
    await waitFor(async () => (await gameFacts<boolean>(page, spent)) || null, "the attack");
    await settle(page);
    expect(await selection(page), "no second attack began").toBe("idle");
    expect(await used()).toBe(1);
    expect((await onBoard(page)).ring).toBe(true);
    expect(errors).toEqual([]);
  });

  test("a controller's ring is on a card to pay with, and B gives it back to the card played", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await open(page, layout, "abilities");
    const [card] = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
    await padTo(page, `card:${card}`);
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "paying" || null, "the payment");
    await settle(page);
    const paying = await onBoard(page);
    expect(paying).toEqual({ at: expect.stringMatching(/^(card|bar):/), ring: true });
    expect(paying.at).not.toBe(`card:${card}`);
    await shot(page, layout, "ring-paying");
    await padTap(page, PAD.b);
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: `card:${card}`, ring: true });
    expect(errors).toEqual([]);
  });
}

/** On a phone with tabs, whose cards in play are all on one of them. */
export function hiddenAttackerTests(layout: Layout): void {
  test("with the attackers on another tab, the ring is on one of their buttons, not on Cancel", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "attackers");
    const allies = await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea");
    for (let jump = 0; jump < 6 && (await focusRect(page, `card:${allies[0]}`)); jump++) await padTap(page, PAD.rb);
    expect(await focusRect(page, `card:${allies[0]}`), "the allies are on another tab").toBeNull();
    await padTo(page, "basic:attack");
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "choosingSource" || null, "the attackers");
    await settle(page);
    const { at, ring } = await onBoard(page);
    expect({ at, ring }).toEqual({ at: expect.stringMatching(/^card:/), ring: true });
    await shot(page, layout, "ring-hidden-attackers");
    await page.waitForTimeout(600);
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) !== "choosingSource" || null, "the attacker chosen");
    await settle(page);
    const acting = await gameFacts<number>(
      page,
      "(s) => Object.values(s.game.instances).filter((c) => c.exhausted).length",
    );
    expect((await selection(page)) === "targeting" || acting > 0, "the attack goes on").toBe(true);
  });

  test("an attacker scrolled off a long row is stepped to on the row, not passed over", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, layout, "attackers");
    await page.evaluate(() => (window as unknown as Hook).__mcBoardDebug.setBoardPad({ playArea: 13 }));
    await settle(page);
    await padTo(page, "basic:attack");
    await padTap(page, PAD.a);
    await waitFor(async () => (await selection(page)) === "choosingSource" || null, "the attackers");
    const [first, second] = await gameFacts<string[]>(page, "(s) => s.game.players[0].playArea");
    await padTo(page, `card:${second}`);
    // The stick, until the first is on its button in the bar.
    const place = async (key: string) => JSON.stringify(await focusRect(page, key));
    await setAxis(page, RIGHT_STICK_X, 1);
    await waitFor(async () => (await place(`card:${first}`)) === (await place(`source:${first}`)) || null, "it is off");
    await setAxis(page, RIGHT_STICK_X, 0);
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: `card:${second}`, ring: true });
    await padTap(page, PAD.left);
    await settle(page);
    expect(await onBoard(page)).toEqual({ at: `card:${first}`, ring: true });
    expect(await place(`card:${first}`), "on the card").not.toBe(await place(`source:${first}`));
  });
}
