/**
 * The icons a card prints, each with its rule and whether it counts right now (issue #1518, from kitkat's feedback on
 * Discord: players kept looking up what a side scheme's icons mean, and when they matter).
 *
 * Every entry carries the glossary's own name and definition (what the icon does and when it is used, RRG 1.8 pages
 * in the entry) and one context line: on a card in play, how it counts at this moment or why it doesn't; on a card
 * with no game behind it (a deck list, the glossary's thumbnails), nothing, since there is no moment to speak of.
 * An icon that doesn't count right now is still listed, with the reason, rather than hidden: knowing what it means
 * matters before it starts counting.
 *
 * Plain data for Inspect's Icons row and the card hover popover's lines. It decides no rule: the counts come from the
 * engine (`iconsOn`, so granted and lost icons are right) and the printed data, and the words from the glossary.
 */
import type { AnyCard, GlossaryId, ScalingValue, StatStar } from "@mc/content";
import { glossaryEntry } from "@mc/content";
import {
  boostIconsFor,
  cardOf,
  cardsInPlay,
  getInstance,
  iconsOn,
  locateCard,
  type CardIcon,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { t, tPlural } from "../i18n/translate.js";
import { iconGlyphOf } from "./icon-glyphs.js";
import { glossaryWordsOf, playerCiteLabelOf } from "./rules-reference.js";

export type CardIconKind =
  | "acceleration"
  | "amplify"
  | "crisis"
  | "hazard"
  | "boost"
  | "boostStar"
  | "statStar"
  | "perPlayer";

export interface CardIconEntry {
  readonly kind: CardIconKind;
  /** The icon's letter in the Champions Icons font (`fonts/champions-icons.css`, `tokens.ts` `font.icons`). */
  readonly glyph: string;
  /** Where a press on the icon opens the Rules glossary. */
  readonly glossaryId: GlossaryId;
  /** The glossary's name for it, in the player's language ("Hazard icon"). */
  readonly name: string;
  /** "Hazard icon ×2": the name with how many the card shows, for a chip. */
  readonly label: string;
  /** What it does and when it is used: the glossary's own definition, in the player's language. */
  readonly definition: string;
  /** "RRG 1.8 p. 21". */
  readonly cite: string;
  /** How many the card shows (printed, or as the engine counts it in play); 1 for a star or a per player value. */
  readonly count: number;
  /** True when it counts right now, false when it doesn't, null with no game to judge by. */
  readonly appliesNow: boolean | null;
  /** How it counts right now or why it doesn't; null with no game, where the definition says it all. */
  readonly note: string | null;
}

const GLOSSARY_IDS: Record<CardIconKind, GlossaryId> = {
  acceleration: "acceleration",
  amplify: "amplify",
  crisis: "crisisIcon",
  hazard: "hazardIcon",
  boost: "boostIcon",
  boostStar: "starIcon",
  statStar: "starIcon",
  perPlayer: "perPlayerIcon",
};

/** The order the icons are listed in: the scheme icons first, as the card prints them, then boost, stars, per player. */
const ORDER: readonly CardIconKind[] = [
  "acceleration",
  "crisis",
  "hazard",
  "amplify",
  "boost",
  "boostStar",
  "statStar",
  "perPlayer",
];

const STAT_ORDER: readonly StatStar[] = ["thw", "atk", "sch", "def", "rec", "hp"];

type PerPlayerField = "startingThreat" | "targetThreat" | "acceleration" | "hp";

interface PerPlayerValue {
  readonly field: PerPlayerField;
  /** The number printed before the icon. */
  readonly rate: number;
  /** A flat part printed beside it ("1 + 2 per player"), 0 when none. */
  readonly base: number;
}

/** What one face of a card prints, read from the card data alone. */
interface PrintedIcons {
  readonly scheme: Readonly<Record<"acceleration" | "crisis" | "hazard", number>>;
  readonly amplify: number;
  /** Boost icons in the boost field; null for a card with no boost field (player cards, villains, main schemes). */
  readonly boost: number | null;
  readonly boostStar: boolean;
  readonly statStars: readonly StatStar[];
  readonly perPlayer: readonly PerPlayerValue[];
}

/** The icons `face` of `card` prints, with no game: for a deck list, the glossary's cards, a card out of any game. */
export function printedCardIcons(card: AnyCard, face: CardFace = { kind: "front" }): readonly CardIconEntry[] {
  const printed = printedIconsOf(card, face);
  const out: CardIconEntry[] = [];
  for (const kind of ORDER) {
    const count = printedCount(printed, kind);
    if (count > 0) out.push(entryOf(kind, count, null, null, printed));
  }
  return out;
}

/**
 * The icons a card in a game shows, each with whether it counts right now and why. `face` is the face Inspect shows
 * (the live one unless the player turned to the other side); a card out of play is read by it too.
 */
export function cardIconsInGame(
  state: GameState,
  deps: EngineDeps,
  instanceId: InstanceId,
  face: CardFace = { kind: "front" },
): readonly CardIconEntry[] {
  const card = cardOf(state, instanceId);
  const instance = getInstance(state, instanceId);
  if (!card || !instance || instance.facedownAs) return [];
  const printed = printedIconsOf(card, face);
  const inPlay = cardsInPlay(state).includes(instanceId);
  const zone = locateCard(state, instanceId);
  // Only once it is turned face up: before that it is a facedown card whose icons nobody has seen.
  const asBoost = zone?.kind === "boost" && instance.faceup;
  const out: CardIconEntry[] = [];
  for (const kind of ORDER) {
    const entry = liveEntry(state, deps, instanceId, kind, printed, inPlay, asBoost);
    if (entry) out.push(entry);
  }
  return out;
}

function liveEntry(
  state: GameState,
  deps: EngineDeps,
  id: InstanceId,
  kind: CardIconKind,
  printed: PrintedIcons,
  inPlay: boolean,
  asBoost: boolean,
): CardIconEntry | null {
  const printedNumber = printedCount(printed, kind);
  switch (kind) {
    case "acceleration":
    case "crisis":
    case "hazard":
    case "amplify": {
      // The engine's count covers icons a rule grants (Gene Pool gives Unus amplify) and ones the card loses.
      const shown = inPlay ? iconsOn(state, deps, id, kind as CardIcon) : 0;
      if (shown > 0) return entryOf(kind, shown, true, countingNote(kind, shown), printed);
      if (printedNumber === 0) return null;
      return entryOf(kind, printedNumber, false, t(inPlay ? "cardIcons.blanked" : "cardIcons.notInPlay"), printed);
    }
    case "boost": {
      // As a boost card, the card's own icons ("This card gets +1 boost icon if …" included). The activation's total
      // can differ (amplify icons, RRG 1.8 p. 7; "+N boost icons each"; an effect ignoring it), which only the engine
      // knows at the flip (`resolve/enemy-activation.ts` `flipBoostCard`): the note says so rather than give a total.
      const counted = asBoost ? boostIconsFor(state, deps, id) : 0;
      if (counted > 0) return entryOf(kind, counted, true, tPlural("cardIcons.boostNow", counted), printed);
      if (printedNumber === 0) return null;
      return entryOf(kind, printedNumber, false, t(asBoost ? "cardIcons.blanked" : "cardIcons.boostNotNow"), printed);
    }
    case "boostStar":
      if (printedNumber === 0) return null;
      return asBoost
        ? entryOf(kind, 1, true, t("cardIcons.starNow"), printed)
        : entryOf(kind, 1, false, t("cardIcons.starNotNow"), printed);
    case "statStar":
      if (printedNumber === 0) return null;
      return entryOf(kind, 1, true, statStarNote(printed.statStars), printed);
    case "perPlayer":
      if (printedNumber === 0) return null;
      return entryOf(kind, 1, true, perPlayerNote(printed.perPlayer, state.startingPlayerCount), printed);
  }
}

function countingNote(kind: "acceleration" | "crisis" | "hazard" | "amplify", count: number): string {
  if (kind === "crisis") return t("cardIcons.crisis");
  return tPlural(`cardIcons.${kind}`, count);
}

function statStarNote(stats: readonly StatStar[]): string {
  const names = STAT_ORDER.filter((stat) => stats.includes(stat)).map((stat) => t(`cardIcons.stat.${stat}`));
  return t("cardIcons.statStar", { stats: names.join(t("cardIcons.statJoin")) });
}

function perPlayerNote(values: readonly PerPlayerValue[], players: number | null): string {
  return values
    .map((value) => {
      const field = t(`cardIcons.field.${value.field}`);
      const rate = value.base > 0 ? `${value.base} + ${value.rate}` : String(value.rate);
      return players === null
        ? t("cardIcons.perPlayerPrinted", { field, rate })
        : tPlural("cardIcons.perPlayerLive", players, { field, rate, total: value.base + value.rate * players });
    })
    .join(" ");
}

function entryOf(
  kind: CardIconKind,
  count: number,
  appliesNow: boolean | null,
  note: string | null,
  printed: PrintedIcons,
): CardIconEntry {
  const glossaryId = GLOSSARY_IDS[kind];
  const entry = glossaryEntry(glossaryId);
  // Every id above has an entry (`card-icons.test.ts` checks), so this is never the fallback in practice.
  const words = entry ? glossaryWordsOf(entry) : { name: kind, definition: "" };
  // With no game, a per player value still says what it is: the context line is the printed rate alone.
  const staticNote = kind === "perPlayer" && appliesNow === null ? perPlayerNote(printed.perPlayer, null) : null;
  const shownNote = note ?? staticNote;
  return {
    kind,
    glyph: iconGlyphOf(glossaryId) ?? "",
    glossaryId,
    name: words.name,
    label: tPlural("cardIcons.chip", count, { name: words.name }),
    definition: words.definition,
    cite: entry ? playerCiteLabelOf(entry.sources) : "",
    count,
    appliesNow,
    note: shownNote,
  };
}

function printedCount(printed: PrintedIcons, kind: CardIconKind): number {
  switch (kind) {
    case "acceleration":
    case "crisis":
    case "hazard":
      return printed.scheme[kind];
    case "amplify":
      return printed.amplify;
    case "boost":
      return printed.boost ?? 0;
    case "boostStar":
      return printed.boostStar ? 1 : 0;
    case "statStar":
      return printed.statStars.length > 0 ? 1 : 0;
    case "perPlayer":
      return printed.perPlayer.length > 0 ? 1 : 0;
  }
}

function printedIconsOf(card: AnyCard, face: CardFace): PrintedIcons {
  const flip = face.kind === "flipSide" && "flipSide" in card && card.flipSide ? card.flipSide : null;
  const schemeIcons = schemeIconsOf(card, face, flip);
  const count = (icon: "acceleration" | "crisis" | "hazard"): number => schemeIcons.filter((i) => i === icon).length;
  return {
    scheme: { acceleration: count("acceleration"), crisis: count("crisis"), hazard: count("hazard") },
    amplify: (flip ? flip.amplifyIcons : card.amplifyIcons) ?? 0,
    boost: "boostIcons" in card ? card.boostIcons : null,
    boostStar: "starIcon" in card ? card.starIcon === true : false,
    statStars: statStarsOf(card, face, flip),
    perPlayer: perPlayerOf(card, face),
  };
}

type FlipFace = NonNullable<Extract<AnyCard, { readonly flipSide?: unknown }>["flipSide"]>;

function schemeIconsOf(card: AnyCard, face: CardFace, flip: FlipFace | null): readonly string[] {
  if (flip) return ("schemeIcons" in flip ? flip.schemeIcons : undefined) ?? [];
  switch (card.type) {
    case "side_scheme":
      return card.icons;
    case "main_scheme": {
      // Only a stage's B side is a scheme in play; its A side is the setup text.
      if (face.kind === "mainSchemeStage" && face.side === "A") return [];
      const stage = face.kind === "mainSchemeStage" ? card.stages[face.stageIndex] : card.stages[0];
      return stage?.icons ?? [];
    }
    case "hero_identity":
      return (face.kind === "alterEgo" ? card.alterEgo.schemeIcons : heroFaceOf(card, face).schemeIcons) ?? [];
    default:
      return card.schemeIcons ?? [];
  }
}

function statStarsOf(card: AnyCard, face: CardFace, flip: FlipFace | null): readonly StatStar[] {
  if (flip) return ("statStars" in flip ? flip.statStars : undefined) ?? [];
  switch (card.type) {
    case "hero_identity":
      return (face.kind === "alterEgo" ? card.alterEgo.statStars : heroFaceOf(card, face).statStars) ?? [];
    case "villain":
      return villainStageOf(card, face)?.statStars ?? [];
    default:
      return ("statStars" in card ? card.statStars : undefined) ?? [];
  }
}

function perPlayerOf(card: AnyCard, face: CardFace): readonly PerPlayerValue[] {
  const scaled = (field: PerPlayerField, value: ScalingValue | undefined): readonly PerPlayerValue[] =>
    value && value.perPlayer > 0 ? [{ field, rate: value.perPlayer, base: value.base }] : [];
  switch (card.type) {
    case "side_scheme":
    case "player_side_scheme":
      return scaled("startingThreat", card.startingThreat);
    case "main_scheme": {
      if (face.kind === "mainSchemeStage" && face.side === "A") return [];
      const stage = face.kind === "mainSchemeStage" ? card.stages[face.stageIndex] : card.stages[0];
      if (!stage) return [];
      return [
        ...scaled("startingThreat", stage.startingThreat),
        ...scaled("targetThreat", stage.targetThreat),
        ...scaled("acceleration", stage.acceleration),
      ];
    }
    case "villain":
      return scaled("hp", villainStageOf(card, face)?.hp);
    case "minion":
      return card.hpPerPlayer ? [{ field: "hp", rate: card.hp, base: 0 }] : [];
    default:
      return [];
  }
}

function heroFaceOf(card: Extract<AnyCard, { readonly type: "hero_identity" }>, face: CardFace) {
  if (face.kind === "heroForm") return card.additionalHeroForms?.[face.index - 1] ?? card.hero;
  return card.hero;
}

function villainStageOf(card: Extract<AnyCard, { readonly type: "villain" }>, face: CardFace) {
  const side = face.kind === "villainStage" ? (card.sides[face.sideIndex] ?? card.sides[0]) : card.sides[0];
  return face.kind === "villainStage" ? (side?.stages[face.stageIndex] ?? side?.stages[0]) : side?.stages[0];
}
