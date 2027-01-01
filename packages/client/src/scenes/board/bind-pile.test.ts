/** The encounter deck's focus stop: there only while its top card can be read on this device (Sector Scan, 29008). */
import { activeEncounterDeck, type GameState, type PlayerId } from "@mc/engine";
import { beforeAll, expect, it, vi } from "vitest";
import { LocalEngineHost } from "../../engine/local-host.js";
import { SessionStore } from "../../store/session-store.js";
import type { EncounterPile } from "../../view/loose-piles.js";
import { bindPile } from "./bind-pile.js";

const here = vi.hoisted(() => ({ acting: null as string | null, seen: [] as string[] }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { perspectiveId: here.acting } } }) }));
vi.mock("../hand-privacy-here.js", () => ({ handVisibleHere: (seat: string) => here.seen.includes(seat) }));
vi.mock("./selection.js", () => ({ focusKey: ({ kind }: { kind: string }) => kind }));
vi.mock("./context.js", () => ({ pileKey: (kind: string) => kind }));
vi.mock("./piles.js", () => ({ drawDeckLeftGlyph: () => undefined }));
vi.mock("./tap-target.js", () => ({ addTapTarget: () => undefined }));

let state: GameState;
let looker: PlayerId;
let teammate: PlayerId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
    seed: 12,
  });
  state = store.state.game!;
  [looker, teammate] = state.players.map((player) => player.playerId) as [PlayerId, PlayerId];
});

/** The stops `game`'s encounter deck gives a device that sees `seen`'s cards, while the teammate must act. */
const stops = (game: GameState, seen: readonly PlayerId[]): string[] => {
  Object.assign(here, { acting: teammate, seen });
  const frame = { pileRects: new Map(), focusRects: new Map<string, unknown>(), hitRects: new Map() };
  const pile = {
    kind: "encounterDeck",
    count: 20,
    instanceId: activeEncounterDeck(game).deck[0]!,
    siblings: [],
  } as unknown as EncounterPile;
  const box = { x: 0, y: 0, width: 50, height: 70 };
  bindPile({ frame, game, scene: {}, deckLeftTabs: () => [] } as never, box, pile);
  return [...frame.focusRects.keys()];
};

it("is a stop on the looking player's device on a teammate's turn, and nowhere else", () => {
  // The lasting rule Sector Scan leaves behind.
  const scanned: GameState = {
    ...state,
    lastingEffects: [
      ...state.lastingEffects,
      {
        id: "scan",
        kind: "ruleGrant",
        rule: { kind: "mayLookAtTopOfEncounterDeck", player: { kind: "id", playerId: looker } },
        scope: { selfInstanceId: null, controllerId: looker, vars: {}, bindings: {} },
        duration: { kind: "endOfRound" },
      },
    ],
  };
  expect(stops(scanned, [looker])).toEqual(["encounterDeck"]);
  expect(stops(scanned, [teammate])).toEqual([]);
  expect(stops(state, [looker, teammate])).toEqual([]);
});
