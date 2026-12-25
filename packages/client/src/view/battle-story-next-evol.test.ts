import { abilityId, cardId } from "@mc/content";
import type { GameState, LogValue } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { seedComposedAfter, seedNextEvolRun } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  beatVillain,
  cards,
  clear,
  everyIssue,
  find,
  first,
  hurt,
  number,
  patch,
  play,
  type Played,
  reveal,
  withLog,
  fill,
} from "./battle-story-testing.js";

const NODES = ["morlock-siege", "on-the-run", "juggernaut", "mister-sinister", "stryfe"] as const;
const {
  lines,
  opening: opens,
  setup,
  stageLines,
} = battlesOf("next_evol", async (service, wins: number) =>
  seedComposedAfter(service, await seedNextEvolRun(service, "fresh"), wins),
);
type LogEntries = Readonly<Record<string, LogValue>>;
const openingWith = (game: GameState, node: string, shared: LogEntries) => opens(withLog(game, shared), node);
/** The main scheme filled by hand, so its next stage is revealed. */
const advance = (game: GameState) => fill(game, game.mainScheme.instanceId);

let setups: Record<(typeof NODES)[number], Played>;
let battles: Record<(typeof NODES)[number], GameState>;
beforeAll(async () => {
  ({ setups, battles } = await everyIssue(NODES, setup));
}, 120_000);

/** The campaign side scheme this battle was composed with, whichever it is. */
const picked = (game: GameState) => {
  const schemes = ["40190a", "40191a", "40192a", "40193a", "40194a", "40195a"];
  return schemes.find((id) => Object.values(game.instances).some((instance) => instance.cardId === id))!;
};

describe("NeXt Evolution's battle lines", () => {
  test("Morlock Siege: the scheme cleared, the doors broken, and a Marauder routed", () => {
    const game = battles["morlock-siege"];
    expect(openingWith(game, "morlock-siege", {})).toEqual(["siege-opening", "siege-opening-scheme"]);
    expect(lines("morlock-siege", clear(game, picked(game)))).toEqual(["siege-scheme"]);
    const inside = advance(game);
    expect(lines("morlock-siege", inside)).toEqual(["siege-inside"]);
    const morlock = first(inside.state).playArea.find((id) => inside.state.instances[id]?.cardId === "40079")!;
    const lost = play(inside.state, {
      type: "adjust",
      playerId: first(inside.state).playerId,
      adjustment: { kind: "damage", instanceId: morlock, amount: 9 },
    });
    expect(lines("morlock-siege", lost)).toEqual(["siege-morlock-lost"]);
    const routed = beatVillain(game);
    expect(routed.state.activeVillainId).not.toBe(game.activeVillainId);
    expect(lines("morlock-siege", routed)).toContain("siege-routed");
  });

  test("On the Run: the Morlocks repay a debt, and the villain beaten once is not beaten", () => {
    const game = battles["on-the-run"];
    const opening = (saved: number, earned: LogEntries[string]) =>
      openingWith(game, "on-the-run", { morlocksSaved: number(saved), environmentsEarned: earned })[1];
    expect(opening(2, cards("40190b"))).toBe("run-morlocks");
    expect(opening(0, cards("40190b"))).toBe("run-environments");
    expect(opening(0, cards())).toBe("run-alone");
    // A Marauder minion may have guard: gone first.
    const engaged = Object.values(game.instances).filter((minion) => minion.engagedWith === game.firstPlayerId);
    const alone = engaged.reduce((state, { instanceId }) => {
      const adjustment = { kind: "discardFromPlay", instanceId } as const;
      return play(state, { type: "adjust", playerId: first(game).playerId, adjustment }).state;
    }, game);
    const back = beatVillain(alone);
    expect(back.state.outcome).toBeFalsy();
    expect(lines("on-the-run", back)).toEqual(["run-desperate"]);
  });

  test("Juggernaut: his helmet comes off by the real Hero Action, once", () => {
    const game = battles.juggernaut;
    const opening = (earned: LogEntries[string]) => openingWith(game, "juggernaut", { environmentsEarned: earned })[1];
    expect(opening(cards("40190b"))).toBe("jugg-environments");
    expect(opening(cards())).toBe("jugg-no-environments");
    const helmet = find(game, "40122a").instanceId;
    const seat = first(game);
    // Three cards in hand that each pay with one physical resource (Web-Shooter).
    const hand = seat.hand.slice(0, 3);
    const ready = hand.reduce((state, id) => patch(state, id, { cardId: cardId("01008") }), game);
    const off = play(ready, {
      type: "useAbility",
      playerId: seat.playerId,
      cardInstanceId: helmet,
      abilityId: abilityId("40122a.juggernauts-helmet-action"),
      payment: hand.map((fromHand) => ({ fromHand })),
    });
    expect(off.state.instances[helmet]?.flipped).toBe(true);
    expect(lines("juggernaut", off)).toEqual(["jugg-helmet"]);
    const filled = advance(game);
    expect(filled.state.outcome).toBeFalsy();
    expect(lines("juggernaut", filled)).toContain("jugg-unstoppable");
    expect(lines("juggernaut", clear(game, picked(game)))).toEqual(["jugg-scheme"]);
  });

  test("Juggernaut: Head of Steam, Black Tom and Captive Hope, as the villain phase brings them", () => {
    const game = battles.juggernaut;
    expect(lines("juggernaut", reveal(game, "40123"))).toContain("jugg-steam");
    expect(lines("juggernaut", hurt(reveal(game, "40132").state, "40132", 9))).toContain("jugg-black-tom");
    expect(lines("juggernaut", clear(reveal(game, "40131").state, "40131"))).toContain("jugg-hope-free");
  });

  test("the side scheme picked for each later issue has its own line", () => {
    for (const [node, id] of [
      ["on-the-run", "run-scheme"],
      ["mister-sinister", "sinister-scheme"],
      ["stryfe", "stryfe-scheme"],
    ] as const)
      expect(lines(node, clear(battles[node], picked(battles[node])))).toContain(id);
  });

  test("Mister Sinister: Hope as she was left, his hiding place found, and each stage after", () => {
    const game = battles["mister-sinister"];
    const opening = (damage: number) => openingWith(game, "mister-sinister", { hopeDamage3: number(damage) })[1];
    expect(opening(1)).toBe("sinister-hope-hurt");
    expect(opening(0)).toBe("sinister-hope-well");
    expect(lines("mister-sinister", clear(game, "40146"))).toEqual(["sinister-found"]);
    const second = advance(game);
    const powers = {
      "Taking Off": ["sinister-flight"],
      "Bulking Up": ["sinister-strength"],
      "Focusing In": ["sinister-telepathy"],
    };
    // Which two come, and in what order, is random; setup reveals the first.
    expect(stageLines(game, "mister-sinister")).toEqual({ ...powers, "Sinister Ends": ["sinister-ends"] });
    const [dealt, ...others] = lines("mister-sinister", setups["mister-sinister"]);
    expect(others).toEqual([]);
    const [power, ...more] = lines("mister-sinister", second);
    expect(more).toEqual([]);
    expect(Object.values(powers).flat()).toEqual(expect.arrayContaining([dealt, power]));
    expect(power).not.toBe(dealt);
    expect(lines("mister-sinister", advance(second.state))).toEqual(["sinister-ends"]);
  });

  test("Stryfe: Hope becomes a living bomb, then takes hold of it", () => {
    const game = battles.stryfe;
    const opening = (damage: number) => openingWith(game, "stryfe", { hopeDamage4: number(damage) })[1];
    expect(opening(2)).toBe("stryfe-hope-hurt");
    expect(opening(0)).toBe("stryfe-hope-well");
    const bomb = beatVillain(game);
    expect(lines("stryfe", bomb)).toEqual(["stryfe-bomb"]);
    expect(lines("stryfe", clear(bomb.state, "40168b"))).toEqual(["stryfe-calm"]);
  });
});
