import { describe, expect, test } from "vitest";
import type { GameEvent, GameState, PlayerId } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { POOL_DEPS } from "../content/pool.js";
import { playWorkLifeWithAlly } from "../store/dev-work-life-game.js";
import { SessionStore } from "../store/session-store.js";
import { optionNoticesOf } from "./option-notice.js";

/** One person at every seat. */
const seatsOf = (game: GameState): readonly PlayerId[] => game.players.map((p) => p.playerId);

describe("optionNoticesOf (#412)", () => {
  test("Work-Life Balance with an ally while Jessica is stalwart: the remove option taken, confuse disabled with why", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const events = (await playWorkLifeWithAlly(store))!;
    const game = store.state.game!;
    const me = game.players[0]!.playerId;
    expect(optionNoticesOf(events, game, [me], POOL_DEPS)).toEqual([
      {
        title: "Work-Life Balance: only one option",
        rows: [
          { kind: "taken", label: "Remove an ally you control from the game" },
          {
            kind: "unavailable",
            label: "Confuse your identity",
            why: "Jessica Jones is stalwart and cannot be confused",
          },
        ],
      },
    ]);
    // Another seat's choice is not this viewer's notice; one person playing every seat sees it.
    expect(optionNoticesOf(events, game, ["p9" as never], POOL_DEPS)).toEqual([]);
    expect(optionNoticesOf(events, game, seatsOf(game), POOL_DEPS)).toHaveLength(1);
  }, 120_000);

  test("no option left (#1655): every option disabled with why, for the player who was choosing", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "colossus-protection" }],
      seed: 3,
    });
    const started = store.state.game!;
    const me = started.players[0]!.playerId;
    const professorX = Object.values(started.instances).find((i) => i.cardId === "32019")!.instanceId;
    const game = {
      ...started,
      players: started.players.map((p) => ({
        ...p,
        deck: p.deck.filter((id) => id !== professorX),
        hand: p.hand.filter((id) => id !== professorX),
        playArea: [...p.playArea, professorX],
      })),
    };
    // As the engine records Professor X (32019) with the villain confused and no minion (qa-2026-12-23-play-notes).
    const none = {
      type: "noOptionAvailable",
      unavailable: {
        chooserId: me,
        sourceInstanceId: professorX,
        abilityId: null,
        options: [
          {
            index: 0,
            label: "Confuse the villain",
            reason: "noTarget",
            missing: { blocked: { instanceId: game.villains[0]!.instanceId, status: "confused", cause: "statusHeld" } },
          },
          { index: 1, label: "Stun a minion", reason: "noTarget", missing: { target: { categories: ["minion"] } } },
        ],
      },
    } as const satisfies GameEvent;
    expect(optionNoticesOf([none], game, [me], POOL_DEPS)).toEqual([
      {
        title: "Professor X: no option left",
        lead: "None of these options could be chosen, so the choice was skipped.",
        rows: [
          { kind: "unavailable", label: "Confuse the villain", why: "Rhino is already confused" },
          { kind: "unavailable", label: "Stun a minion", why: "there is no minion in play" },
        ],
      },
    ]);
    expect(optionNoticesOf([none], game, ["p9" as never], POOL_DEPS)).toEqual([]);
    // The same choice lost again in one "for each" (Talon Line) is told once.
    expect(optionNoticesOf([none, none], game, [me], POOL_DEPS)).toHaveLength(1);
  }, 120_000);

  test("the option taken comes first, wherever the card prints it, then the others in card order", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const events = (await playWorkLifeWithAlly(store))!;
    const game = store.state.game!;
    const me = game.players[0]!.playerId;
    const option = (index: number, label: string) =>
      ({ index, label, reason: "noTarget", missing: { target: { categories: ["minion"] } } }) as const;
    const played = events.find((e) => e.type === "optionChosen");
    if (played?.type !== "optionChosen" || !played.unavailable) throw new Error("no option taken");
    const second: GameEvent = {
      ...played,
      index: 1,
      label: "Draw 1 card",
      unavailable: { ...played.unavailable, options: [option(0, "Stun a minion"), option(2, "Confuse a minion")] },
    };
    expect(optionNoticesOf([second], game, [me], POOL_DEPS)[0]!.rows.map((row) => row.label)).toEqual([
      "Draw 1 card",
      "Stun a minion",
      "Confuse a minion",
    ]);
  }, 120_000);

  test("a choice that asked, or took its only printed option, makes no notice", () => {
    const asked = { type: "optionChosen", label: "Draw 3 cards", index: 1 } as const;
    expect(optionNoticesOf([asked], {} as never, [], POOL_DEPS)).toEqual([]);
  });
});
