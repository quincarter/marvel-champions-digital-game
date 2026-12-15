/**
 * Deck builder availability on the client (issue #1443 §1): the player's own lifts read from the pack settings, the
 * builder's offer and the deck check under them, the seat's recorded lifts at game start, and an online guest's lifts
 * cut to what a loaded pack could grant. The cards are synthetic ones in the shape of DesignHacker's Fantastic Four
 * player cards: a Team-Up event and a trait-gated ally.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  CORE_CARDS,
  CORE_STARTER_DECKS,
  deckFromStarterDeck,
  trait,
  type AnyCard,
  type PackSetting,
} from "@mc/content";
import { illegalDecksOf, validateDeck, type DeckLiftSettings } from "@mc/engine";
import { POOL_CARDS } from "../content/pool.js";
import { checkRoomDecks, playerOfRoomDeck, roomDeckOf } from "../live/room-deck.js";
import { browsablePool, identityOptions, legalityOf, newDeck } from "../view/deck-builder-model.js";
import { verdictOf } from "../view/deck-list-model.js";
import { warningLinesOf } from "../scenes/deck-builder/model-deck.js";
import { DECK_LIFT_KINDS } from "@mc/content";
import { ROOM_DECK_LIFT_KINDS } from "@mc/sync-worker/room-protocol";
import { deckOptionOf } from "../view/deck-list-model.js";
import { POOL_DEPS } from "../content/pool.js";
import { cardOfferOf, clampDeckLifts, currentDeckLifts, deckLiftsOf, maxDeckLifts } from "./deck-availability.js";
import { playersAsDealt, withLoadedPacks, withSeatDeckLifts } from "./game-packs.js";
import { setLoadedPacks } from "./pack-registry.js";
import { withoutOffCards, type PackRuntime } from "./pack-runtime.js";

const TEAM_UP = "x.fan-ff.team-up";
const BRAINSTORM = "x.fan-ff.brainstorm";
const basic = POOL_CARDS.find((card) => card.type === "event" && (card as { aspect?: string }).aspect === "basic")!;
const ally = { ...POOL_CARDS.find((card) => card.type === "ally")!, aspect: "basic" } as unknown as AnyCard;
const teamUpEvent = {
  ...basic,
  id: TEAM_UP,
  name: "Light It Up",
  setCode: "x.fan-ff",
  keywords: [{ name: "teamUp", names: ["Human Torch", "The Thing"] }],
} as unknown as AnyCard;
const brainstorm = {
  ...ally,
  id: BRAINSTORM,
  name: "Brainstorm",
  setCode: "x.fan-ff",
  playRestrictions: { requiresIdentityTrait: trait("FANTASTIC FOUR") },
} as unknown as AnyCard;

const toggle = (id: string, extra: object): PackSetting =>
  ({ id, kind: "toggle", default: false, label: "L", ...extra }) as PackSetting;
const LIFTING: PackSetting = toggle("open-up", {
  effect: { kind: "deckBuilderAvailability", lift: ["teamUp", "identityTrait"] },
});
const ffPack = {
  id: "fan-ff",
  settings: [LIFTING],
  cards: [teamUpEvent, brainstorm],
  decks: [],
  abilities: [],
} as unknown as PackRuntime;

const spiderMan = identityOptions(CORE_CARDS).find((c) => c.name === "Spider-Man")!;
const pool: readonly AnyCard[] = [...POOL_CARDS, teamUpEvent, brainstorm];
const ON: DeckLiftSettings = { on: { [TEAM_UP]: ["teamUp"], [BRAINSTORM]: ["identityTrait"] } };

const on = (value: boolean) => () => ({ "open-up": value });
const offers = (lifts?: DeckLiftSettings) =>
  browsablePool(pool, spiderMan, [], {}, undefined, undefined, undefined, undefined, cardOfferOf(lifts)).some(
    (card) => card.id === TEAM_UP,
  );

beforeEach(() => setLoadedPacks([]));

describe("the player's own lifts", () => {
  it("come from the toggles that are on, and off ones are the warning side; a missing value is the default", () => {
    expect(deckLiftsOf([ffPack], on(true))?.on?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(deckLiftsOf([ffPack], on(false))?.off?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(deckLiftsOf([ffPack], () => undefined)?.off?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(deckLiftsOf([{ id: "plain", cards: [] } as unknown as PackRuntime], on(true))).toBeUndefined();
  });
});

describe("the deck builder's offer", () => {
  it("lists a Team-Up card for other characters only with the setting on", () => {
    expect(offers(undefined)).toBe(false);
    expect(offers(deckLiftsOf([ffPack], on(false)))).toBe(false);
    expect(offers(deckLiftsOf([ffPack], on(true)))).toBe(true);
  });

  it("a campaign id offers a card the pack limits to that campaign, and only there", () => {
    const moloid = { ...ally, id: "x.fan-ff.moloid", limitedTo: { campaign: "ff" } } as AnyCard;
    const listed = (campaignId?: string) =>
      browsablePool(
        [...pool, moloid],
        spiderMan,
        [],
        {},
        undefined,
        undefined,
        undefined,
        undefined,
        cardOfferOf(undefined, campaignId),
      ).some((card) => card.id === moloid.id);
    expect(listed()).toBe(false);
    expect(listed("ff")).toBe(true);
  });
});

describe("the deck check lines", () => {
  const deck = () => {
    const base = newDeck(spiderMan, pool, "d", "v", "2026-01-01");
    return {
      ...base,
      cards: [...base.cards, { cardId: TEAM_UP as never, quantity: 1 }, { cardId: BRAINSTORM as never, quantity: 1 }],
    };
  };

  it("with the setting off, the deck stays legal and says so as a warning line", () => {
    const verdict = legalityOf(deck(), pool, deckLiftsOf([ffPack], on(false)));
    const warnings = verdict.warnings ?? [];
    expect(warnings.map((w) => w.code)).toContain("pack_setting_off");
    const lines = warningLinesOf({ pool: () => pool }, warnings);
    expect(lines[0]).toContain("Light It Up");
    expect(
      verdictOf(deck(), pool, "v", {} as never, deckLiftsOf([ffPack], on(false))).warnings?.length,
    ).toBeGreaterThan(0);
  });

  it("with the setting on there is nothing to warn about for the Team-Up name", () => {
    const verdict = validateDeck(deck(), pool, { lifts: deckLiftsOf([ffPack], on(true))! });
    expect((verdict.warnings ?? []).filter((w) => w.cardIds.includes(TEAM_UP as never))).toEqual([]);
  });
});

describe("a seat's recorded lifts", () => {
  const seat = (deck: string[]) => ({ identityCardId: "x", deck, aspects: [] }) as never;

  it("are cut to the seat's deck, kept when already there, and {} when the deck lifts nothing", () => {
    const [a, b, kept] = withSeatDeckLifts(
      [seat([TEAM_UP, "other"]), seat(["other"]), { ...(seat([TEAM_UP]) as object), deckLifts: { on: {} } }] as never,
      ON,
      () => undefined,
    ) as unknown as { deckLifts?: DeckLiftSettings }[];
    expect(a!.deckLifts).toEqual({ on: { [TEAM_UP]: ["teamUp"] } });
    expect(b!.deckLifts).toEqual({});
    expect(kept!.deckLifts).toEqual({ on: {} });
  });

  it("are left alone when no pack has the setting", () => {
    const players = [seat([TEAM_UP])];
    expect(withSeatDeckLifts(players, undefined, () => undefined)).toBe(players);
  });

  it("game start records them: withLoadedPacks stamps each seat from the player's own settings", () => {
    setLoadedPacks([ffPack]);
    const config = {
      scenarioId: "rhino",
      players: [seat([TEAM_UP, BRAINSTORM])],
    } as never;
    const started = withLoadedPacks(config, () => ({ "open-up": true }) as never);
    expect((started.players[0] as { deckLifts?: DeckLiftSettings }).deckLifts).toEqual(ON);
    // A rematch reuses the recorded config: the lifts it carries are not read again.
    const again = withLoadedPacks(started, () => ({ "open-up": false }) as never);
    expect((again.players[0] as { deckLifts?: DeckLiftSettings }).deckLifts).toEqual(ON);
    // A guided run reads none.
    expect(
      (
        withLoadedPacks({ ...(config as object), guided: {} } as never, on(true) as never).players[0] as {
          deckLifts?: unknown;
        }
      ).deckLifts,
    ).toBeUndefined();
  });
});

describe("a guest's lifts in a room", () => {
  const mods = [{ id: "fan-ff", version: "1.0.0" }];
  const loaded = [{ ...ffPack, version: "1.0.0" } as PackRuntime];
  const deckWith = (lifts: DeckLiftSettings | undefined) => {
    const base = deckFromStarterDeck(
      CORE_STARTER_DECKS.find((d) => d.identityCardId === spiderMan.id)!,
      "v",
    );
    const deck = { ...base, cards: [...base.cards, { cardId: TEAM_UP as never, quantity: 1 }] };
    const room = roomDeckOf(deck, "Spider-Man", loaded, lifts)!;
    return { ...room, mods };
  };
  const check = (lifts: DeckLiftSettings | undefined) =>
    checkRoomDecks({
      seats: [{ seat: "s1", deck: deckWith(lifts) }],
      allowed: mods,
      loaded,
      basePool: POOL_CARDS,
    })[0]!;

  it("travel with the deck and are accepted when a loaded pack's setting grants them", () => {
    const room = deckWith(ON);
    expect(room.deckLifts?.on?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(room.deckLifts?.on?.[BRAINSTORM]).toBeUndefined();
    const verdict = check(ON);
    expect(verdict).toMatchObject({ ok: true });
    const player = playerOfRoomDeck(room, verdict.ok ? verdict.deckLifts : undefined) as {
      deckLifts?: DeckLiftSettings;
    };
    expect(player.deckLifts?.on?.[TEAM_UP]).toEqual(["teamUp"]);
  });

  it("without lifts (an older client) the Team-Up card is refused and the seat gets none", () => {
    expect(check(undefined).ok).toBe(false);
    expect((playerOfRoomDeck(deckWith(undefined)) as { deckLifts?: unknown }).deckLifts).toEqual({});
  });

  it("a lift on an official card is dropped before it reaches the seat", () => {
    const official = "01011";
    const claimed: DeckLiftSettings = { on: { ...ON.on, [official]: ["identityTrait"] } };
    const room = deckWith(claimed);
    const verdict = checkRoomDecks({
      seats: [{ seat: "s1", deck: room }],
      allowed: mods,
      loaded,
      basePool: POOL_CARDS,
    })[0]!;
    expect(verdict.ok && verdict.deckLifts?.on?.[official]).toBeFalsy();
    expect(verdict.ok && verdict.deckLifts?.on?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(clampDeckLifts(claimed, maxDeckLifts(loaded))?.on).toEqual(ON.on);
  });

  it("malformed lifts refuse the deck", () => {
    const room = { ...deckWith(undefined), deckLifts: { on: { [TEAM_UP]: ["bogus"] } } as never };
    const verdict = checkRoomDecks({
      seats: [{ seat: "s1", deck: room }],
      allowed: mods,
      loaded,
      basePool: POOL_CARDS,
    })[0]!;
    expect(verdict.ok).toBe(false);
  });
});

describe("the room's lift kinds are the content's", () => {
  it("ROOM_DECK_LIFT_KINDS lists exactly DECK_LIFT_KINDS, so the relay accepts what a pack can lift", () => {
    expect([...ROOM_DECK_LIFT_KINDS].sort()).toEqual([...DECK_LIFT_KINDS].sort());
  });
});

describe("the loaded packs' lifts, read once", () => {
  it("are the same object until a pack list changes them, and none with no lifting pack", () => {
    expect(currentDeckLifts()).toBeUndefined();
    setLoadedPacks([ffPack]);
    const first = currentDeckLifts();
    expect(first?.off?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(currentDeckLifts()).toBe(first);
    // A different pack list that lifts the same things keeps the object, so caches keyed on it hold.
    setLoadedPacks([{ ...ffPack } as PackRuntime]);
    expect(currentDeckLifts()).toBe(first);
    const defaultOn = { ...ffPack, settings: [{ ...LIFTING, default: true } as PackSetting] } as PackRuntime;
    setLoadedPacks([defaultOn]);
    expect(currentDeckLifts()).not.toBe(first);
    expect(currentDeckLifts()?.on?.[TEAM_UP]).toEqual(["teamUp"]);
  });

  it("a deck's remembered status is asked again when the lifts change", () => {
    const base = deckFromStarterDeck(
      CORE_STARTER_DECKS.find((d) => d.identityCardId === spiderMan.id)!,
      "v",
    );
    const deck = { ...base, cards: [...base.cards, { cardId: TEAM_UP as never, quantity: 1 }] };
    setLoadedPacks([]);
    const without = deckOptionOf(deck, pool, "v", POOL_DEPS);
    expect(deckOptionOf(deck, pool, "v", POOL_DEPS)).toBe(without);
    setLoadedPacks([{ ...ffPack, settings: [{ ...LIFTING, default: true } as PackSetting] } as PackRuntime]);
    const lifted = deckOptionOf(deck, pool, "v", POOL_DEPS);
    expect(lifted).not.toBe(without);
    expect(without.legal).toBe(false);
    expect(lifted.legal).toBe(true);
  });
});

describe("the questions asked under a seat's own lifts", () => {
  it("poolSpecOf: none (null) is another player's seat with no lifts, absent is the player's own setting", async () => {
    const { poolSpecOf } = await import("../content/pool-spec.js");
    setLoadedPacks([{ ...ffPack, settings: [{ ...LIFTING, default: true } as PackSetting] } as PackRuntime]);
    expect(poolSpecOf(true, "c1").offer?.lifts?.on?.[TEAM_UP]).toEqual(["teamUp"]);
    expect(poolSpecOf(true, "c1", null).offer?.lifts).toBeUndefined();
    expect(poolSpecOf(true, "c1", ON).offer).toEqual({ lifts: ON, campaignId: "c1" });
    // The offer changes the question, not the pool.
    expect(poolSpecOf(true, "c1", null).poolKey).toBe(poolSpecOf(true, "c1").poolKey);
    expect(poolSpecOf(true, "c1", null).key).not.toBe(poolSpecOf(true, "c1").key);
  });

  it("a settings write by a device sync invalidates what was read", async () => {
    const { packSettingsEpoch, notePackSettingsWritten } = await import("./pack-settings-store.js");
    const before = packSettingsEpoch();
    notePackSettingsWritten();
    expect(packSettingsEpoch()).toBe(before + 1);
  });

  it("a deck's warning keeps its English text and translates only the prefix", async () => {
    const { localizedWarningOf } = await import("../view/deck-list-model.js");
    const english = "Playable, with a pack limit: Light It Up (a pack setting is off, or the pack limits the card).";
    expect(localizedWarningOf(english, "en")).toBe(english);
    const es = localizedWarningOf(english, "es")!;
    expect(es.startsWith("Se puede jugar, con un límite de paquete:")).toBe(true);
    expect(es.endsWith(" Light It Up (a pack setting is off, or the pack limits the card).")).toBe(true);
    expect(localizedWarningOf("Other", "es")).toBe("Other");
  });
});

describe("a lifted deck that holds a switched-off card (issue #1443)", () => {
  // The same pack also has a mod checklist whose one option, off, switches Brainstorm off: it leaves every deck as dealt.
  const CHECKLIST: PackSetting = {
    id: "cards",
    kind: "checklist",
    label: "Cards",
    effect: { kind: "houseRuleScope" },
    options: [{ value: "bs", label: "Brainstorm", scope: { cards: [BRAINSTORM] } }],
  } as PackSetting;
  const mixed = { ...ffPack, version: "1.0.0", settings: [LIFTING, CHECKLIST] } as unknown as PackRuntime;
  const values = (lifted: boolean) => () => ({ "open-up": lifted, cards: { bs: false } }) as never;
  const starter = () =>
    deckFromStarterDeck(
      CORE_STARTER_DECKS.find((d) => d.identityCardId === spiderMan.id)!,
      "v",
    );
  const ids = () =>
    starter().cards.flatMap((line) => Array.from({ length: line.quantity }, () => line.cardId as string));
  const seat = () => ({
    identityCardId: spiderMan.id,
    aspects: starter().aspects,
    deck: [...ids(), TEAM_UP, BRAINSTORM],
  });
  const judged = (players: readonly unknown[]) => illegalDecksOf({ players: players as never, cards: pool as never });

  it("is dealt without the card, its lifts cut to what is left, and judged legal as the game will judge it", () => {
    setLoadedPacks([mixed]);
    const [dealt] = playersAsDealt([seat() as never], values(true)) as unknown as {
      deck: string[];
      deckLifts?: DeckLiftSettings;
    }[];
    expect(dealt!.deck).not.toContain(BRAINSTORM);
    expect(dealt!.deck).toContain(TEAM_UP);
    // Switched-off cards leave first, then the lifts are cut to the deck left: no lift for a card the seat never plays.
    expect(dealt!.deckLifts).toEqual({ on: { [TEAM_UP]: ["teamUp"] } });
    expect(judged([dealt])).toEqual([]);
    // Without the lifts stamped (what the setup screen used to judge) the Team-Up card is refused, though the game deals it.
    const unstamped = withoutOffCards([seat() as never], new Set([BRAINSTORM]), () => undefined);
    expect(judged(unstamped).length).toBe(1);
    // With the lift setting off the seat records the off side (a warning, not a refusal), as the game records it.
    expect(playersAsDealt([seat() as never], values(false))[0]).toMatchObject({
      deckLifts: { off: { [TEAM_UP]: ["teamUp"] } },
    });
    // The game's own path agrees: withLoadedPacks deals the same seat.
    const started = withLoadedPacks({ scenarioId: "rhino", players: [seat()] } as never, values(true));
    expect(started.players[0]).toMatchObject({ deck: dealt!.deck, deckLifts: dealt!.deckLifts });
  });

  it("a seat's recorded lifts (a rematch) are cut when its switched-off cards leave", () => {
    const recorded = { ...seat(), deckLifts: ON };
    const [dealt] = withoutOffCards([recorded as never], new Set([BRAINSTORM]), () => undefined) as unknown as {
      deckLifts?: DeckLiftSettings;
    }[];
    expect(dealt!.deckLifts).toEqual({ on: { [TEAM_UP]: ["teamUp"] } });
  });

  it("a room judges the guest's deck without the host's switched-off card and under its clamped lifts", () => {
    const mods = [{ id: "fan-ff", version: "1.0.0" }];
    const base = starter();
    const deck = {
      ...base,
      cards: [...base.cards, { cardId: TEAM_UP as never, quantity: 1 }, { cardId: BRAINSTORM as never, quantity: 1 }],
    };
    const room = { ...roomDeckOf(deck, "Spider-Man", [mixed], ON)!, mods };
    const check = (lifts: DeckLiftSettings | undefined) =>
      checkRoomDecks({
        seats: [{ seat: "s1", deck: { ...room, deckLifts: lifts } as never }],
        allowed: mods,
        loaded: [mixed],
        basePool: POOL_CARDS,
        switchedOffCards: [BRAINSTORM],
      })[0]!;
    const verdict = check(ON);
    expect(verdict).toMatchObject({ ok: true });
    // The seat plays under the lifts for the deck as dealt: none left for the switched-off card.
    expect(verdict.ok && verdict.deckLifts).toEqual({ on: { [TEAM_UP]: ["teamUp"] } });
    expect(check(undefined).ok).toBe(false);
  });
});
