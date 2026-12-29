/**
 * The `?screen=board&fixture=marks&kind=<kind>` dev jump: the scenarios whose marks or pieces a loose-cards table shows
 * on its cards (`view/loose-marks.ts`). Each is a real game played to its first turn; `spells` then puts one Spell
 * card in front of the player with one counter left by editing the state, since only chance reveals one. `freed` moves
 * Senator Kelly from his scheme to the player, and `team` puts the campaign's Team Assembled environment in the
 * villain's area, both the same way. `alarm` is the one game whose table opens with the museum's alarm.
 */
import { cardId } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { CARDS_BY_ID } from "../content/pool.js";
import type { SessionConfig } from "../engine/host.js";
import { nextTurn } from "./dev-game-steps.js";
import type { SessionStore } from "./session-store.js";

const SCENARIOS = {
  captive: "hela",
  protect: "sabretooth",
  glider: "venom-goblin",
  spells: "ebony-maw",
  show: "mojo",
  place: "absorbing-man",
  freed: "sabretooth",
  team: "rhino",
  gauntlet: "thanos",
  alarm: "escape-the-museum",
} as const;

export type MarksKind = keyof typeof SCENARIOS;

export const isMarksKind = (kind: string | null): kind is MarksKind => kind !== null && kind in SCENARIOS;

export const marksDevConfig = (kind: MarksKind): SessionConfig => ({
  scenarioId: SCENARIOS[kind],
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 3,
});

/** Manipulation (21077), an encounter card in the deck at setup. */
const SPELL = "21077";

/** Surgery: one Spell out of the encounter deck into the player's play area with one counter left. */
export function withSpell(state: GameState): GameState {
  const id = Object.values(state.instances).find((each) => (each.cardId as string) === SPELL)!.instanceId;
  const out = (pile: readonly InstanceId[]) => pile.filter((each) => each !== id);
  return {
    ...state,
    encounterDecks: Object.fromEntries(
      Object.entries(state.encounterDecks).map(([key, pile]) => [
        key,
        { ...pile, deck: out(pile.deck), discard: out(pile.discard) },
      ]),
    ),
    encounterSetAside: out(state.encounterSetAside),
    players: state.players.map((player, at) => (at === 0 ? { ...player, playArea: [...player.playArea, id] } : player)),
    instances: { ...state.instances, [id]: { ...state.instances[id]!, faceup: true, counters: { invocation: 1 } } },
  } as GameState;
}

const SENATOR = "32066";
const TEAM_ASSEMBLED = "40190b";

/** Surgery: the captive out of his scheme and into the player's play area. */
export function withFreedAlly(state: GameState): GameState {
  const ally = Object.values(state.instances).find((each) => (each.cardId as string).startsWith(SENATOR))!;
  const id = ally.instanceId;
  const host = ally.attachedTo;
  return {
    ...state,
    players: state.players.map((player, at) => (at === 0 ? { ...player, playArea: [...player.playArea, id] } : player)),
    instances: {
      ...state.instances,
      ...(host
        ? {
            [host]: {
              ...state.instances[host]!,
              attachments: state.instances[host]!.attachments.filter((x) => x !== id),
            },
          }
        : {}),
      [id]: { ...ally, attachedTo: null, controllerId: state.players[0]!.playerId },
    },
  } as GameState;
}

/** Surgery: a copy of an encounter card stood in as Team Assembled, in the villain's area. */
export function withTeamAssembled(state: GameState): GameState {
  const spare = state.instances[Object.values(state.encounterDecks)[0]!.deck[0]!]!;
  const id = spare.instanceId;
  const faces = ["40190a", TEAM_ASSEMBLED].flatMap((code) => {
    const card = CARDS_BY_ID.get(code);
    return card ? [[code, card] as const] : [];
  });
  return {
    ...state,
    cardPool: { ...state.cardPool, ...Object.fromEntries(faces) },
    villainArea: [...state.villainArea, id],
    encounterDecks: Object.fromEntries(
      Object.entries(state.encounterDecks).map(([key, pile]) => [
        key,
        { ...pile, deck: pile.deck.filter((each) => each !== id) },
      ]),
    ),
    instances: { ...state.instances, [id]: { ...spare, cardId: cardId(TEAM_ASSEMBLED), faceup: true } },
  } as GameState;
}

const SURGERY: Partial<Record<MarksKind, (state: GameState) => GameState>> = {
  spells: withSpell,
  freed: withFreedAlly,
  team: withTeamAssembled,
};

/** Plays `kind`'s game to its first turn. `edit` swaps in the edited state where the host allows it. */
export async function startLooseMarksGame(
  store: SessionStore,
  kind: MarksKind,
  edit?: (state: GameState) => Promise<SessionStore>,
): Promise<SessionStore> {
  await store.start(marksDevConfig(kind));
  await nextTurn(store);
  const surgery = SURGERY[kind];
  if (!surgery || !edit) return store;
  const edited = await edit(surgery(store.state.game!));
  await nextTurn(edited);
  return edited;
}
