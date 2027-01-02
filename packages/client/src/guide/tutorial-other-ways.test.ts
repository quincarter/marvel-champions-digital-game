/**
 * The whole tutorial through the real engine, for players who don't follow along: every step skipped, every turn ended
 * early, every other answer to his attacks. The player here does exactly what the guide says everywhere else, so a step
 * that asks for a card, a character or an option that isn't there fails, and so does a guide that never finishes.
 */
import { describe, expect, test } from "vitest";
import {
  cardsInPlay,
  isMinion,
  type Command,
  type GameState,
  type InstanceId,
  type Payment,
  type PendingChoice,
} from "@mc/engine";
import type { CardId } from "@mc/content";
import { EngineSessionCore } from "../engine/session-core.js";
import { instanceOfCode } from "../view/guide-anchor.js";
import { guideChoiceOptionId } from "../view/guide-choice-pick.js";
import { payingOverrideFor, resolvePayers } from "../view/guide-paying-override.js";
import type { LessonObservation, LessonStep } from "../view/lesson-model.js";
import { GuideController } from "./guide-controller.js";
import { TUTORIAL_CONFIG, TUTORIAL_PLAYER_ID as ME } from "./tutorial-config.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";

interface Ways {
  /** Steps the player presses Skip on. */
  readonly skips?: (step: string) => boolean;
  /** A step the player answers, the first time, by ending the turn. */
  readonly endsAt?: string;
  /** For a player who ignores it all: Rhino may win, but the guide must still be with them when he does. */
  readonly mayLose?: boolean;
  /** The player's own answer to a question, or null for the guide's. */
  readonly answers?: (choice: PendingChoice, game: GameState) => readonly string[] | null;
}

const BOARD_LESSONS = TUTORIAL_LESSONS.filter((lesson) => lesson.id !== "how-to-win");
const STEPS = [...new Set(BOARD_LESSONS.flatMap((lesson) => lesson.steps.map((step) => step.id)))];

const DETOURS = BOARD_LESSONS.flatMap(({ steps }) => steps.filter((step) => step.detour).map((step) => step.id));

async function playThrough(ways: Ways): Promise<{ readonly seen: readonly string[]; readonly round: number }> {
  const core = new EngineSessionCore();
  const started = await core.start(TUTORIAL_CONFIG);
  const { cardPool } = started;
  let { snapshot } = started;
  const game = (): GameState => ({ ...snapshot.state, cardPool }) as unknown as GameState;
  const look = (): LessonObservation => ({
    game: game(),
    lastEvents: snapshot.events,
    perspectiveId: ME,
  });
  const seen: string[] = [];
  const told = (): string => `round ${game().round}, after ${seen.slice(-4).join(" > ")}`;
  const tried = (command: Command): boolean => {
    const result = core.dispatch(command);
    if (result.ok) snapshot = result.snapshot;
    return result.ok;
  };
  const play = (command: Command): void => {
    const result = core.dispatch(command);
    if (!result.ok) throw new Error(`${told()}: ${command.type} refused: ${result.error.message}`);
    snapshot = result.snapshot;
  };
  const endTurn: Command = { type: "endTurn", playerId: ME };

  const held = (code: CardId): InstanceId => {
    const id =
      instanceOfCode(game(), ME, code) ?? cardsInPlay(game()).find((at) => game().instances[at]?.cardId === code);
    if (!id) throw new Error(`${told()}: the guide asks for ${code}, which isn't there`);
    return id;
  };

  /** Pays the way the guide's words lead, press by press, until the game takes the payment. */
  const playCard = (step: LessonStep, card: InstanceId): void => {
    const payment: Payment[] = [];
    const spentOptionIds: string[] = [];
    for (let press = 0; press < 9; press++) {
      if (tried({ type: "playCard", playerId: ME, cardInstanceId: card, payment, attachToInstanceId: null })) return;
      const payers = resolvePayers(step, game(), ME);
      const next = payingOverrideFor(step, card, payers, { subject: card, spentOptionIds, covered: false }, false);
      const hand = game().players[0]!.hand.filter((id) => id !== card && !spentOptionIds.includes(`hand:${id}`));
      const named = payers.find(({ payer }) => payer.doThis === next?.doThis);
      if (named?.payer.kind === "identityAbility") {
        const { abilityId } = named.payer;
        const instanceId = game().players[0]!.identity.instanceId;
        payment.push({ ability: { instanceId, abilityId } } as Payment);
        spentOptionIds.push(`ability:${instanceId}:${abilityId}`);
        continue;
      }
      const spend = named ? hand.find((id) => id === named.instanceId) : hand[0];
      if (!spend) break;
      payment.push({ fromHand: spend });
      spentOptionIds.push(`hand:${spend}`);
    }
    throw new Error(`${told()}: ${step.id} can't be paid for as the guide says`);
  };

  const act = (step: LessonStep): void => {
    const { anchor, copy } = step;
    const me = game().players[0]!;
    // A question about the end of the turn, for a player who skipped ending it.
    if (!anchor) return play(endTurn);
    if (anchor.kind === "card" && step.id === "aunt-may-heals") {
      const may = held(anchor.code);
      const abilityId = "01006.aunt-may-action" as never;
      return play({ type: "useAbility", playerId: ME, cardInstanceId: may, abilityId, payment: [] });
    }
    if (anchor.kind === "card") return playCard(step, held(anchor.code));
    if (anchor.kind !== "action") throw new Error(`${told()}: ${step.id} waits for a question nobody asked`);
    const source = copy.pickSource;
    const attacker =
      !source || game().instances[me.identity.instanceId]?.cardId === source.code
        ? me.identity.instanceId
        : held(source.code);
    switch (anchor.id) {
      case "flip":
        return play({ type: "changeForm", playerId: ME });
      case "endTurn":
        return play(endTurn);
      case "thwart":
        return play({
          type: "basicThwart",
          playerId: ME,
          thwarterInstanceId: me.identity.instanceId,
          schemeInstanceId: game().mainScheme.instanceId,
        });
      case "attack": {
        const minion = copy.pickTarget ? cardsInPlay(game()).find((id) => isMinion(game(), id)) : undefined;
        const targetInstanceId = minion ?? game().villains[0]!.instanceId;
        return play({ type: "basicAttack", playerId: ME, attackerInstanceId: attacker, targetInstanceId });
      }
      default:
        throw new Error(`${told()}: ${step.id} asks for an unknown press`);
    }
  };

  const answer = (choice: PendingChoice, step: LessonStep | null): readonly string[] => {
    // The mulligan is answered before the guide begins (`start-tutorial.ts`).
    const own = choice.prompt.kind === "mulligan" ? null : ways.answers?.(choice, game());
    if (own) return own;
    const pick = step?.anchor?.kind === "choice" ? step.anchor.pick : undefined;
    const picked = pick ? guideChoiceOptionId(game(), pick) : null;
    if (picked) return [picked];
    if (choice.prompt.kind === "declareDefender") {
      if (pick?.kind === "defender" || pick?.kind === "noDefender")
        throw new Error(`${told()}: ${step!.id} recommends a defender who isn't offered`);
      return ["decline"];
    }
    return choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
  };

  let complete = false;
  let ended = false;
  const guide = new GuideController(
    { lessons: TUTORIAL_LESSONS, alreadyDone: ["how-to-win"], onComplete: () => void (complete = true) },
    look(),
  );
  for (let turns = 0; turns < 250 && !complete; turns++) {
    if (game().outcome) break;
    const { step } = guide;
    if (step && seen.at(-1) !== step.id) {
      seen.push(step.id);
      if (guide.view().panel?.backLabel) {
        guide.back();
        expect(guide.step?.id, "the Back button goes somewhere").not.toBe(step.id);
        guide.primary();
        expect(guide.step?.id).toBe(step.id);
      }
    }
    const choice = game().pendingChoice;
    if (step && ways.skips?.(step.id)) {
      guide.skip();
      continue;
    }
    if (step?.mode === "acknowledge" && (ended || step.id !== ways.endsAt)) {
      guide.primary();
      continue;
    }
    if (choice) {
      play({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [...answer(choice, step)],
      } as Command);
    } else if (step && !ended && step.id === ways.endsAt) {
      ended = true;
      play(endTurn);
    } else if (step) act(step);
    else play(endTurn);
    guide.onObservation(look());
  }
  const { outcome } = game();
  if (outcome && !ways.mayLose)
    throw new Error(`${told()}: the game ended (${JSON.stringify(outcome)}) under the guide`);
  if (!complete && !outcome) throw new Error(`${told()}: the tutorial never finished`);
  if (ways.endsAt && !ended) throw new Error(`the turn was never ended at ${ways.endsAt}`);
  return { seen, round: game().round };
}

const defends = (pick: string) => (choice: PendingChoice) => (choice.prompt.kind === "declareDefender" ? [pick] : null);
const hero = (choice: PendingChoice, game: GameState) =>
  choice.prompt.kind === "declareDefender" ? [game.players[0]!.identity.instanceId as string] : null;

const hurt: Ways = { answers: (c) => (c.prompt.kind === "chooseTriggers" ? [] : defends("decline")(c)) };

/** How a player comes to each detour. */
const WAY_TO: Readonly<Record<string, Ways>> = {
  // Two rounds as Peter is enough for his plan to finish.
  "flip-first": { skips: (step) => step === "flip", mayLose: true },
  "defend-yourself": { skips: (step) => step === "play-black-cat" },
  "encounter-choice-hurt": hurt,
  "stay-spider-man": { skips: (step) => step === "thwart" || step === "attack-bomber" },
};

/** The steps the turn can't be ended at: the game is asking something, or it is his turn. */
const QUESTIONS = [
  "keep-your-cards",
  "villain-phase-order",
  ...BOARD_LESSONS.flatMap(({ steps }) =>
    steps.filter((step) => step.anchor?.kind === "choice").map((step) => step.id),
  ),
];

describe("the tutorial, for a player who doesn't follow along", () => {
  test("following along takes three rounds and shows every step but the detours", async () => {
    const { seen, round } = await playThrough({});
    expect(round).toBe(3);
    expect(seen).toEqual(STEPS.filter((id) => !DETOURS.includes(id)));
  });

  test.each(STEPS)("skipping %s", async (id) => {
    const way = WAY_TO[id];
    const { seen } = await playThrough({ ...way, skips: (step) => step === id || way?.skips?.(step) === true });
    expect(seen).toContain(id);
    // Skipping the end of a turn doesn't skip the lesson on what comes after it.
    if (id === "end-turn") expect(seen).toContain("spider-sense");
    if (id === "end-turn-again") expect(seen).toContain("play-backflip");
  });

  test.each(STEPS.filter((id) => !QUESTIONS.includes(id)))("ending the turn at %s", async (id) => {
    await playThrough({ ...WAY_TO[id], endsAt: id });
  });

  // Two rounds as Peter is enough for his plan to finish. The guide keeps up, and asks again for the flip.
  test.each([
    ["never becoming Spider-Man", (step: string) => step === "flip" || step === "flip-first"],
    ["skipping everything", () => true],
  ])("%s", async (_, skips) => {
    const { seen } = await playThrough({ skips, mayLose: true });
    expect(seen).toContain("flip-first");
    expect(seen).toContain("end-turn-again");
    expect(seen, "no Web Kick was paid for").not.toContain("why-keep-cards");
  });

  test.each([
    ["nobody ever defends", { answers: defends("decline") }],
    ["Spider-Man always defends", { answers: hero }],
    ["every interrupt is declined", { answers: (c) => (c.prompt.kind === "chooseTriggers" ? [] : null) }],
    [
      "every interrupt is used",
      { answers: (c) => (c.prompt.kind === "chooseTriggers" ? [c.options[0]!.optionId] : null) },
    ],
    [
      "nobody defends and every interrupt is used, so Backflip goes in round 1",
      {
        answers: (c) => (c.prompt.kind === "chooseTriggers" ? [c.options[0]!.optionId] : defends("decline")(c)),
      },
    ],
    ["the encounter card adds threat", { answers: (c) => (c.prompt.kind === "chooseOption" ? ["1"] : null) }],
    [
      "the whole hand is discarded every turn",
      {
        answers: (c) =>
          c.prompt.kind !== "chooseTriggers" && c.minSelections === 0 && c.options.length > 1
            ? c.options.slice(0, c.maxSelections).map((option) => option.optionId)
            : null,
      },
    ],
  ] satisfies [string, Ways][])("%s", async (_, ways) => {
    await playThrough(ways);
  });

  test("badly hurt, Spider-Man weighs the encounter card's choice himself", async () => {
    const { seen } = await playThrough(hurt);
    expect(seen).toContain("encounter-choice-hurt");
    expect(seen).not.toContain("encounter-choice");
  });

  test("with the plan nearly done, the guide doesn't send him back to Peter", async () => {
    const { seen } = await playThrough(WAY_TO["stay-spider-man"]!);
    expect(seen).toContain("stay-spider-man");
    expect(seen).not.toContain("flip-back");
  });

  test("with Interrogation Room never played, Web Kick is still paid for from the hand", async () => {
    const { seen } = await playThrough({
      skips: (step) => step === "play-interrogation-room",
      answers: (c) => (c.prompt.kind === "chooseTriggers" ? [] : null),
    });
    expect(seen).toContain("play-web-kick");
  });
});
