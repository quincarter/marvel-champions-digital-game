/**
 * Issue #1156: playing Call for Backup (40018, a Leadership player side scheme) did not set off Spider-Woman's
 * Superhuman Agility (04031a): "Interrupt: When you play an aspect card, Spider-Woman gets +1 THW, +1 ATK, and +1 DEF
 * until the end of the round. (Limit once per round for each aspect.)"
 *
 * RRG 1.8 "Aspect Card" (p. 8): aspect cards are "any cards that belong to the Aggression, Justice, Leadership, and/or
 * Protection aspects", whatever their type; "Basic Card" (p. 10): "Basic cards are not aspect cards." An older FFG
 * ruling on Jessica Drew's Apartment (docs/rulings/rrg-1-0-to-1-4/22-spider-woman.md) counts the "Power of X" resources
 * too. `ANY_ASPECT_CARD` (`dsl/effects.ts`) had listed only allies, events, upgrades and supports.
 */
import { createGame, characterProfile, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { PLAYABLE_DEPS, playableScenario } from "./playable/index.js";
import {
  answer,
  firstLegal,
  identityOf,
  inst,
  moveToHand,
  P1,
  payWith,
  picking,
  play,
  playerOf,
  putOnTopOfDeck,
  runWith,
  settle,
  settleUntil,
  use,
} from "./testing/harness.js";
import { withForm } from "./testing/staging.js";

const DEPS = PLAYABLE_DEPS;
const CALL_FOR_BACKUP = "40018";
const POWER_OF_LEADERSHIP = "01072";
const APARTMENT = "04034";
const MED_TEAM = "01080"; // Med Team, Protection support
const AGILITY = "04031a.superhuman-agility";

// The reporter's Spider-Woman deck (Leadership + Protection), from the issue's replay.
const SPIDER_WOMAN_SEAT = {
  identityCardId: "04031a",
  aspects: ["leadership", "protection"],
  deck: [
    ...["12018", "23016", "23016", "27023", "30029", "30029", "31016", "31016", "40018", "43039", "45015", "45017"],
    ...["45017", "52014", "52018", "52018", "52018", "52032", "01069", "01069", "01072", "01072", "01074", "01079"],
    ...["01079", "01080", "01080", "01080", "01088", "01089", "01090", "04032", "04033", "04033", "04034", "04035"],
    ...["04035", "04036", "04036", "04037", "04037", "04038", "04038", "04039", "04039", "04039", "05017", "05017"],
    "05017",
  ],
};

function spiderWomanGame(): GameState {
  const config = playableScenario("rhino", { seed: 7, players: [SPIDER_WOMAN_SEAT] as never });
  const created = createGame({ ...config, requireLegalDecks: false }, DEPS);
  if (!created.ok) throw new Error(created.error.message);
  return settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
}

describe("an aspect card is any player card type with an aspect (#1156)", () => {
  it("playing Call for Backup, a Leadership player side scheme, sets off Superhuman Agility", () => {
    const hero = withForm(spiderWomanGame(), { heroForm: 0 });
    const identity = identityOf(hero);
    const baseline = characterProfile(hero, identity, DEPS)!;
    const given = moveToHand(hero, P1, CALL_FOR_BACKUP);
    const [scheme] = given.ids as [InstanceId];

    const played = runWith(DEPS, given.state, play(P1, scheme, payWith(given.state, P1, 1, [scheme])));
    const offered = settleUntil(played, "chooseTriggers", firstLegal, DEPS);
    const option = `${identity}:${AGILITY}`;
    expect(offered.pendingChoice?.options.map((o) => o.optionId)).toContain(option);

    const boosted = settle(answer(offered, [option], DEPS), firstLegal, undefined, DEPS);
    const profile = characterProfile(boosted, identity, DEPS)!;
    expect(profile.thw).toBe(baseline.thw + 1);
    expect(profile.atk).toBe(baseline.atk + 1);
    expect(profile.def).toBe(baseline.def + 1);
  });

  it("the scheme uses Leadership's once-per-round count: a Protection card later that round is offered Agility again", () => {
    const hero = withForm(spiderWomanGame(), { heroForm: 0 });
    const identity = identityOf(hero);
    const option = `${identity}:${AGILITY}`;
    const given = moveToHand(hero, P1, CALL_FOR_BACKUP, MED_TEAM);
    const [scheme, medTeam] = given.ids as [InstanceId, InstanceId];
    const payment = payWith(given.state, P1, 1, [scheme, medTeam]);

    const offered = settleUntil(
      runWith(DEPS, given.state, play(P1, scheme, payment)),
      "chooseTriggers",
      firstLegal,
      DEPS,
    );
    const afterScheme = settle(answer(offered, [option], DEPS), firstLegal, undefined, DEPS);
    const baseline = characterProfile(afterScheme, identity, DEPS)!;

    const second = settleUntil(
      runWith(DEPS, afterScheme, play(P1, medTeam, payWith(afterScheme, P1, 3, [medTeam]))),
      "chooseTriggers",
      firstLegal,
      DEPS,
    );
    expect(second.pendingChoice?.options.map((o) => o.optionId)).toContain(option);
    const boosted = settle(answer(second, [option], DEPS), firstLegal, undefined, DEPS);
    expect(characterProfile(boosted, identity, DEPS)!.thw).toBe(baseline.thw + 1);
  });

  it("Jessica Drew's Apartment can find The Power of Leadership, an aspect resource", () => {
    const start = spiderWomanGame(); // alter-ego form
    const withTop = putOnTopOfDeck(start, P1, POWER_OF_LEADERSHIP);
    const [power] = withTop.ids as [InstanceId];
    const given = moveToHand(withTop.state, P1, APARTMENT);
    const [apartment] = given.ids as [InstanceId];
    const placed = settle(
      runWith(DEPS, given.state, play(P1, apartment, payWith(given.state, P1, 1, [apartment, power]))),
      firstLegal,
      undefined,
      DEPS,
    );
    const searched = settle(
      runWith(DEPS, placed, use(P1, apartment, "04034.jessica-drews-apartment-action")),
      picking(power),
      undefined,
      DEPS,
    );
    expect(inst(searched, apartment).exhausted).toBe(true);
    expect(playerOf(searched, P1).hand).toContain(power);
  });
});
