/**
 * Which real cards are places (`EnvironmentPanel.place`): every environment in the pool, each face it has, read through
 * its panel. A new environment that lies beside the schemes, or one that stops, is added to the list here.
 */
import type { AnyCard } from "@mc/content";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_CARDS, POOL_DEPS, POOL_SCENARIOS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { environmentPanel } from "./board-model.js";
import { initialSetupDraft, toSessionConfig } from "./setup-draft.js";

const environments = POOL_CARDS.filter((card) => card.type === "environment");

let state: GameState;
let seat: InstanceId;

beforeAll(async () => {
  const scenario = POOL_SCENARIOS.find((s) => (s.id as string) === "magog")!;
  const draft = initialSetupDraft({ scenarioId: "magog", seatDeckId: "precon:cap-leadership", seed: 4974 });
  const store = new SessionStore(new LocalEngineHost());
  await store.start(toSessionConfig(draft, [{ starterDeckId: "core-spider-man-justice" }], scenario));
  state = store.state.game!;
  seat = Object.keys(state.instances).find(
    (id) => cardOf(state, id as InstanceId)?.type === "environment",
  ) as InstanceId;
});

/** `card` shown on the table, on the face asked for. */
const placeOf = (card: AnyCard, flipped: boolean): string | null => {
  const shown: GameState = {
    ...state,
    cardPool: { ...state.cardPool, [card.id]: card },
    instances: {
      ...state.instances,
      [seat]: { ...state.instances[seat]!, cardId: card.id, flipped, counters: {} },
    },
  };
  return environmentPanel(shown, seat, POOL_DEPS).place ?? null;
};

/**
 * Two-sided environments whose faces are different kinds of card, by design. Library Labyrinth (a Location) turns over
 * into the Museum Ship (a ship): it lies beside the schemes either way.
 */
const CHANGES_KIND: ReadonlySet<string> = new Set(["16085a"]);

const PLACES: Readonly<Record<string, "place" | "location">> = {
  "04080 Dense Forest": "place",
  "04081 Snowy Hillside": "place",
  "04082 Rocky Outcrop": "place",
  "04083 Abandoned Facility": "place",
  "16063 Badoon Ship": "place",
  "16085a Library Labyrinth": "location",
  "16093 Nebula's Ship": "place",
  "16108 Kree Command Ship": "place",
  "16143 Rogue Vessel": "place",
  "24060 Back-Alley Enclave": "location",
  "24061 Secret Lair": "location",
  "24062 Sewer Tunnels": "location",
  "24063 Warehouse District": "location",
  "27065 City Streets": "location",
  "27077a Bell Tower": "location",
  "27117b Lower Manhattan": "location",
  "27118b Midtown Manhattan": "location",
  "27119b Upper Manhattan": "location",
  "39026a Wheel of Genres": "place",
  "39035 Dial M for Mojo": "place",
  "39041 A Game of Mojo's": "place",
  "39047 The Mojo Files": "place",
  "39053 Mojo Runner": "place",
  "39060 Mojo in the Middle": "place",
  "39066 Wild Wild Mojo": "place",
  "45127 The Savage Land": "location",
  "45133 Genosha": "location",
  "45139 Blue Area of the Moon": "location",
  "65003a The Streets Below": "place",
  "65004a The Streets Below": "place",
};

describe("the places in the card pool", () => {
  test("are these, on the face each starts on", () => {
    const found: Record<string, string> = {};
    for (const card of environments) {
      const place = placeOf(card, false);
      if (place) found[`${card.id} ${card.name}`] = place;
    }
    expect(found).toEqual(PLACES);
  });

  test("stay the kind they are when flipped", () => {
    const changed = environments
      .filter((card) => "flipSide" in card && card.flipSide !== undefined)
      .filter((card) => !CHANGES_KIND.has(card.id as string))
      .filter((card) => placeOf(card, false) !== placeOf(card, true))
      .map((card) => `${card.id} ${card.name}: ${placeOf(card, false)} -> ${placeOf(card, true)}`);
    expect(changed).toEqual([]);
  });

  test("and the named exceptions lie beside the schemes on both faces", () => {
    for (const card of environments.filter((each) => CHANGES_KIND.has(each.id as string))) {
      expect(placeOf(card, false), card.id).not.toBeNull();
      expect(placeOf(card, true), card.id).not.toBeNull();
    }
  });
});
