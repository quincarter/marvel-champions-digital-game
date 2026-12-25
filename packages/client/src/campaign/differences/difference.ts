/**
 * "What's different in this mission" (#1681): what one scenario does that a normal one-off game does not, shown on the
 * campaign Briefing and at the top of the Mission guide. Data only: `view/mission-differences-model.ts` picks what is
 * true for this run, and nothing here is ever read by a rule. A box writes its points in `differences/<campaignId>.ts`,
 * by campaign node.
 *
 * A point says only what a card, a campaign instruction or a rulebook page says, in words that hold at every player
 * count, and never promises how a game will go. Keep each scenario to 5 shown points at most.
 */
import type { BattleBeat } from "../battle/battle-story.js";

export interface Bilingual {
  readonly en: string;
  readonly es: string;
}

/** Which run a point or a sentence is true for. Every field given must hold. */
export interface DifferenceGate {
  /**
   * The campaign log, as a battle beat reads it (`BattleBeat.when`); a list holds only when each of them does. Never true
   * in a one-off game, which has no log.
   */
  readonly when?: BattleBeat["when"];
  /** Expert mode: the villain's own (`PlayModes.expert`). */
  readonly expert?: boolean;
  /** The Expert Campaign modifier (`CampaignModeRef.expertCampaign`), independent of `expert`. */
  readonly expertCampaign?: boolean;
  /** The Balanced house rule. */
  readonly balanced?: boolean;
  /** One of the house rule's optional toggles, by its campaign's own id, is on, or (`withoutToggle`) is not. */
  readonly toggle?: string;
  readonly withoutToggle?: string;
  readonly seatsAtLeast?: number;
  /** The villain picked for a scenario that lets one be picked, by its encounter set (`BattleBeat.villain`). */
  readonly villain?: string;
  /**
   * One of the campaign's in-game instructions is part of this game, by its id: what an earlier scenario left for this
   * one, where the log's own fields don't say so.
   */
  readonly instruction?: string;
}

/** A sentence added to a point when its own gate holds. */
export interface DifferenceSentence extends DifferenceGate, Bilingual {
  /** About the campaign (its log, setup, units, winning or losing the run): left out of a one-off game. */
  readonly campaign?: true;
}

export interface MissionDifference extends DifferenceGate {
  /** Unique in its box. */
  readonly id: string;
  /** "scenario": comes from the scenario's own cards, so a one-off game shows it too. "campaign": the run only. */
  readonly from: "scenario" | "campaign";
  readonly title: Bilingual;
  /**
   * The point's own words. `{victoryCount}` is the count the scenario asks to win for the modes played
   * (`Scenario.victoryCondition`).
   */
  readonly text: Bilingual;
  /** The rulebook page, as "MC16 p. 8". Left out where only the point's cards say it, and no page does. */
  readonly page?: string;
  /**
   * Every card the point speaks of or takes a fact from, in any of its sentences, named or not. Each one's text and numbers
   * are fingerprinted in `fingerprints/<campaignId>.json`, so a changed card fails `fingerprints.test.ts`, which says how
   * to refresh the file once the point has been read again.
   */
  readonly cards?: readonly string[];
  /** Sentences after `text`, each only where it is true. */
  readonly add?: readonly DifferenceSentence[];
  /** The sentences are shown as a bullet list under `text`, not run on after it. */
  readonly list?: true;
  /** `text` only leads into the sentences: with none of them true, the point is not shown. */
  readonly onlyWithAdd?: true;
}

/** A box's points by campaign node id. */
export type MissionDifferences = Readonly<Record<string, readonly MissionDifference[]>>;
