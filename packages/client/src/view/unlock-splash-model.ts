/**
 * The unlock splash (#1524): what finishing a campaign box opened, for the splash the Finale's "Show what I unlocked"
 * plays and the Saga plays on its next visit when it was never seen. The next box (or boxes) whose seal breaks, every
 * hero of the waves it opens (the box's own cast open, the wave's other heroes as locked silhouettes with what opens
 * them), and every scenario those boxes hold.
 *
 * Pure: it reads only the unlock path (`progression/unlocks.ts`) and the `Unlocks` it is given. The page draws this and
 * decides nothing.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import {
  POINTS,
  UNLOCK_CAMPAIGNS,
  UNLOCK_HEROES,
  UNLOCK_WAVES,
  boxScenarioIds,
  localName,
  scenarioNameOf,
  type UnlockWave,
  type Unlocks,
} from "../progression/unlocks.js";

export interface UnlockSplashBox {
  readonly campaignId: string;
  /** The box's name in the player's language. */
  readonly name: string;
  /** Its Saga volume number. */
  readonly volume: number;
}

export interface UnlockSplashHero {
  readonly identityCardId: string;
  readonly name: string;
  /** Seated now: the box's own cast, or a hero whose villain was already beaten. */
  readonly open: boolean;
  /** What opens a hero still locked ("Beat Rhino"); null for an open one. */
  readonly hint: string | null;
}

export interface UnlockSplashScenario {
  readonly scenarioId: string;
  readonly name: string;
}

export interface UnlockSplash {
  /** The box whose win opened all this. */
  readonly finishedCampaignId: string;
  /** The campaign boxes whose seal breaks, the main one first: "Continue to" goes to the first. */
  readonly boxes: readonly UnlockSplashBox[];
  readonly heroes: readonly UnlockSplashHero[];
  readonly scenarios: readonly UnlockSplashScenario[];
  /** The finished box's Expert campaign opened with this win (false when it already was). */
  readonly expertOpened: boolean;
  /** Champion points the win paid; 0 when they are not news (a replayed win, or points off). */
  readonly points: number;
}

/** The waves a campaign win opens, in release order: Agents of S.H.I.E.L.D. opens two. */
export const wavesOpenedBy = (campaignId: string): readonly UnlockWave[] =>
  UNLOCK_WAVES.filter((wave) => wave.gate?.kind === "campaignWin" && wave.gate.campaignId === campaignId);

/** Whether finishing `campaignId` opens anything a splash can show. A box at the end of the path opens nothing. */
export const campaignOpensWaves = (campaignId: string): boolean => wavesOpenedBy(campaignId).length > 0;

/** Whether a win opens anything at all: not with everything open, nor under Free picks, where only the switches do. */
export const winsUnlock = (unlocks: Unlocks): boolean => !unlocks.everything && !unlocks.switchesDecide;

export interface UnlockSplashInput {
  readonly finishedCampaignId: string;
  readonly unlocks: Unlocks;
  /** The run was won on Expert, or the box's Expert campaign was already open: nothing new there. */
  readonly expertAlreadyOpen: boolean;
  /** The run was an Expert campaign (its points add the Expert bonus). */
  readonly expertRun: boolean;
  /** This is the first time the splash is shown for this box: its points are news only then. */
  readonly firstShowing: boolean;
  readonly lang?: CardLanguage;
}

/**
 * The splash for finishing `finishedCampaignId`, or null where it opens nothing (the last box, a custom pack's
 * campaign), the win did not count for progress (an adjusted run, a copy this device never played in), or everything is
 * already open (the setting, or `?unlock=all`), or Free picks is on, where nothing was unlocked by the win.
 */
export function unlockSplashOf(input: UnlockSplashInput): UnlockSplash | null {
  const { unlocks } = input;
  const lang = input.lang ?? artLanguageNow();
  const waves = wavesOpenedBy(input.finishedCampaignId);
  // A win that earned nothing (an adjusted run, a copy this device never played in) opened nothing either.
  if (
    waves.length === 0 ||
    !winsUnlock(unlocks) ||
    !unlocks.progress.wonCampaignIds.includes(input.finishedCampaignId)
  ) {
    return null;
  }
  const boxIds = waves.flatMap((wave) => (wave.campaignId ? [wave.campaignId, ...(wave.alsoCampaignIds ?? [])] : []));
  const boxes = boxIds.flatMap((id) => {
    const box = UNLOCK_CAMPAIGNS.find((c) => c.campaignId === id);
    return box ? [{ campaignId: id, name: localName(box.name, lang), volume: box.volume }] : [];
  });
  const heroIds = waves.flatMap((wave) => [
    ...(wave.starterHeroIds === "all" ? [] : wave.starterHeroIds),
    ...wave.heroRewards.map((reward) => reward.identityCardId),
  ]);
  const heroes = [...new Set(heroIds)].flatMap((id) => {
    const hero = UNLOCK_HEROES.find((h) => h.identityCardId === id);
    if (!hero) return [];
    const open = unlocks.heroLock(id, lang) === null;
    return [{ identityCardId: id, name: hero.name, open, hint: open ? null : unlocks.heroHint(id, lang) }];
  });
  // The box's own cast first, then the open heroes, then the locked ones, each in release order.
  const cast = new Set(waves.flatMap((wave) => (wave.starterHeroIds === "all" ? [] : wave.starterHeroIds)));
  const rank = (hero: UnlockSplashHero): number => (cast.has(hero.identityCardId) ? 0 : hero.open ? 1 : 2);
  const ordered = heroes
    .map((hero, index) => ({ hero, index }))
    .sort((a, b) => rank(a.hero) - rank(b.hero) || a.index - b.index);
  const scenarios = boxIds.flatMap((id) =>
    boxScenarioIds(id).map((scenarioId) => ({ scenarioId, name: scenarioNameOf(scenarioId) })),
  );
  const points = input.firstShowing ? POINTS.campaign + (input.expertRun ? POINTS.expertCampaign : 0) : 0;
  return {
    finishedCampaignId: input.finishedCampaignId,
    boxes,
    heroes: ordered.map((entry) => entry.hero),
    scenarios,
    expertOpened: !input.expertAlreadyOpen,
    points,
  };
}
