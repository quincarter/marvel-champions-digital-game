import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { padTo, teamUpGone } from "../layout-helpers.js";
import { keepLayout } from "./helpers.js";

/** Attacking with no pointer (#659, #1341): the arrow goes with the ring from enemy to enemy, and hits the one it names. */

const aim = (page: Page) =>
  page.evaluate(() =>
    (
      window as unknown as { __mcBoardDebug: { tableAim(): { over: string; title: string } | null } }
    ).__mcBoardDebug.tableAim(),
  );

/** What a blow changes: the damage on an enemy, or its being on the table at all once defeated. */
const stateOf = (page: Page, id: string) =>
  gameFacts<string>(
    page,
    `(s) => {
      const it = s.game.instances["${id}"];
      const gone = Object.values(s.game.encounterDecks).some((deck) => deck.discard.includes("${id}"));
      return JSON.stringify([it?.damage, it?.engagedWith, gone]);
    }`,
  );

for (const pad of [false, true])
  test(`${pad ? "a pad" : "the keyboard"} moves the arrow from one enemy to another`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    if (pad) await installPad(page);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&enemies=1", { landing: "Board" });
    await teamUpGone(page);
    await settle(page);
    if (pad) await padWake(page);
    const press = (key: string, button: number) => (pad ? padTap(page, button) : page.keyboard.press(key));

    // Into hero form, then Attack.
    if (pad) await padTo(page, "basic:changeForm");
    await press("v", PAD.a);
    await settle(page);
    if (pad) await padTo(page, "basic:attack");
    await press("z", PAD.a);
    await waitFor(
      () =>
        page.evaluate(
          () =>
            (window as unknown as { __mcBoardDebug: { selectionKind(): string } }).__mcBoardDebug.selectionKind() ===
            "targeting",
        ),
      "the question on the table",
    );
    if (!(await aim(page))) await press("ArrowRight", PAD.right);
    const first = await waitFor(() => aim(page), "the arrow");
    await press("ArrowLeft", PAD.left);
    const second = await waitFor(async () => {
      const now = await aim(page);
      return now && now.over !== first.over ? now : null;
    }, "the arrow on another enemy");
    expect(second.title).not.toBe("");
    const before = await stateOf(page, second.over);
    const spared = await stateOf(page, first.over);
    await press("Enter", PAD.a);
    await waitFor(async () => ((await stateOf(page, second.over)) !== before ? true : null), "the blow");
    expect(await stateOf(page, first.over)).toBe(spared);
    expect(errors).toEqual([]);
  });
