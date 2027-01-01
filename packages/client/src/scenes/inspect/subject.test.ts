/**
 * Issue #1340: a card opened from the game log is a printed card, not the instance on the table, so the game's own
 * protections must reach it too: in a scenario played blind, a main scheme stage not yet reached stays masked.
 */

import { describe, expect, test, vi } from "vitest";
import type { CardId } from "@mc/content";
import { currentCardsById } from "../../content/pool.js";
import { setArtLanguage } from "../../art/art-source.js";
import { loadCardText } from "../../view/card-text.js";
import { hiddenStageName, hiddenStageText } from "../../view/civil-war-blind.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { NO_ROOM, type RoomState } from "../../live/room-state.js";
import { startEnchantressGame } from "../../store/dev-enchantress-game.js";
import { startDevSenseHeroGame } from "../../store/dev-sense-game.js";
import { SessionStore } from "../../store/session-store.js";
import { setSeatContextSource } from "../../view/seat-context.js";

const session = { store: { state: { config: null as unknown, game: null as unknown } as Record<string, unknown> } };
vi.mock("../../session.js", () => ({ appSession: () => session }));

const { modelOf, printedCardOf, readableCardOf, showsPrintedSide, sideStepShowing, sideToggleOf } =
  await import("./subject.js");

describe("Inspect's printed-card subject", () => {
  const scheme = [...currentCardsById().values()].find(
    (card) => card.type === "main_scheme" && card.stages.some((stage) => stage.stageNumber >= 2),
  )!;
  const stageTwo = scheme.type === "main_scheme" ? scheme.stages.findIndex((stage) => stage.stageNumber >= 2) : -1;
  const subject = {
    instanceId: null,
    card: {
      cardId: scheme.id as CardId,
      face: { kind: "mainSchemeStage", stageIndex: stageTwo, side: "B" } as const,
      fromGame: true as const,
    },
    reference: undefined,
    sideStep: 0,
  };

  test("masks a stage not yet reached in a game played blind", () => {
    session.store.state = { config: { blind: true, modularSetIds: [] }, game: null };
    const masked = modelOf(subject, null)!;
    expect(masked.name).toBe(hiddenStageName());
    expect(masked.art).toBeNull();
    expect(masked.rulesText).toBe(hiddenStageText());
    // And on its other side too.
    expect(modelOf({ ...subject, sideStep: 1 }, null)?.name).toBe(hiddenStageName());
  });

  test("reads no card names from a stage not yet reached (#1679)", () => {
    session.store.state = { config: { blind: true, modularSetIds: [] }, game: null };
    expect(readableCardOf(subject, modelOf(subject, null)!)).toBeNull();
    session.store.state = { config: null, game: null };
    expect(readableCardOf(subject, modelOf(subject, null)!)).not.toBeNull();
  });

  test("a blind game's config left in the store masks nothing opened without a game behind it", () => {
    session.store.state = { config: { blind: true, modularSetIds: [] }, game: null };
    const { fromGame: _, ...picked } = subject.card;
    expect(modelOf({ ...subject, card: picked }, null)?.name).not.toBe(hiddenStageName());
  });

  test("shows it in a game not played blind", () => {
    session.store.state = { config: null, game: null };
    expect(modelOf(subject, null)?.name).not.toBe(hiddenStageName());
  });
});

describe("Inspect's side toggle in a game (issue #1493)", () => {
  test("steps a separated identity's side card in play to the identity face behind it (SP//dr)", async () => {
    // The support and upgrade sides are pool cards of the game's own (`separatedSideCard`), never in the card data.
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "spdr-protection" }],
      seed: 1,
    });
    const game = store.state.game!;
    session.store.state = { ...store.state };
    // Peni Parker starts as the alter-ego, so the hero card's other side (the support) is the one in play.
    const support = Object.values(game.instances).find((instance) => instance.cardId === "31001a:heroCardOtherSide")!;
    expect(support).toBeDefined();
    const subject = { instanceId: support.instanceId, card: undefined, reference: undefined, sideStep: 0 };
    // Found only through the game's pool: the card data has no such card. Both faces share a name, so "other side".
    expect(sideToggleOf(subject)).toMatchObject({ face: { kind: "front" }, label: "Show other side" });
    expect(sideToggleOf({ ...subject, sideStep: 1 })).toMatchObject({ cardId: "31001a", face: { kind: "hero" } });
    // The same name on both faces, so the type line tells them apart: the live support, then the printed hero face.
    expect(modelOf(subject, null)?.typeLine).toMatch(/^SUPPORT/);
    expect(modelOf({ ...subject, sideStep: 1 }, null)?.typeLine).toMatch(/^HERO/);
  });

  test("offers no other side for a card whose reverse no player may look at yet", async () => {
    // Enchantress attaches a Hypnotic Gaze to each identity with its Trance side hidden (MC55 p. 7).
    const store = new SessionStore(new LocalEngineHost());
    await startEnchantressGame(store);
    const game = store.state.game!;
    const identity = game.instances[game.players[0]!.identity.instanceId]!;
    const gaze = identity.attachments.map((id) => game.instances[id]!).find((instance) => instance.reverseHidden)!;
    session.store.state = { ...store.state };
    const subject = { instanceId: gaze.instanceId, card: undefined, reference: undefined, sideStep: 0 };
    expect(sideToggleOf(subject)).toBeNull();
    expect(modelOf({ ...subject, sideStep: 1 }, null)?.name).toBe("Hypnotic Gaze");

    // Nor when the game opens it as a printed card (its name in the log, a search): the stand-in's front, or any Gaze's.
    const printed = (cardId: string, fromGame?: true) => ({
      ...subject,
      instanceId: null,
      card: { cardId: cardId as CardId, face: { kind: "front" } as const, ...(fromGame ? { fromGame } : {}) },
    });
    for (const cardId of ["55007a", "55009a"]) expect(sideToggleOf(printed(cardId, true))).toBeNull();
    // printedCardOf marks a card opened over the running table as the game's. That Inspect calls it for every card it
    // opens (Pause's log and rules links pass no flag) is checked end to end in e2e/enchantress.spec.ts.
    const fromPause = { ...printed("55007a"), card: printedCardOf(printed("55007a").card, true) };
    expect(sideToggleOf(fromPause)).toBeNull();
    // A picker's sheet is not the game's, even while the store still holds the last game: the card's other side is
    // printed card data there, as in any card list.
    expect(sideToggleOf(printed("55009a"))?.label).toBe("Show Trance of Pride");

    // A printed other side is not the card in play: the sheet drops the hand and tucked actions for it.
    const hero = { ...subject, instanceId: identity.instanceId };
    expect(showsPrintedSide(hero)).toBe(false);
    expect(showsPrintedSide({ ...hero, sideStep: 1 })).toBe(true);
    expect(showsPrintedSide({ ...hero, sideStep: 2 })).toBe(false);
    session.store.state = { config: null, game: null };
  });

  test("finds the side a chip names on the card shown (#1679)", () => {
    session.store.state = { config: null, game: null };
    const on = (cardId: string, kind: "front" | "flipSide" = "front") => ({
      instanceId: null,
      card: { cardId: cardId as CardId, face: { kind } },
      reference: undefined,
      sideStep: 0,
    });
    // Criminal Enterprise and its back, State of Madness, both ways round.
    expect(sideStepShowing(on("02006a"), "02006a", "flipSide")).toBe(1);
    expect(sideStepShowing(on("02006a", "flipSide"), "02006a", undefined)).toBe(1);
    // A side printed as a card of its own.
    expect(sideStepShowing(on("40191a"), "40191b", undefined)).toBe(1);
    expect(sideStepShowing(on("40191a"), "40197", undefined)).toBeNull();
    // Already on the named side (turned there, or opened on the other side): the card stays as it is.
    expect(sideStepShowing({ ...on("02006a"), sideStep: 1 }, "02006a", "flipSide")).toBe(1);
    expect(sideStepShowing({ ...on("40191a"), sideStep: 2 }, "40191a", undefined)).toBe(2);
  });

  test("words the button in the card language", async () => {
    const scheme = [...currentCardsById().values()].find((card) => card.type === "main_scheme")!;
    const sheet = {
      instanceId: null,
      card: { cardId: scheme.id as CardId, face: { kind: "mainSchemeStage", stageIndex: 0, side: "B" } as const },
      reference: undefined,
      sideStep: 0,
    };
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    try {
      expect(sideToggleOf(sheet)?.label).toBe("Ver cara A");
      // A hero form keeps the qualifier that tells it from the identity's other hero form.
      const antMan = { ...sheet, card: { cardId: "12001a" as CardId, face: { kind: "alterEgo" } as const } };
      expect(sideToggleOf(antMan)?.label).toBe("Ver Giant Ant-Man");
      expect(sideToggleOf({ ...antMan, sideStep: 1 })?.label).toBe("Ver Tiny Ant-Man");
      // Any other face is named as the sheet names it in the card language (Norman Osborn's other side).
      await loadCardText("es");
      const norman = {
        ...sheet,
        card: { cardId: "02001a" as CardId, face: { kind: "villainStage", sideIndex: 0, stageIndex: 0 } as const },
      };
      expect(sideToggleOf(norman)?.label).toBe("Ver Duende Verde");
    } finally {
      setArtLanguage("en");
      vi.unstubAllGlobals();
    }
    expect(sideToggleOf(sheet)?.label).toBe("Show A side");
  });
});

/** MC60 p. 26: "you can look through it at any time", "you" being its owner; who must act decides neither (#1834). */
describe("Inspect in a deck its owner may look through", () => {
  test("is read on the owner's device on anyone's turn, and on no other device on the owner's", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startDevSenseHeroGame(store);
    const owner = store.state.game!.players[0]!;
    const second = owner.separateDecks["Sense"]!.deck[1]!;
    const hidden = (perspectiveId: string) => {
      session.store.state = { ...store.state, perspectiveId };
      return modelOf({ instanceId: second, card: undefined, reference: undefined, sideStep: 0 }, null)!.hidden;
    };
    // One device with every seat, while a teammate must act.
    expect(hidden("p9")).toBe(false);
    // A room's guest that holds another seat, while the owner must act; then the owner's own device.
    const guest = (mine: string) => () =>
      ({
        ...NO_ROOM,
        role: "guest",
        seats: [owner.playerId, "p9"].map((player) => ({ id: player, player, mine: player === mine })),
      }) as unknown as RoomState;
    try {
      setSeatContextSource(guest("p9"));
      expect(hidden(owner.playerId)).toBe(true);
      setSeatContextSource(guest(owner.playerId));
      expect(hidden("p9")).toBe(false);
    } finally {
      setSeatContextSource(null);
    }
  }, 120_000);
});
