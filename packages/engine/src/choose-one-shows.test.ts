/**
 * A `chooseOne` option's `shows` (#1563): the card it names is shown beside the option as its `ChoiceRef`, which counts
 * as offered. So only a card the table may already read is shown: a closed deck's card is never named, and so never
 * opened, while a card in hand is. Mutant Genesis's set-aside CAPTIVE allies are pinned in `mut_gen.qa.test.ts`.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent } from "./testing/fixtures.js";
import { startSession } from "./engine.js";
import type { GameState } from "./state.js";
import { driveSession } from "./testing/drive.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1 } from "./testing/wave3.js";
import { faceVisible, mayShowBesideOption } from "./visibility.js";

const zone = (where: "deck" | "hand") =>
  ({ kind: "zone", zone: where, player: { kind: "controller" }, top: { kind: "const", value: 1 } }) as const;
const look: EffectSpec = { kind: "selectCards", slot: "seen", cards: zone("deck") };
const CHOOSE = stubAbility("shows.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "chooseOne",
      chooser: { kind: "controller" },
      options: [
        { label: "Deck", shows: zone("deck"), effects: [look] },
        { label: "Hand", shows: zone("hand"), effects: [look] },
      ],
    } as EffectSpec,
  ],
});
const CARD = stubEvent({ id: "shows", cost: 0, abilities: [CHOOSE.ref] });
const FILLER = stubEvent({ id: "filler", cost: 0, abilities: [] });
const deps: EngineDeps = depsOf(CHOOSE);
const copies = (count: number) => Array.from({ length: count }, () => FILLER.id);

describe("#1563 a chooseOne option shows only a card the table may read", () => {
  it("names no deck card, so its face stays closed, and names a card in hand", () => {
    const state = gameAtFirstTurn({
      cards: [CARD, FILLER],
      deps,
      deck: [CARD.id, ...copies(10)],
    });
    const played = mustPlayer(state, P1).hand.find((id) => state.instances[id]!.cardId === CARD.id)!;
    let after: GameState | undefined;
    driveSession(
      startSession(state),
      deps,
      [{ type: "playCard", playerId: P1, cardInstanceId: played, payment: [], attachToInstanceId: null }],
      (now) => {
        if (now.pendingChoice?.prompt.kind === "chooseOption") after ??= now;
        return defaultPick(now);
      },
    );
    if (!after) throw new Error("the choice never opened");
    const options = after.pendingChoice!.options;
    expect(options.map((o) => o.label)).toEqual(["Deck", "Hand"]);
    expect(options[0]!.ref).toEqual({ kind: "none" });
    const deckTop = mustPlayer(after, P1).deck[0]!;
    expect(faceVisible(after, deckTop)).toBe(false);
    const handFirst = mustPlayer(after, P1).hand[0];
    expect(handFirst).toBeDefined();
    expect(options[1]!.ref).toEqual({ kind: "card", instanceId: handFirst });
  });

  it("never shows a facedown set-aside card, but shows a campaign's set-aside player card", () => {
    const state = gameAtFirstTurn({ cards: [CARD, FILLER], deps, deck: copies(10) });
    const [nemesis, captive, modular] = mustPlayer(state, P1).deck;
    // Test surgery: a facedown nemesis set card, a campaign's ownerless player card and a facedown encounter card,
    // each where setup puts it.
    const surgery: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === P1
          ? { ...p, deck: p.deck.filter((id) => ![nemesis, captive, modular].includes(id)), setAside: [nemesis!] }
          : p,
      ),
      encounterSetAside: [...state.encounterSetAside, captive!, modular!],
      instances: {
        ...state.instances,
        [captive!]: { ...state.instances[captive!]!, ownerId: null, controllerId: null },
        [modular!]: { ...state.instances[modular!]!, home: { kind: "activeEncounterDeck" } },
      },
    };
    expect(mayShowBesideOption(surgery, nemesis!)).toBe(false);
    expect(mayShowBesideOption(surgery, modular!)).toBe(false);
    expect(mayShowBesideOption(surgery, captive!)).toBe(true);
  });
});
