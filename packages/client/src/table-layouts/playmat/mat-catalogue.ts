/** The mats a player can pick, what opens each, and their words. The picker shows the lists in this order. */

import type { ExtrasProgress } from "../../progression/extras.js";
import type { LayoutWords } from "../table-layout.js";
import type { MatMotif } from "./mat-patterns.js";

export type HeroMatId =
  | "own"
  | "web-slinger"
  | "higher-further"
  | "hex-plate"
  | "gamma-green"
  | "justice-pages"
  | "leadership-pages"
  | "quiet";
export type VillainMatId = "cracked-concrete";

export type MatUnlock =
  | { readonly kind: "open" }
  | { readonly kind: "heroWin"; readonly identityCardId: string }
  | { readonly kind: "aspectWins"; readonly aspect: "justice"; readonly wins: number };

/** What a picked mat prints. */
export type MatArt =
  | { readonly kind: "own" }
  | { readonly kind: "quiet" }
  /** One character's mat, whoever is being played. */
  | { readonly kind: "character"; readonly cardId: string; readonly scenarioId: string | null }
  /** The hero being played, in an aspect's colour (a hue in degrees) under a pattern. */
  | { readonly kind: "aspect"; readonly hue: number; readonly motif: MatMotif };

export interface MatEntry<Id extends string = string> {
  readonly id: Id;
  readonly name: LayoutWords;
  readonly about: LayoutWords;
  readonly unlock: MatUnlock;
  /** What to do to open it; left out on a mat that is open from the start. */
  readonly lockedLine?: LayoutWords;
  readonly art: MatArt;
}

const OPEN: MatUnlock = { kind: "open" };

export const HERO_MATS: readonly MatEntry<HeroMatId>[] = [
  {
    id: "own",
    name: { en: "Your picture", es: "Tu imagen" },
    about: { en: "Use a photo or drawing", es: "Usa una foto o un dibujo" },
    unlock: OPEN,
    art: { kind: "own" },
  },
  {
    id: "web-slinger",
    name: { en: "Web-slinger", es: "Lanzarredes" },
    about: { en: "Spider-Man", es: "Spiderman" },
    unlock: OPEN,
    art: { kind: "character", cardId: "01001a", scenarioId: null },
  },
  {
    id: "higher-further",
    name: { en: "Higher, further", es: "Más alto, más lejos" },
    about: { en: "Captain Marvel", es: "Capitana Marvel" },
    unlock: OPEN,
    art: { kind: "character", cardId: "01010a", scenarioId: null },
  },
  {
    id: "hex-plate",
    name: { en: "Hex plate", es: "Placa hexagonal" },
    about: { en: "Iron Man", es: "Iron Man" },
    unlock: { kind: "heroWin", identityCardId: "01029a" },
    lockedLine: {
      en: "To unlock Hex plate: win a game as Iron Man.",
      es: "Para desbloquear Placa hexagonal: gana una partida como Iron Man.",
    },
    art: { kind: "character", cardId: "01029a", scenarioId: null },
  },
  {
    id: "gamma-green",
    name: { en: "Gamma green", es: "Verde gamma" },
    about: { en: "She-Hulk", es: "Hulka" },
    unlock: { kind: "heroWin", identityCardId: "01019a" },
    lockedLine: {
      en: "To unlock Gamma green: win a game as She-Hulk.",
      es: "Para desbloquear Verde gamma: gana una partida como Hulka.",
    },
    art: { kind: "character", cardId: "01019a", scenarioId: null },
  },
  {
    id: "justice-pages",
    name: { en: "Justice pages", es: "Páginas de Justicia" },
    about: { en: "Your hero in Justice yellow", es: "Tu héroe en el amarillo de Justicia" },
    unlock: { kind: "aspectWins", aspect: "justice", wins: 5 },
    lockedLine: {
      en: "To unlock Justice pages: win 5 games with Justice decks.",
      es: "Para desbloquear Páginas de Justicia: gana 5 partidas con mazos de Justicia.",
    },
    art: { kind: "aspect", hue: 48, motif: "pages" },
  },
  {
    id: "leadership-pages",
    name: { en: "Leadership pages", es: "Páginas de Liderazgo" },
    about: { en: "Your hero in Leadership blue", es: "Tu héroe en el azul de Liderazgo" },
    unlock: OPEN,
    art: { kind: "aspect", hue: 212, motif: "pages" },
  },
  {
    id: "quiet",
    name: { en: "Quiet", es: "Discreto" },
    about: { en: "Any hero, no picture", es: "Cualquier héroe, sin imagen" },
    unlock: OPEN,
    art: { kind: "quiet" },
  },
];

export const VILLAIN_MATS: readonly MatEntry<VillainMatId>[] = [
  {
    id: "cracked-concrete",
    name: { en: "Cracked concrete", es: "Hormigón agrietado" },
    about: { en: "Rhino's", es: "El de Rhino" },
    unlock: OPEN,
    art: { kind: "character", cardId: "01094", scenarioId: "rhino" },
  },
];

/** The default choice on each side: not a mat of its own, and never locked. */
export const MATCH_HERO: LayoutWords = { en: "Match my hero", es: "Igual que mi héroe" };
export const MATCH_VILLAIN: LayoutWords = { en: "Match the villain", es: "Igual que el villano" };

/** What the locks read. `Extras` (`progression/extras.ts`, the app's `extras()`) is one. */
export interface MatProgress {
  readonly progress: Pick<ExtrasProgress, "heroWins" | "aspectWins">;
  /** "Unlock everything" is on. */
  readonly everything: boolean;
}

const winsToward = (unlock: MatUnlock, { progress }: MatProgress): number =>
  unlock.kind === "heroWin"
    ? (progress.heroWins[unlock.identityCardId] ?? 0)
    : unlock.kind === "aspectWins"
      ? (progress.aspectWins[unlock.aspect] ?? 0)
      : 0;

const winsNeeded = (unlock: MatUnlock): number =>
  unlock.kind === "open" ? 0 : unlock.kind === "heroWin" ? 1 : unlock.wins;

export const isMatOpen = (entry: MatEntry, who: MatProgress): boolean =>
  who.everything || winsToward(entry.unlock, who) >= winsNeeded(entry.unlock);

/** What to say on a locked mat; null for an open one. `progress` is there when it takes more than one win. */
export function matLockOf(
  entry: MatEntry,
  who: MatProgress,
): { readonly line: LayoutWords; readonly progress: LayoutWords | null } | null {
  if (isMatOpen(entry, who) || !entry.lockedLine) return null;
  const have = winsToward(entry.unlock, who);
  return {
    line: entry.lockedLine,
    progress: winsNeeded(entry.unlock) > 1 ? { en: `You have ${have} so far`, es: `De momento llevas ${have}` } : null,
  };
}
