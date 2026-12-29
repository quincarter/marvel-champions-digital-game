/**
 * The villain phase recap told as a list (#659): three figures on top (you, threat, villain, each now / max) and one
 * line for each thing that happened, with a picture and a numbered chip. Pure: everything comes from the same
 * `VillainRecap` the grid draws (`view/villain-recap.ts`), so the two views cannot tell different stories.
 *
 * Nothing the grid says is dropped. An entry's sum and boost cards sit under its line, each of its effects and
 * answers is a line of its own in the log's words, and the grid's other "what changed" tiles are the `facts` line.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { t, tPlural } from "../i18n/translate.js";
import { cardName, shortSeatName } from "./names.js";
import type { RecapChange, RecapEntry, RecapTold, VillainRecap } from "./villain-recap.js";
import { recapTypeWordOf, tileFigures } from "./villain-recap-tile.js";

export type RecapChipTone = "damage" | "heal" | "threat" | "quiet";

export interface RecapChip {
  /** Always signed or a word, so the tone is never the only thing that says which way it went. */
  readonly text: string;
  readonly tone: RecapChipTone;
}

/** What a line's picture is: a card, the facedown cards dealt, the first player token, or nothing. */
export type RecapPicture =
  | { readonly kind: "card"; readonly instanceId: InstanceId; readonly face?: CardFace }
  | { readonly kind: "dealt"; readonly playerIds: readonly PlayerId[] }
  | { readonly kind: "token" }
  | { readonly kind: "none" };

export interface RecapLine {
  readonly key: string;
  readonly picture: RecapPicture;
  readonly text: string;
  /** Small words under it: the sum, who a card was revealed for. */
  readonly detail: readonly string[];
  readonly boostInstanceIds: readonly InstanceId[];
  readonly chip: RecapChip | null;
  /** Whose line it is, in a game of more than one hero; null otherwise. */
  readonly seat: { readonly name: string; readonly isViewer: boolean } | null;
  /** An effect or an answer of the line above it. */
  readonly under: boolean;
}

export interface RecapFigure {
  readonly kind: "hp" | "threat" | "villain";
  readonly label: string;
  readonly value: number;
  readonly max: number | null;
  /** "was 7" or "NO DAMAGE"; null when there is nothing to add. */
  readonly note: string | null;
}

export interface RecapList {
  readonly title: string;
  readonly figures: readonly RecapFigure[];
  /** The grid's other tiles, each as a few words: an ally, another scheme, the encounter deck. */
  readonly facts: readonly string[];
  readonly lines: readonly RecapLine[];
}

/** What a list needs beyond the recap: who the heroes are called, and what the types of card are. */
export interface RecapListWords {
  readonly playerCount: number;
  /** A hero's short name, or an ally's name, for a line's words. */
  readonly seatName: (playerId: PlayerId) => string;
  readonly cardName: (instanceId: InstanceId) => string;
  readonly typeWord: (cardType: string) => string | null;
  readonly viewer: PlayerId | null;
}

/** The words for `game`'s heroes and cards as `viewer` reads them. */
export function recapListWordsOf(game: GameState, viewer: PlayerId | null): RecapListWords {
  return {
    viewer,
    playerCount: game.players.length,
    seatName: (playerId) => shortSeatName(game, playerId, null),
    cardName: (instanceId) => cardName(game, instanceId),
    typeWord: recapTypeWordOf,
  };
}

const signed = (n: number, sign: "+" | "-"): string => (n === 0 ? "0" : `${sign}${n}`);

function chipOfChange(told: RecapTold): RecapChip | null {
  const change = told.change;
  if (!change) return null;
  switch (change.kind) {
    case "damage":
      return { text: signed(change.amount, "-"), tone: "damage" };
    case "heal":
      return { text: signed(change.amount, "+"), tone: "heal" };
    case "threat":
      return { text: signed(change.amount, "+"), tone: "threat" };
    case "threatRemoved":
      return { text: signed(change.amount, "-"), tone: "heal" };
  }
}

const figureNote = (change: RecapChange): string | null =>
  change.note ??
  (change.from !== null && change.from !== change.to ? t("villainRecap.list.was", { from: change.from }) : null);

function figuresOf(recap: VillainRecap, words: RecapListWords): { figures: RecapFigure[]; rest: RecapChange[] } {
  const figures: RecapFigure[] = [];
  const rest: RecapChange[] = [];
  let threat: RecapFigure | null = null;
  for (const change of recap.changes) {
    if (change.kind === "hp" && change.to !== null && change.playerId !== null) {
      figures.push({
        kind: "hp",
        label: change.playerId === words.viewer ? t("villainRecap.list.you") : words.seatName(change.playerId),
        value: change.to,
        max: change.max,
        note: figureNote(change),
      });
    } else if (change.kind === "threat" && !threat && change.to !== null) {
      // The first threat tile is the central main scheme's.
      threat = {
        kind: "threat",
        label: t("villainRecap.list.threat"),
        value: change.to,
        max: change.max,
        note: figureNote(change),
      };
    } else if (change.kind !== "firstPlayer") rest.push(change);
  }
  if (threat) figures.push(threat);
  if (recap.villain) {
    const { name, hp, max } = recap.villain;
    figures.push({ kind: "villain", label: name, value: hp, max, note: null });
  }
  return { figures, rest };
}

function factOf(change: RecapChange): string {
  const figures = change.text ?? [tileFigures(change), change.max === null ? "" : `/ ${change.max}`].join(" ").trim();
  const said = `${change.label} ${figures}`;
  return change.note ? `${said}, ${change.note}` : said;
}

/** The entry's own line: what happened, in as few words as say it, and the number that moved. */
function headOf(
  entry: RecapEntry,
  step: number,
  words: RecapListWords,
): {
  readonly text: string;
  readonly chip: RecapChip | null;
  readonly detail: readonly string[];
  /** The line says who defended, so the log's own sentence for it is not a second line. */
  readonly saysDefender?: true;
} {
  const detail = entry.detail ? [entry.detail] : [];
  const outcome = entry.outcome;
  if (outcome?.kind === "threat") {
    return {
      text: t("villainRecap.list.grew", { scheme: outcome.schemeName }),
      chip: { text: signed(outcome.threat, "+"), tone: "threat" },
      detail,
    };
  }
  if (outcome?.kind === "scheme") {
    return {
      text: t("villainRecap.list.schemed", { enemy: outcome.enemyName }),
      chip: { text: signed(outcome.threat, "+"), tone: outcome.threat > 0 ? "threat" : "quiet" },
      detail,
    };
  }
  if (outcome?.kind === "attack") {
    const enemy = outcome.enemyName;
    const mine = outcome.attackedPlayerId === words.viewer;
    const who = words.seatName(outcome.attackedPlayerId);
    const chip: RecapChip = outcome.taken
      ? { text: signed(outcome.taken, "-"), tone: "damage" }
      : { text: "0", tone: "quiet" };
    if (outcome.allyId || outcome.defeatedId) {
      const ally = words.cardName((outcome.defeatedId ?? outcome.allyId)!);
      // The chip is the attack's whole damage; who it went on is said, so it is not read as the player's.
      const rest = (outcome.taken ?? 0) - outcome.allyTaken;
      const took = [
        ...detail,
        ...(outcome.allyTaken > 0 ? [t("villainRecap.list.took", { who: ally, amount: outcome.allyTaken })] : []),
        ...(rest > 0
          ? [
              mine
                ? t("villainRecap.list.youTook", { amount: rest })
                : t("villainRecap.list.took", { who, amount: rest }),
            ]
          : []),
      ];
      return outcome.defeatedId
        ? { text: t("villainRecap.list.defeated", { enemy, ally }), chip, detail: took }
        : { text: t("villainRecap.list.blocked", { ally, enemy }), chip, detail: took, saysDefender: true };
    }
    if (outcome.taken) {
      const text = mine ? t("villainRecap.list.hitYou", { enemy }) : t("villainRecap.list.hit", { enemy, who });
      return outcome.heroDefended && mine
        ? { text, chip, detail: [...detail, t("villainRecap.list.defendedBy")], saysDefender: true }
        : { text, chip, detail };
    }
    if (outcome.heroDefended && mine) {
      return { text: t("villainRecap.list.youDefended", { enemy }), chip, detail, saysDefender: true };
    }
    const text = mine ? t("villainRecap.list.attackedYou", { enemy }) : t("villainRecap.list.attacked", { enemy, who });
    return { text, chip, detail };
  }
  // A card revealed in step 4: "You revealed …", with its type under it.
  if (step === 4 && entry.kind === "card" && entry.seat) {
    const card = entry.headline;
    const text = entry.seatIsViewer
      ? t("villainRecap.list.youRevealed", { card })
      : t("villainRecap.list.revealed", { who: entry.seat, card });
    const type = entry.cardType ? words.typeWord(entry.cardType) : null;
    return { text, chip: null, detail: type ? [type, ...detail] : detail };
  }
  // A one-hero game: "1 card each" has nobody else to mean.
  if (entry.dealtNow && words.playerCount === 1) {
    const count = entry.dealt.length;
    const text = entry.dealt[0]!.isViewer
      ? tPlural("villainRecap.list.youWereDealt", count)
      : tPlural("villainRecap.list.wasDealt", count, { who: words.seatName(entry.dealt[0]!.playerId) });
    return { text, chip: null, detail };
  }
  return { text: entry.headline, chip: null, detail };
}

function pictureOf(entry: RecapEntry, step: number): RecapPicture {
  if (entry.cardInstanceId) {
    return {
      kind: "card",
      instanceId: entry.cardInstanceId,
      ...(entry.cardFace ? { face: entry.cardFace } : {}),
    };
  }
  if (entry.dealt.length > 0) return { kind: "dealt", playerIds: entry.dealt.map((card) => card.playerId) };
  return step === 5 ? { kind: "token" } : { kind: "none" };
}

const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function recapListOf(recap: VillainRecap, words: RecapListWords): RecapList {
  const many = words.playerCount > 1;
  const seatOf = (name: string | null, isViewer: boolean): RecapLine["seat"] =>
    many && name ? { name, isViewer } : null;
  const lines: RecapLine[] = [];
  for (const column of recap.columns) {
    column.entries.forEach((entry, at) => {
      if (entry.tokenStayed) return;
      const key = `${column.number}:${at}`;
      const { saysDefender, ...head } = headOf(entry, column.number, words);
      const picture = pictureOf(entry, column.number);
      lines.push({
        key,
        picture,
        ...head,
        text: sentence(head.text),
        boostInstanceIds: entry.boostInstanceIds,
        seat: seatOf(entry.seat, entry.seatIsViewer),
        under: false,
      });
      entry.told.forEach((told, i) => {
        if (saysDefender && told.defends) return;
        lines.push({
          key: `${key}:${i}`,
          picture: told.subject ? { kind: "card", instanceId: told.subject } : picture,
          text: sentence(told.text),
          detail: [],
          boostInstanceIds: [],
          chip: chipOfChange(told),
          seat: told.response ? seatOf(told.response.seat, told.response.isViewer) : null,
          under: true,
        });
      });
    });
  }
  const { figures, rest } = figuresOf(recap, words);
  return {
    title: recap.villain
      ? t("villainRecap.list.title", { villain: recap.villain.name })
      : t("villainRecap.list.titleNoVillain", { round: recap.round }),
    figures,
    facts: rest.map(factOf),
    lines,
  };
}
