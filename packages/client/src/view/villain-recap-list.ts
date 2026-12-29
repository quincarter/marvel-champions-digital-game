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
import { shownCardName } from "./log-lines.js";
import { shortSeatName } from "./names.js";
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
  /** With more than one villain the list is no single villain's turn. */
  readonly villainCount: number;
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
    villainCount: game.villains.length,
    seatName: (playerId) => shortSeatName(game, playerId, null),
    cardName: (instanceId) => shownCardName(game, instanceId),
    typeWord: recapTypeWordOf,
  };
}

const signed = (n: number, sign: "+" | "-"): string => (n === 0 ? "0" : `${sign}${n}`);

function chipOfChange(told: Pick<RecapEntry, "change"> | RecapTold): RecapChip | null {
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

/** What an entry's own line says, so the log's line for it is not said again under it. */
type Said = NonNullable<RecapTold["says"]>;

interface Head {
  readonly text: string;
  readonly chip: RecapChip | null;
  readonly detail: readonly string[];
  readonly says?: readonly Said[];
}

type Attack = Extract<NonNullable<RecapEntry["outcome"]>, { kind: "attack" }>;

/**
 * An attack by who it landed on and who defended. "Blocked" is only for a defender: a character merely hit, an ally the
 * attack was against included, was attacked.
 */
function attackHead(outcome: Attack, detail: readonly string[], words: RecapListWords): Head {
  const enemy = outcome.enemyName;
  const { defender, targetPlayerId, attackedPlayerId, taken } = outcome;
  const target =
    targetPlayerId === null ? (outcome.targetName ?? words.cardName(outcome.targetId)) : words.seatName(targetPlayerId);
  const mine = targetPlayerId !== null && targetPlayerId === words.viewer;
  // Damage dealt as shares is on the lines under this one: this line claims neither a number nor that none landed.
  const chip: RecapChip | null = outcome.shared
    ? null
    : taken
      ? { text: signed(taken, "-"), tone: "damage" }
      : { text: "0", tone: "quiet" };
  // Damage on anyone but the viewer's own hero names who took it, so the chip is not read as the player's.
  const took =
    taken && targetPlayerId === null
      ? [...detail, t("villainRecap.list.took", { who: target, amount: taken })]
      : detail;

  if (defender?.ally && !outcome.shared) {
    const ally = outcome.defenderName ?? words.cardName(defender.instanceId);
    const says: readonly Said[] = ["defender"];
    if (outcome.defeatedId === defender.instanceId) {
      return { text: t("villainRecap.list.defeated", { enemy, ally }), chip, detail: took, says: [...says, "defeat"] };
    }
    return { text: t("villainRecap.list.blocked", { ally, enemy }), chip, detail: took, says };
  }
  if (outcome.defeatedId) {
    const text = t("villainRecap.list.defeated", { enemy, ally: target });
    return { text, chip, detail: took, says: ["defeat"] };
  }

  // A hero who defended: their own attack, or one against another player, which lands on them instead.
  const other = defender?.playerId != null && defender.playerId !== attackedPlayerId;
  const defended: string[] = [];
  if (defender?.playerId != null) {
    const who = words.seatName(defender.playerId);
    const whom = words.seatName(attackedPlayerId);
    if (other) {
      defended.push(
        defender.playerId === words.viewer
          ? t("villainRecap.list.youDefendedFor", { who: whom })
          : attackedPlayerId === words.viewer
            ? t("villainRecap.list.defendedForYou", { who })
            : t("villainRecap.list.defendedFor", { who, other: whom }),
      );
    } else if (taken) {
      defended.push(
        defender.playerId === words.viewer
          ? t("villainRecap.list.defendedBy")
          : t("villainRecap.list.heroDefended", { who }),
      );
    }
  }
  const says: readonly Said[] = defender ? ["defender"] : [];
  if (!taken && !outcome.shared && defender?.playerId != null) {
    const text = mine
      ? t("villainRecap.list.youDefended", { enemy })
      : t("villainRecap.list.blocked", { ally: target, enemy });
    return { text, chip, detail: [...took, ...defended], says };
  }
  const text = mine
    ? t(taken ? "villainRecap.list.hitYou" : "villainRecap.list.attackedYou", { enemy })
    : t(taken ? "villainRecap.list.hit" : "villainRecap.list.attacked", { enemy, who: target });
  return { text, chip, detail: [...took, ...defended], says };
}

/** The entry's own line: what happened, in as few words as say it, and the number that moved. */
function headOf(entry: RecapEntry, step: number, words: RecapListWords): Head {
  const detail = [
    ...(entry.fromCard ? [t("villainRecap.list.fromCard", { card: entry.fromCard })] : []),
    ...(entry.detail ? [entry.detail] : []),
  ];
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
  if (outcome?.kind === "cancelled") {
    const enemy = outcome.enemyName;
    const mine = outcome.playerId === words.viewer;
    const who = words.seatName(outcome.playerId);
    const key = `villainRecap.list.${outcome.status}.${outcome.activation}` as const;
    return {
      text: mine ? t(`${key}You`, { enemy }) : t(key, { enemy, who }),
      chip: { text: "0", tone: "quiet" },
      detail,
      says: ["cancel"],
    };
  }
  if (outcome?.kind === "attack") return attackHead(outcome, detail, words);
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
  return { text: entry.headline, chip: chipOfChange(entry), detail };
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
      const { says, ...head } = headOf(entry, column.number, words);
      const picture = pictureOf(entry, column.number);
      lines.push({
        key,
        picture,
        ...head,
        text: sentence(head.text),
        boostInstanceIds: entry.boostInstanceIds,
        // An activation's label says whom it was against, so it is not read as who acted.
        seat:
          entry.kind === "activation" && entry.seat
            ? seatOf(
                entry.seatIsViewer
                  ? t("villainRecap.list.againstYou")
                  : t("villainRecap.list.against", { who: entry.seat }),
                entry.seatIsViewer,
              )
            : seatOf(entry.seat, entry.seatIsViewer),
        under: false,
      });
      entry.told.forEach((told, i) => {
        if (told.says && says?.includes(told.says)) return;
        lines.push({
          key: `${key}:${i}`,
          picture: told.subject ? { kind: "card", instanceId: told.subject } : picture,
          text: sentence(told.text),
          detail: told.detail ? [told.detail] : [],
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
    title:
      recap.villain && words.villainCount === 1
        ? t("villainRecap.list.title", { villain: recap.villain.name })
        : t("villainRecap.list.titleNoVillain", { round: recap.round }),
    figures,
    facts: rest.map(factOf),
    lines,
  };
}
