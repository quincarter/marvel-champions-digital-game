/**
 * What the game-over screen says, derived from the game.
 *
 * The design canvases (Screens - Desktop #12, Phone P11 / P17) put a story on
 * this screen — the final blow, the villain's standing, the rounds where it
 * turned — and note beside it "derived from the game log, no hidden information
 * used". This module is that derivation, and nothing on the screen is written
 * anywhere else: every sentence is built from the `GameRecord` the host folded
 * from the game's events, plus the final state. Where the record doesn't know
 * something (who a villain-phase threat step was "against", say), the sentence
 * says less rather than guessing.
 *
 * Plain data, no Phaser, so it is tested against real games.
 */

import {
  cardOf,
  controllerOf,
  getInstance,
  mainSchemeStage,
  mainSchemeStageOf,
  maxHitPoints,
  remainingHitPoints,
  scaleIn,
  sharedScheme,
  sharedVillain,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
  activeVillain,
} from "@mc/engine";
import type { GameRecord } from "../engine/game-record.js";
import type { SessionConfig } from "../engine/host.js";
import { describeCivilWar } from "./civil-war-label.js";
import type { CivilWarRandomizer } from "./civil-war-builder-model.js";
import { difficultyLabelOf } from "./difficulty-label.js";
import { foeWord } from "./foe-words.js";
import { hpFraction, hpNumber } from "./hp-format.js";
import { inspectModel } from "./inspect-model.js";
import { seatResultOf } from "./team-outcome.js";
import { cardName, playerName } from "./names.js";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural, type MessageKey, type Params, type PluralBase } from "../i18n/translate.js";
import { localizedNameOf } from "./card-names.js";
import { localizedFaceOf } from "./card-text.js";
import { unlockNameIn } from "../progression/unlock-names.js";
import { cardDisplayName, qualifiedHeroName } from "./hero-names.js";
import { cardWinName, mainSchemeStageName } from "./card-win-name.js";
import { competitiveGameOverOf, type CompetitiveGameOver } from "./competitive-game-over.js";

/**
 * The palette and the words a result is drawn in. `tie`: a competitive game (issue #883) this device's team neither won
 * nor lost (`seatResultOf`), drawn in a neutral palette and never told as a defeat.
 */
export type GameOverTone = "win" | "loss" | "tie";

export interface GameOverStat {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

/** A turning point, tagged with the round it happened in. */
export interface GameOverBeat {
  readonly round: number;
  readonly text: string;
}

export interface GameOverSeat {
  readonly name: string;
  readonly detail: string;
  readonly defeated: boolean;
  /** True for a seat that sat the scenario out (owner decision 66B): neither a defeat nor counted in the table. */
  readonly satOut: boolean;
}

export interface GameOverModel {
  readonly tone: GameOverTone;
  /** The small line over the headline: "The scheme succeeded", "Stage II cleared". */
  readonly kicker: string;
  readonly headline: string;
  /** "Round 6 · Standard · 1 hero". */
  readonly meta: string;
  /** One sentence for the phone layout, which has no room for the stat cards. */
  readonly summary: string;
  /**
   * What ended it. Null only if the record somehow holds no last event of the right kind. `cardInstanceId` is the card
   * to show beside it, when a card's own text ended the game (a loss's `GameOutcome` `"cardAbility"`, a win's
   * `GameRecord.wonBy`): the scene draws its scan
   * and opens Inspect on it, where the whole text is.
   */
  readonly finalBlow: {
    readonly title: string;
    readonly body: string;
    readonly cardInstanceId?: InstanceId;
  } | null;
  /**
   * When a card's own text ended the game, the cause in a few plain words: "Robert Kelly left play. Stalked by
   * Sabretooth ends the game." Null for every other outcome. The tall layout has no final blow box, so it prints this.
   */
  readonly cause: string | null;
  /** The desktop's three stat cards: the villain, threat, heroes down. */
  readonly stats: readonly GameOverStat[];
  /** The phone's three number boxes. */
  readonly quickStats: readonly { readonly label: string; readonly value: string }[];
  readonly beatsHeading: string;
  /** In round order, at most four, each traceable to a count in the record. */
  readonly beats: readonly GameOverBeat[];
  readonly seats: readonly GameOverSeat[];
  /** The seat that dealt the most damage, on a win — the phone's "Table MVP". */
  readonly mvp: { readonly name: string; readonly detail: string } | null;
  readonly villainInstanceId: InstanceId;
  /** A Civil War Competitive game (issue #883): the teams' leaders and heroes, which the scene draws in place of the villain's final blow and stats. Absent otherwise. */
  readonly competitive?: CompetitiveGameOver;
}

const ROMAN = ["I", "II", "III", "IV", "V"] as const;
const numeral = (index: number): string => ROMAN[index] ?? String(index + 1);
const sentenceCase = (text: string): string => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

/** The seat a card counts toward: its controller, or else its owner. Encounter cards count toward nobody. */
const seatOf = (state: GameState, id: InstanceId | null): PlayerId | null =>
  id ? (controllerOf(state, id) ?? getInstance(state, id)?.ownerId ?? null) : null;

/** The words and names this debrief is told in: the player's language, set once per model. */
interface Said {
  readonly lang: CardLanguage;
  say(key: MessageKey, params?: Params): string;
  plural(base: PluralBase, count: number, params?: Params): string;
  /** A card's name in the language, where the table has it; the English one otherwise (a scheme stage, an alter ego). */
  card(state: GameState, id: InstanceId): string;
  /** A card's printed name by its card id, in the language; null when the pool does not hold it. */
  cardById(state: GameState, cardId: string): string | null;
  /** A seat's hero as the table names it, in the language. */
  player(state: GameState, id: PlayerId): string;
}

function saidIn(lang: CardLanguage): Said {
  const local = (state: GameState, id: InstanceId, english: string): string => {
    if (lang === "en") return english;
    const card = cardOf(state, id);
    if (!card) return english;
    // The name table holds the names that differ for the deck builder; the text table holds every printed face's name
    // (a main scheme's first stage, a side scheme), so it fills in what the name table has no entry for.
    const name = localizedNameOf(card.id as string, lang) ?? localizedFaceOf(card.id as string, lang)?.n;
    if (!name) return english;
    if (card.type === "hero_identity") {
      return english === cardDisplayName(card) ? qualifiedHeroName(card, name) : english;
    }
    return english === card.name ? name : english;
  };
  return {
    lang,
    say: (key, params) => t(key, params, lang),
    plural: (base, count, params) => tPlural(base, count, params, lang),
    card: (state, id) => local(state, id, cardName(state, id)),
    cardById: (state, cardId) => {
      const card = state.cardPool[cardId];
      if (!card) return null;
      if (lang === "en") return card.name;
      return localizedNameOf(cardId, lang) ?? localizedFaceOf(cardId, lang)?.n ?? card.name;
    },
    player: (state, id) => {
      const player = state.players.find((seat) => seat.playerId === id);
      return player ? local(state, player.identity.instanceId, playerName(state, id)) : playerName(state, id);
    },
  };
}

/** "The players win the game.", and Light at the End's "the players escape and win the game." */
export const WINS = /\bplayers (?:escape and )?win the game\b/i;

/**
 * The sentence of a card's current text that says the players lose ("…MaGog wins again and the players lose the
 * game."), or with `win` the one that says they win.
 */
function endingSentenceOf(
  state: GameState,
  id: InstanceId,
  deps: EngineDeps,
  result: "lose" | "win" = "lose",
): string | null {
  const seat = state.players[0]?.playerId;
  if (!seat) return null;
  const text = inspectModel(state, id, null, seat, deps).rulesText;
  const sentences = text.split(/(?<=[.!?])\s+/);
  const says = result === "win" ? WINS : /\blose the game\b/i;
  return sentences.find((sentence) => says.test(sentence))?.trim() ?? null;
}

/**
 * A card's name as the table shows it. A main scheme is one instance walking its stage cards, so it is named by the
 * stage that is up ("The Injured Senator"), not by its first card.
 */
function shownName(state: GameState, id: InstanceId, said: Said): string {
  if (id === state.mainScheme.instanceId) return mainSchemeStage(state).name ?? said.card(state, id);
  return said.card(state, id);
}

/**
 * What the losing sentence counts, as it stands on the card now: "4 facedown cards under it", "10 ratings counters on
 * it", "12 threat on it". Read from the card's own state and offered only when the sentence names that very thing, so
 * the screen says the number the card reached rather than a threshold it would have to work out ("X is 3 more than the
 * number of players"). Null when the sentence counts something that is not on the card (two environments in play).
 */
function reachedOn(state: GameState, id: InstanceId, sentence: string, said: Said): string | null {
  const instance = getInstance(state, id);
  if (!instance) return null;
  if (/\bfacedown cards? under\b/i.test(sentence)) {
    const facedown = instance.tucked.filter((tucked) => getInstance(state, tucked)?.faceup === false).length;
    if (facedown > 0) return said.plural("gameOver.reached.facedown", facedown);
  }
  for (const [name, count] of Object.entries(instance.counters)) {
    if (count > 0 && sentence.toLowerCase().includes(`${name.toLowerCase()} counter`)) {
      return said.plural("gameOver.reached.counter", count, { name });
    }
  }
  if (/\bthreat\b/i.test(sentence) && instance.threat > 0) {
    return said.say("gameOver.reached.threat", { count: instance.threat });
  }
  return null;
}

/** What the losing sentence says happens, without its condition: "MaGog wins again and the players lose the game." */
function consequenceOf(sentence: string, said: Said): string {
  const clause = sentence.slice(sentence.lastIndexOf(", ") + 1).trim();
  // A card's own sentence is English card text; another language's debrief says the plain consequence instead.
  return said.lang === "en" && /\blose the game\b/i.test(clause)
    ? sentenceCase(clause)
    : said.say("gameOver.playersLose");
}

/**
 * The scheme a main scheme in play directly replaced, when a swap brought it in (`mainSchemeSwapped`), and the round of
 * that swap. Only the direct predecessor: a swapped-out card keeps its instance and can be swapped back in, so walking
 * further back could name the winner itself. A swapped-out card is titled by its first stage, the side it is set aside
 * on (`resolve/swap-main-scheme.ts`).
 */
function swapOrigin(
  state: GameState,
  record: GameRecord,
  schemeId: InstanceId,
): { readonly name: string; readonly round: number } | null {
  const swap = [...(record.schemeSwaps ?? [])].reverse().find((entry) => entry.incoming === schemeId);
  if (!swap) return null;
  const card = state.cardPool[swap.outgoingCardId];
  const first = card?.type === "main_scheme" ? card.stages[0] : undefined;
  const name = first?.name ?? card?.name;
  return name ? { name, round: swap.round } : null;
}

export function gameOverModel(
  state: GameState,
  record: GameRecord,
  config: SessionConfig | null,
  deps: EngineDeps,
  lang: CardLanguage = artLanguageNow(),
): GameOverModel {
  const said = saidIn(lang);
  const { say } = said;
  const outcome = state.outcome;
  /**
   * A conceded game is neither a win nor a defeat — the RRG has no concede rule at all, so calling it a loss would
   * import a meaning the game does not have (see `GameOutcome`). `tone` is the *palette* the scene draws in and it
   * only knows two, so a concession takes the non-win one; every line of copy below says conceded instead of
   * defeated, which is where the distinction actually shows.
   */
  const concededBy = outcome?.result === "conceded" ? outcome.byPlayerId : null;
  // A competitive game's tone is this device's team's result (`seatResultOf`): a tie is neither a win nor a loss.
  const seatResult = outcome ? seatResultOf(outcome, state.teams, config?.localSeats) : null;
  const tone: GameOverTone = seatResult === "win" ? "win" : seatResult === "tie" ? "tie" : "loss";
  // The villain with the active counter: with several villains, the one still standing last.
  const villainState = activeVillain(state);
  const avatar = said.card(state, villainState.instanceId);
  // God of Lies: the villain the table fights is Loki, God of Lies, the shared dial the Avatars' damage and shatter
  // counters land on; the Avatar in the villain slot is only the face of it (docs/phase7-wave9.md section 3.66). So the
  // debrief names Loki and his remaining hit points, never an Avatar's stage.
  const dial = sharedVillain(state);
  const lokiId = dial?.instanceId ?? null;
  const villain = dial && lokiId ? said.card(state, lokiId) : avatar;
  const stage = numeral(villainState.stageIndex);
  const foe = foeWord(cardOf(state, villainState.instanceId), { lower: true, lang });
  const round = state.round;

  // The scheme that won: with a main scheme per player (Protection Racket), the completed one, not always the first
  // seat's central scheme. Assumes no shared main scheme stays completed while the game goes on (the "alternatives"
  // branch of `completeMainScheme` could, but no shared-area scheme in the pool reaches it).
  const losingScheme =
    [state.mainScheme, ...(state.extraMainSchemes ?? [])].find((entry) => entry.completed) ?? state.mainScheme;
  const scheme = mainSchemeStageOf(state, losingScheme);
  const schemeCard = state.cardPool[losingScheme.cardId];
  const schemeName =
    schemeCard?.type === "main_scheme"
      ? mainSchemeStageName(schemeCard, losingScheme.stageIndex, lang)
      : said.card(state, losingScheme.instanceId);
  const schemeTarget = scaleIn(state, scheme.targetThreat, losingScheme.instanceId);
  const swappedFrom = swapOrigin(state, record, losingScheme.instanceId);

  const villainHp = hpNumber(
    dial && lokiId ? dial.remaining : (remainingHitPoints(state, villainState.instanceId, deps) ?? 0),
  );
  const standing =
    dial && lokiId
      ? say("gameOver.standing.dial", { villain, remaining: hpNumber(dial.remaining), hp: hpNumber(dial.hp) })
      : say("gameOver.standing.stage", { villain, stage, hp: villainHp });
  // A defeated Sinister Six villain is set aside undamaged, so his hit points alone say he stands.
  const villainStands =
    !dial?.defeated && !villainState.defeated && (remainingHitPoints(state, villainState.instanceId, deps) ?? 0) > 0;
  // The engine logs every win as `villainDefeated`. The record names the card when its own text won, even with the
  // active villain defeated too (Light at the End, won by the last villain's When Defeated). Any other win with the
  // villain still on his feet came from the scenario's own rules. Morlock Siege's ("If there are 3 villains under
  // Routed") is a defeat, as in the log and Past games: the last villain has just been defeated.
  const wonBy = outcome?.result === "win" ? record.wonBy : undefined;
  const scenarioWin =
    outcome?.result === "win" && outcome.reason === "villainDefeated" && (wonBy !== undefined || villainStands);
  const heroesDown = record.seats.filter((seat) => seat.defeatedInRound !== null);
  const firstDown = [...heroesDown].sort((a, b) => (a.defeatedInRound ?? 0) - (b.defeatedInRound ?? 0))[0];

  const difficulty = difficultyLabelOf(config ?? null, lang);
  const meta = [
    say("gameOver.meta.round", { round }),
    difficulty,
    said.plural("gameOver.meta.heroes", state.startingPlayerCount),
  ]
    .filter(Boolean)
    .join(" · ");

  let kicker: string;
  let headline: string;
  let summary: string;
  let finalBlow: GameOverModel["finalBlow"] = null;
  let cause: string | null = null;

  switch (outcome?.reason) {
    case "villainDefeated":
    case "allVillainsDefeated": {
      if (scenarioWin) {
        kicker = say("gameOver.kicker.scenarioWon");
        headline = say("gameOver.headline.playersWin");
        summary = say("gameOver.summary.scenarioWon", { round, standing });
        const card = wonBy ? state.cardPool[wonBy.cardId as keyof GameState["cardPool"]] : undefined;
        if (wonBy && card) {
          const source = cardWinName(card, wonBy.stageIndex, lang);
          // Any copy will do: it is only the scan, its text and what Inspect opens on.
          const shown = Object.values(state.instances).find((instance) => instance.cardId === card.id);
          // The card's own sentence is English card text, as for a loss below.
          const line = lang === "en" && shown ? endingSentenceOf(state, shown.instanceId, deps, "win") : null;
          const body = line ?? say("gameOver.blow.ownTextWon", { round });
          summary = villainStands
            ? say("gameOver.summary.cardEnded", { source, round, standing })
            : say("gameOver.summary.cardEndedOnly", { source, round });
          finalBlow = {
            title: say("gameOver.blow.endedTitle", { source }),
            body,
            ...(shown ? { cardInstanceId: shown.instanceId } : {}),
          };
          cause = say("gameOver.cause.body", { source, body });
        }
        break;
      }
      kicker = dial && lokiId ? say("gameOver.kicker.sharedFell") : say("gameOver.kicker.stageCleared", { stage });
      headline = say("gameOver.headline.defeated", { villain });
      summary = say("gameOver.summary.defeated", {
        villain,
        round,
        foe,
        damage: dial && lokiId ? dial.damage : record.damageToVillain,
      });
      const blow = record.lastVillainDamage;
      if (dial && lokiId) {
        // The last hit landed on an Avatar and moved the dial (or a shatter did): the record's blow names the Avatar, so
        // the line says what the table fought, the dial reaching 0.
        finalBlow = {
          title: say("gameOver.blow.dialTitle", { villain }),
          body: say("gameOver.blow.dialBody", { round }),
        };
      } else if (blow) {
        // The card the blow is credited to, as Your stats names it (`finalBlowCardId`): an event's "(attack)" names the
        // event, while the seat line below still comes from the hero who played it. A record from before the mark, or a
        // blow that is the source's own card, names the source as it stands (an identity by its face up).
        const sourceCardId = blow.sourceInstanceId ? getInstance(state, blow.sourceInstanceId)?.cardId : undefined;
        const through =
          blow.sourceCardId && blow.sourceCardId !== sourceCardId ? said.cardById(state, blow.sourceCardId) : null;
        const source = through ?? (blow.sourceInstanceId ? said.card(state, blow.sourceInstanceId) : null);
        const seat = seatOf(state, blow.sourceInstanceId);
        finalBlow = source
          ? {
              title: say("gameOver.blow.landedTitle", { source, amount: blow.amount }),
              body: seat
                ? say("gameOver.blow.finishedBy", { seat: said.player(state, seat), villain, round: blow.round })
                : say("gameOver.blow.finished", { villain, round: blow.round }),
            }
          : {
              title: say("gameOver.headline.defeated", { villain }),
              body: say("gameOver.blow.lastDamage", { amount: blow.amount, round: blow.round }),
            };
      }
      break;
    }
    case "playerConceded": {
      kicker = say("gameOver.kicker.conceded");
      headline = concededBy
        ? say("gameOver.headline.concededBy", { player: said.player(state, concededBy) })
        : say("gameOver.headline.tableConceded");
      summary = say("gameOver.summary.conceded", { round, standing });
      break;
    }
    case "allPlayersDefeated": {
      kicker = say("gameOver.kicker.allDown");
      headline = say("gameOver.headline.villainWins", { villain });
      summary = say("gameOver.summary.allDown", { round, standing });
      const last = record.lastEliminated;
      if (last) {
        finalBlow = {
          title: say("gameOver.blow.lastToFallTitle", { player: said.player(state, last.playerId) }),
          body: say("gameOver.blow.lastToFallBody", {
            round: last.round,
            villain,
            hp:
              dial && lokiId
                ? say("gameOver.hpOf", { remaining: hpNumber(dial.remaining), hp: hpNumber(dial.hp) })
                : villainHp,
          }),
        };
      }
      break;
    }
    // RRG 1.8 "Encounter Deck" (p. 17): "If there are no cards in both the encounter deck and the encounter discard
    // pile simultaneously … the players lose."
    case "encounterDeckExhausted": {
      kicker = say("gameOver.kicker.deckDry");
      headline = say("gameOver.headline.villainWins", { villain });
      summary = say("gameOver.summary.deckDry", { round, standing });
      break;
    }
    // A card's own text ended the game, and the engine always names that card (`GameOutcome.sourceInstanceId`): not a
    // scheme win, and no scheme threat or defeated hero is the cause. The final blow is that card, with a few words
    // on why; its whole text is one Inspect away.
    //  - Another card met its condition (`causeInstanceId`: Robert Kelly leaving play under "If Robert Kelly leaves
    //    play, the players lose the game."): that card is the event, the source is what ended it.
    //  - Otherwise the card's own count did (Operation Zero Tolerance's facedown cards, The Champion's ratings
    //    counters): the number it reached, then what its text says happens.
    //  - A condition that is not a count on the card (Symbiote environments in play): its sentence, whole.
    case "cardAbility": {
      const lost = outcome?.result === "loss" && outcome.reason === "cardAbility" ? outcome : null;
      // A game saved before the engine recorded the source on every such loss can still hold none.
      const sourceId: InstanceId | undefined = lost?.sourceInstanceId;
      const source = sourceId ? shownName(state, sourceId, said) : null;
      const tripper = lost?.causeInstanceId ? said.card(state, lost.causeInstanceId) : null;
      kicker = say("gameOver.kicker.cardEnded");
      headline = say("gameOver.headline.villainWins", { villain });
      summary = say("gameOver.summary.cardEnded", { source: source ?? say("gameOver.cardText"), round, standing });
      if (sourceId && source) {
        const line = endingSentenceOf(state, sourceId, deps);
        const reached = line ? reachedOn(state, sourceId, line, said) : null;
        const ended = say("gameOver.blow.endedTitle", { source });
        if (tripper) {
          finalBlow = {
            title: say("gameOver.blow.leftPlay", { card: tripper }),
            body: say("gameOver.blow.sourceEnds", { source }),
            cardInstanceId: sourceId,
          };
          cause = say("gameOver.cause.leftPlay", { card: tripper, source });
        } else if (line && reached) {
          const consequence = consequenceOf(line, said);
          const body = `${sentenceCase(reached)}. ${consequence}`;
          finalBlow = { title: ended, body, cardInstanceId: sourceId };
          cause = say("gameOver.cause.reached", { source, reached, consequence });
        } else {
          // The card's own sentence is English card text: another language gets the plain line, with the card a tap away.
          const body = (lang === "en" ? line : null) ?? say("gameOver.blow.ownText", { round });
          finalBlow = { title: ended, body, cardInstanceId: sourceId };
          cause = say("gameOver.cause.body", { source, body });
        }
        // Worlds Collide: the pod's shared threat reached its target, which is the shared scheme's own loss.
        const sharedLoss = sharedScheme(state);
        if (sharedLoss && sharedLoss.instanceId === sourceId) {
          const reached = say("gameOver.reached.sharedThreat", {
            threat: sharedLoss.threat,
            target: sharedLoss.target,
          });
          finalBlow = {
            title: ended,
            body: say("gameOver.blow.sharedBody", { reached }),
            cardInstanceId: sourceId,
          };
          cause = say("gameOver.cause.reached", { source, reached, consequence: say("gameOver.playersLose") });
        }
      }
      break;
    }
    default: {
      kicker = say("gameOver.kicker.schemeWon");
      headline = say("gameOver.headline.schemeWins");
      summary = say("gameOver.summary.schemeWon", { scheme: schemeName, target: schemeTarget, round });
      // Change of Venue swapped the scheme out mid-game: say so, or the loss names a scheme the table never started on.
      const replaced = swappedFrom
        ? say("gameOver.summary.replaced", { name: swappedFrom.name, round: swappedFrom.round })
        : "";
      summary += replaced;
      const last = record.lastThreat;
      if (last) {
        const source = last.sourceInstanceId ? said.card(state, last.sourceInstanceId) : null;
        const against = last.againstPlayerId ? said.player(state, last.againstPlayerId) : null;
        const body =
          source && against
            ? say("gameOver.blow.placedAgainst", { source, player: against })
            : source
              ? say("gameOver.blow.threatFrom", { amount: last.amount, source })
              : say("gameOver.blow.threatWent", { amount: last.amount, round: last.round });
        finalBlow = {
          title: say("gameOver.blow.schemeTitle", { scheme: schemeName, target: schemeTarget }),
          body: body + replaced,
        };
      }
      break;
    }
  }

  const stats: GameOverStat[] = [
    {
      label: villain,
      value:
        dial && lokiId
          ? dial.defeated
            ? say("gameOver.stat.defeated")
            : say("gameOver.stat.dialLeft", { remaining: hpNumber(dial.remaining), hp: hpNumber(dial.hp) })
          : tone === "win" && !villainStands
            ? say("gameOver.stat.stageCleared", { stage })
            : say("gameOver.stat.stageLeft", { stage, hp: villainHp }),
      note: say("gameOver.stat.damageTo", { damage: dial && lokiId ? dial.damage : record.damageToVillain, villain }),
    },
    {
      label: say("gameOver.stat.threatRemoved"),
      value: say("gameOver.stat.total", { count: record.threatRemoved }),
      note: say("gameOver.stat.placedAcross", {
        placed: record.threatPlaced,
        rounds: said.plural("gameOver.stat.rounds", round),
      }),
    },
    {
      label: say("gameOver.stat.heroesDown"),
      value: say("gameOver.stat.downOf", { down: heroesDown.length, total: state.startingPlayerCount }),
      note: firstDown
        ? say("gameOver.stat.defeatedInRound", {
            player: said.player(state, firstDown.playerId),
            round: firstDown.defeatedInRound ?? round,
          })
        : say("gameOver.stat.allStood"),
    },
  ];

  const quickStats =
    tone === "win"
      ? [
          { label: say("gameOver.quick.rounds"), value: String(round) },
          { label: say("gameOver.quick.damage"), value: String(record.damageToEnemies) },
          { label: say("gameOver.quick.koes"), value: String(heroesDown.length) },
        ]
      : [
          { label: say("gameOver.quick.rounds"), value: String(round) },
          { label: say("gameOver.quick.damage"), value: String(record.damageToEnemies) },
          { label: say("gameOver.quick.thwart"), value: String(record.threatRemoved) },
        ];

  const seats: GameOverSeat[] = record.seats.map((seat) => {
    const player = state.players.find((candidate) => candidate.playerId === seat.playerId);
    const played = said.plural("gameOver.seat.played", seat.cardsPlayed);
    const seatName = said.player(state, seat.playerId);
    if (seat.satOut || player?.sittingOut) {
      return { name: seatName, detail: say("gameOver.seat.satOut"), defeated: false, satOut: true };
    }
    if (seat.defeatedInRound !== null || !player) {
      return {
        name: seatName,
        detail: say("gameOver.seat.defeated", { round: seat.defeatedInRound ?? round, played }),
        defeated: true,
        satOut: false,
      };
    }
    const id = player.identity.instanceId;
    const hp = remainingHitPoints(state, id, deps);
    const max = maxHitPoints(state, id, deps);
    const health =
      hp !== undefined && max !== undefined
        ? `${say("gameOver.seat.health", { fraction: hpFraction(hp, max) })} · `
        : "";
    return { name: seatName, detail: `${health}${played}`, defeated: false, satOut: false };
  });

  const topDamage = [...record.seats].sort((a, b) => b.damage - a.damage)[0];
  const mvp =
    tone === "win" && topDamage && topDamage.damage > 0
      ? {
          name: said.player(state, topDamage.playerId),
          detail: say("gameOver.mvp.damage", { damage: topDamage.damage }),
        }
      : null;

  const competitive = competitiveGameOverOf(state, config, config?.localSeats);
  const base: GameOverModel = {
    tone,
    kicker,
    headline,
    meta,
    summary,
    finalBlow,
    cause,
    stats,
    quickStats,
    beatsHeading:
      concededBy || tone === "tie"
        ? say("gameOver.beats.howItWent")
        : tone === "win"
          ? say("gameOver.beats.howWon")
          : say("gameOver.beats.wentWrong"),
    beats: turningPoints(
      state,
      record,
      tone,
      avatar,
      outcome?.reason ?? null,
      lossLine(state, record, cause, finalBlow, said),
      lang,
    ),
    seats,
    mvp,
    villainInstanceId: lokiId ?? villainState.instanceId,
  };
  // The two teams' result in the competitive words: the villain's final blow, cause and turning points do not apply.
  return competitive
    ? {
        ...base,
        kicker: competitive.kicker,
        headline: competitive.headline,
        summary: competitive.summary,
        finalBlow: null,
        cause: null,
        // The phone's "Table MVP" row is a cooperative line; two teams have no one MVP, and it would sit under the buttons.
        mvp: null,
        beatsHeading: competitive.panel.heading,
        beats: [],
        competitive,
      }
    : base;
}

/**
 * What ended a lost game, as the last line under "Where it went wrong": the card's own cause for a card-caused loss,
 * the last hero to fall, the empty encounter deck. Null for a win, a concession and a scheme loss (the final blow and
 * the heaviest round already say it) and for a game saved before the engine recorded a cause.
 */
function lossLine(
  state: GameState,
  record: GameRecord,
  cause: string | null,
  finalBlow: GameOverModel["finalBlow"],
  said: Said,
): string | null {
  switch (state.outcome?.reason) {
    case "cardAbility":
      return cause ?? (finalBlow ? `${finalBlow.title}. ${finalBlow.body}` : null);
    case "allPlayersDefeated":
      return record.lastEliminated
        ? said.say("gameOver.loss.lastToFall", { player: said.player(state, record.lastEliminated.playerId) })
        : null;
    case "encounterDeckExhausted":
      return said.say("gameOver.loss.deckOut");
    default:
      return null;
  }
}

/**
 * The rounds worth a line, each one a count the record actually holds: Crisis
 * blocking removals, a hero falling, the villain advancing a stage, and the
 * single heaviest round for threat. Nothing is inferred beyond those counts.
 */
export function turningPoints(
  state: GameState,
  record: GameRecord,
  tone: GameOverTone,
  villain: string,
  reason: string | null = null,
  lead: string | null = null,
  lang: CardLanguage = artLanguageNow(),
): readonly GameOverBeat[] {
  const said = saidIn(lang);
  const beats: GameOverBeat[] = [];
  for (const entry of record.rounds) {
    if (entry.crisisBlocks > 0) {
      beats.push({
        round: entry.round,
        text: said.plural("gameOver.beat.crisis", entry.crisisBlocks),
      });
    }
    for (const playerId of entry.heroesDefeated) {
      beats.push({
        round: entry.round,
        text: said.say("gameOver.beat.defeated", { player: said.player(state, playerId) }),
      });
    }
    if (tone === "win" && entry.villainStageAdvanced) {
      beats.push({ round: entry.round, text: said.say("gameOver.beat.pushed", { villain }) });
    } else if (tone === "win" && entry.villainStageRevealed) {
      // Revealed by the villain's own scheme, not pushed by the players (Apocalypse).
      beats.push({ round: entry.round, text: said.say("gameOver.beat.moved", { villain }) });
    }
  }
  // The heaviest threat round explains a scheme loss only; under any other loss it reads as the cause and is not.
  const heaviest = [...record.rounds].sort((a, b) => b.threatPlaced - a.threatPlaced)[0];
  const schemeLoss = tone === "loss" && (reason === null || reason === "mainSchemeCompleted");
  if (heaviest && heaviest.threatPlaced > 0 && (tone === "win" || schemeLoss)) {
    beats.push({
      round: heaviest.round,
      text: said.say("gameOver.beat.heaviest", { placed: heaviest.threatPlaced, removed: heaviest.threatRemoved }),
    });
  }
  const rest = beats.sort((a, b) => a.round - b.round);
  // The reason the game ended closes the list, in the last round, after the rounds that led up to it: the rounds
  // read in order, never R3, R2, R3.
  if (tone === "loss" && lead) return [...rest.slice(0, 3), { round: state.round, text: lead }];
  return rest.slice(0, 4);
}

/** The news ribbon's phrases, in order: points earned, what a win opened, what is new in Extras. Empty when there is none. */
export function newsParts(
  news: { readonly points: number; readonly unlocked: readonly string[] } | null,
  extrasNews: number,
  lang: CardLanguage = artLanguageNow(),
): readonly string[] {
  return [
    news && news.points > 0 ? t("gameOver.news.points", { points: news.points }, lang) : null,
    news && news.unlocked.length > 0
      ? t("gameOver.news.unlocked", { names: news.unlocked.map((name) => unlockNameIn(name, lang)).join(", ") }, lang)
      : null,
    extrasNews > 0 ? tPlural("gameOver.news.extras", extrasNews, undefined, lang) : null,
  ].filter((part): part is string => part !== null);
}

/** What a rematch button does: the same config with a fresh shuffle, the same config and seed, or a re-rolled Random. */
export type RematchKind = "fresh" | "sameSeed" | "newRandom";

export interface RematchAction {
  readonly kind: RematchKind;
  readonly label: string;
  readonly primary: boolean;
}

/**
 * The rematch buttons for a standalone game. A Civil War game with its own picks (custom or random, blind or not) is
 * played again with the same picks: the stored config already holds the leader, stages, sets and the blind flag, so
 * "Play again" is that config with a new seed (docs/phase7-wave10-client.md section 9, owner answers 24A and 26A).
 * "New random scenario" is offered only when the game began as Random.
 */
export function rematchActionsOf(
  config: SessionConfig | null,
  lang: CardLanguage = artLanguageNow(),
): readonly RematchAction[] {
  const customCivilWar =
    config !== null && config.mainSchemeStageIds !== undefined && describeCivilWar(config) !== null;
  const actions: RematchAction[] = [
    {
      kind: "fresh",
      label: t(customCivilWar ? "gameOver.rematch.again" : "gameOver.rematch.runItBack", undefined, lang),
      primary: true,
    },
    { kind: "sameSeed", label: t("gameOver.rematch.sameSeed", undefined, lang), primary: false },
  ];
  if (config?.randomScenario) {
    actions.splice(1, 0, {
      kind: "newRandom",
      label: t("gameOver.rematch.newRandom", undefined, lang),
      primary: false,
    });
  }
  return actions;
}

/**
 * The config a rematch starts. "fresh" and "sameSeed" keep every pick; "newRandom" rolls a new leader, stage pair and
 * sets (the same number of sets, the same blind choice) and deals them with the following seed, as the builder does.
 * Falls back to the plain fresh shuffle if the roll is refused.
 */
export function rematchConfigOf(
  config: SessionConfig,
  kind: RematchKind,
  seed: number,
  randomizer: CivilWarRandomizer,
): SessionConfig {
  if (kind === "sameSeed") return config;
  if (kind === "fresh") return { ...config, seed };
  try {
    const picks = randomizer({ seed, modularCount: config.modularSetIds?.length ?? 4 });
    return {
      ...config,
      scenarioId: picks.leaderId,
      mainSchemeStageIds: picks.stageIds,
      modularSetIds: picks.modularSetIds,
      seed: seed + 1,
      randomScenario: true,
    };
  } catch {
    return { ...config, seed };
  }
}
