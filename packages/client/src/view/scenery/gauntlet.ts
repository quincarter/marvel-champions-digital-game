/**
 * The Infinity Gauntlet on the table (#1682): while card 21129 is in play, one socket for each Infinity Stone
 * environment (21130-21135), lit only while that Stone is in play. A Stone is discarded once its Special resolves, so
 * sockets go dark again. It reads the game and never feeds back into it. Pure; `scenes/board/scenery/gauntlet-mount.ts`
 * draws it.
 */
import { cardId } from "@mc/content";
import { cardsInPlay, type GameState } from "@mc/engine";
import type { CardLanguage } from "../../art/card-language.js";
import { localizedNameOf } from "../card-names.js";
import { localizedFaceOf } from "../card-text.js";

export const GAUNTLET_CARD = "21129";

/** Each Stone's own cut, so a lit socket is told apart without its colour. */
export type StoneShape = "triangle" | "diamond" | "hexagon" | "circle" | "square" | "pentagon";

export interface Stone {
  readonly cardId: string;
  /** The colour the Stone has on its own card. */
  readonly color: number;
  readonly shape: StoneShape;
}

/** In collector order (21130 Mind, Power, Reality, Soul, Space, 21135 Time). */
export const STONES: readonly Stone[] = [
  { cardId: "21130", color: 0xf7c621, shape: "triangle" },
  { cardId: "21131", color: 0xb04fd0, shape: "diamond" },
  { cardId: "21132", color: 0xe0243f, shape: "hexagon" },
  { cardId: "21133", color: 0xf07c12, shape: "circle" },
  { cardId: "21134", color: 0x3d8bf2, shape: "square" },
  { cardId: "21135", color: 0x35b45c, shape: "pentagon" },
];

export interface Socket extends Stone {
  readonly lit: boolean;
}

export interface GauntletView {
  readonly sockets: readonly Socket[];
  readonly all: boolean;
}

const GAUNTLET_SCENARIOS: readonly string[] = ["thanos", "loki"];
const GAUNTLET_SET = "infinity_gauntlet";

/** The scenarios built with the Gauntlet, and any other game that took its set as a modular one. */
export const hasGauntletSet = (scenarioId: string, modularSetIds: readonly string[] | undefined): boolean =>
  GAUNTLET_SCENARIOS.includes(scenarioId) || (modularSetIds?.includes(GAUNTLET_SET) ?? false);

/** The row as the table stands, or null while the Gauntlet is not in play. */
export function gauntletView(
  game: GameState,
  /** Cards still flying to their place: a Stone lights as it lands. */
  airborne: ReadonlySet<string> = new Set(),
): GauntletView | null {
  const inPlay = new Set<string>(
    cardsInPlay(game).flatMap((id) => {
      const instance = game.instances[id];
      return instance && instance.faceup && !airborne.has(id) ? [instance.cardId as string] : [];
    }),
  );
  if (!inPlay.has(GAUNTLET_CARD)) return null;
  const sockets = STONES.map((stone) => ({ ...stone, lit: inPlay.has(stone.cardId) }));
  return { sockets, all: sockets.every((socket) => socket.lit) };
}

export const litStones = (view: GauntletView | null): string[] =>
  view?.sockets.flatMap((socket) => (socket.lit ? [socket.cardId] : [])) ?? [];

/** Each Stone's printed name in the card language `lang`, by card id. */
export function stoneNames(game: GameState, lang: CardLanguage): ReadonlyMap<string, string> {
  return new Map(
    STONES.map(({ cardId: code }) => {
      // The name table holds the names the deck builder needs; the text table has every printed face's.
      const local = localizedNameOf(cardId(code), lang) ?? localizedFaceOf(code, lang)?.n;
      return [code, local ?? game.cardPool[cardId(code)]?.name ?? ""];
    }),
  );
}
