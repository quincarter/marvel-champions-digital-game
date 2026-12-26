/**
 * Tonight's title card (#1682, Mojo Mania): which show is on the air, when a new one starts, what its card says and how
 * the picture comes on. Flavor only: it reads the game. Pure; `scenes/board/scenery/title-card-mount.ts` draws it.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { languageNow, listAnd, t } from "../../i18n/translate.js";
import { localHeroName } from "../deck-names.js";
import { playerName } from "../names.js";
import { cardName } from "../names-shown.js";

export type Genre = "crime" | "fantasy" | "horror" | "sciFi" | "sitcom" | "western";

/** The six SHOW environments, one a genre set. */
export const SHOWS: Readonly<Record<string, Genre>> = {
  "39035": "crime",
  "39041": "fantasy",
  "39047": "horror",
  "39053": "sciFi",
  "39060": "sitcom",
  "39066": "western",
};

const MOJO_SCENARIOS: readonly string[] = ["magog", "spiral", "mojo"];
export const onMojoTv = (scenarioId: string | undefined): boolean =>
  scenarioId !== undefined && MOJO_SCENARIOS.includes(scenarioId);

export interface Show {
  readonly instanceId: InstanceId;
  readonly genre: Genre;
}

/** The show in play, the latest to arrive; null with none. */
export function showOnAir(game: GameState): Show | null {
  for (let at = game.villainArea.length - 1; at >= 0; at--) {
    const instanceId = game.villainArea[at]!;
    const instance = game.instances[instanceId];
    const genre = instance?.faceup ? SHOWS[instance.cardId] : undefined;
    if (genre) return { instanceId, genre };
  }
  return null;
}

/** The show `after` has on the air that `before` did not. */
export function showStarted(before: GameState, after: GameState): Show | null {
  const show = showOnAir(after);
  return show && showOnAir(before)?.instanceId !== show.instanceId ? show : null;
}

/** A seat's hero as the player's language prints the name. */
export function heroName(game: GameState, playerId: PlayerId): string {
  const identity = game.players.find((seat) => seat.playerId === playerId)?.identity.instanceId;
  const cardId = identity === undefined ? undefined : game.instances[identity]?.cardId;
  const name = playerName(game, playerId);
  return cardId === undefined ? name : localHeroName(cardId, name, languageNow());
}

export interface TitleCardText {
  /** "Tonight on MojoTV · Western". */
  readonly kicker: string;
  readonly title: string;
  readonly starring: string;
}

export function titleCardText(game: GameState, show: Show): TitleCardText {
  const heroes = game.players.map((seat) => heroName(game, seat.playerId));
  return {
    kicker: `${t("titleCard.tonight")} · ${t(`titleCard.genre.${show.genre}`)}`,
    title: cardName(game, show.instanceId),
    starring: t("titleCard.starring", { heroes: listAnd(heroes) }),
  };
}

export const TITLE_MS = 2800;
export const STILL_TITLE_MS = 3600;
/** The picture opening from a line, and closing to one. */
const ON_MS = 220;

/**
 * The set `elapsed` into the card: how tall the picture stands (0 a line, 1 whole) and how bright it is. Two soft dips
 * as it warms up, never a flash.
 */
export function television(elapsed: number, reduced: boolean): { readonly height: number; readonly alpha: number } {
  if (reduced) return { height: 1, alpha: 1 };
  const left = TITLE_MS - elapsed;
  const height = Math.max(0.06, Math.min(1, elapsed / ON_MS, left / ON_MS));
  const dip = (from: number, depth: number): number =>
    elapsed >= from && elapsed < from + 140 ? depth * Math.sin((Math.PI * (elapsed - from)) / 140) : 0;
  return { height, alpha: 1 - dip(260, 0.45) - dip(520, 0.25) };
}
