/**
 * What the Mission guide overlay (`scenes/mission-guide.ts`, issue #1678) shows, as plain data: the scenario's name, its
 * main schemes' setup sides, and the reader's sections (the guide's own first, then the box's whole rulebook). The words
 * of the guide are `view/mission-guide.ts`'s; this only finds them and words them for the reader. No Phaser here.
 */
import type { GmwBalancedToggleId } from "@mc/cards";
import type { AnyCard, PlayModes, Scenario } from "@mc/content";
import { campaignDefinitionOf } from "@mc/cards";
import type { CampaignDefinition, GameState, LogValue } from "@mc/engine";
import type { CardLanguage } from "../../art/card-language.js";
import { briefingLineIn } from "../../campaign/briefing-text.js";
import { villainIn } from "../../campaign/campaign-text.js";
import { campaignDefinitionIn, packCampaignEntryOf, storyOfPackCampaign } from "../../campaign/pack-campaigns.js";
import { scenarioIntroIn } from "../../campaign/scenario-intros.js";
import { storyFor } from "../../campaign/story.js";
import type { PackCampaignRef } from "../../engine/campaign-storage.js";
import type { BookSpec } from "../../content/books.js";
import { MISSION_PAGES, type MissionWay } from "../../content/mission-pages.js";
import { differencesBoxOf } from "../../campaign/differences/index.js";
import type { SessionConfig } from "../../engine/host.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import { t } from "../../i18n/translate.js";
import type { BookBlock, BookPage, BookSection } from "../../view/book-model.js";
import { cardTextDisplay, cardTextDisplayEs } from "../../view/card-text-display.js";
import { blindRevealOf } from "../../view/civil-war-blind.js";
import { localizedFaceTextOf } from "../../view/localized-face.js";
import { missionDifferencesOf, type ShownDifference } from "../../view/mission-differences-model.js";
import { missionGuideOf, missionNodeOf, type MissionScheme } from "../../view/mission-guide.js";
import { toldNotesOf, type ToldBattle } from "../../view/mission-told-model.js";
import type { ReaderPageModel } from "../../views/reader/mc-reader-page/mc-reader-page.types.js";
import { isOnlySection, readerPageModelOf, type ReaderModelInput } from "../extras-reader/page-model.js";

/** What opens the guide. */
export interface MissionGuideData {
  readonly scenarioId: string;
  /** The campaign being played; null for a scenario played on its own. */
  readonly campaignId: string | null;
  /** The issue being played. */
  readonly nodeId?: string;
  /** The modes the run plays it under. */
  readonly modes?: PlayModes;
  /** The Balanced house rule's optional toggles the run has on. */
  readonly toggles?: readonly GmwBalancedToggleId[];
  /**
   * The content packs the run or the game carries: its campaign, scenario and cards are read from these first, so a
   * guide never depends on what is installed now.
   */
  readonly packs?: readonly PackRuntime[];
  /**
   * The main scheme stages the running game uses, by printed id (Civil War picks one of four per stage number). Absent:
   * no game, or a blind one before its stage 2 turns up, so every candidate is listed.
   */
  readonly mainSchemeStageIds?: readonly string[];
  /** The campaign log's shared fields, for what depends on earlier issues (#1681). */
  readonly log?: Readonly<Record<string, LogValue>>;
  /** How many players the game is for. */
  readonly players?: number;
  /** The villain picked for the scenario, by its encounter set. */
  readonly villain?: string;
  /** The campaign instructions the game was composed with, by id. */
  readonly instructions?: readonly string[];
  /** How the running game is played, where it is not the usual way. */
  readonly way?: MissionWay;
  /** Opened over a running battle, so what it has told is listed. */
  readonly overBattle?: true;
  /** Opens on this section instead of the contents. */
  readonly section?: "differences";
  /** The battle line whose rule note opened it: the note stands over that section. */
  readonly note?: ToldBattle;
}

/**
 * "What's different in this mission" for what opened the guide (#1681). A game outside the box's own campaign (a one-off,
 * or a community campaign playing the scenario) gets only the points that come from the scenario's own cards.
 */
export function missionDifferencesIn(data: MissionGuideData): readonly ShownDifference[] {
  const { scenarioId, campaignId, nodeId, log, modes, players, toggles, villain, instructions } = data;
  const box = MISSION_PAGES.get(scenarioId)?.campaignId ?? differencesBoxOf(scenarioId);
  if (!box) return [];
  const definition = campaignDefinitionOf(box);
  const inCampaign = campaignId === box;
  const node = definition ? missionNodeOf(definition, scenarioId, inCampaign ? nodeId : undefined) : null;
  if (!node) return [];
  return missionDifferencesOf({
    campaignId: box,
    nodeId: node.id,
    scenarioId,
    inCampaign,
    ...(log ? { shared: log } : {}),
    ...(modes ? { modes } : {}),
    ...(players ? { seats: players } : {}),
    ...(villain ? { villain } : {}),
    ...(instructions ? { instructions } : {}),
    ...(toggles ? { toggles } : {}),
  });
}

/** The campaign's definition as this run plays it, or null without a campaign. */
export function missionCampaignOf({ campaignId, packs }: MissionGuideData): CampaignDefinition | null {
  if (!campaignId) return null;
  // Only a ref's packs are read.
  const run = packs ? { pack: { packs } as unknown as PackCampaignRef } : undefined;
  return campaignDefinitionIn(campaignId, run) ?? null;
}

/** The campaign issue's own words: a community campaign's, or a box's. */
function issueWordsOf(data: MissionGuideData, lang: CardLanguage): readonly (string | undefined)[] {
  const { campaignId, nodeId, packs } = data;
  const words: (string | undefined)[] = [];
  if (campaignId && nodeId) {
    const entry = packCampaignEntryOf(packs ?? [], campaignId) ?? packCampaignEntryOf(loadedPacks(), campaignId);
    if (entry) {
      // Only what the pack wrote: `storyOfPackCampaign` fills the rest with the screens' plain filler.
      const own = entry.campaign.story?.issues?.find((issue) => issue.nodeId === nodeId);
      const told = storyOfPackCampaign(entry.campaign, lang).issues.find((issue) => issue.nodeId === nodeId);
      if (told && own?.blurb) words.push(told.blurb);
      if (told && own?.briefing) words.push(told.briefing.text);
    } else {
      const told = storyFor(campaignId)?.issues.find((issue) => issue.nodeId === nodeId);
      if (told) {
        // A box's blurbs are English only; its briefing lines are translated.
        if (lang === "en") words.push(told.blurb);
        words.push(briefingLineIn(campaignId, nodeId, told.briefing, lang).text);
      }
    }
  }
  return words;
}

/** The story held for this mission: the campaign issue's own words, else the scenario's one-off intro. */
export function missionStoryOf(data: MissionGuideData, lang: CardLanguage): readonly BookBlock[] {
  const words = [...issueWordsOf(data, lang)];
  if (words.length === 0)
    for (const beat of scenarioIntroIn(data.scenarioId, lang)?.page.beats ?? [])
      words.push(beat.caption, ...beat.lines.map((line) => line.fallback ?? line.text));
  return [...new Set(words)].flatMap((text): readonly BookBlock[] => (text ? [{ kind: "paragraph", text }] : []));
}

/** The stage picks of the game on the table to narrow the guide to, or undefined to list every candidate. */
export function missionStageIdsOf(
  config: SessionConfig | null,
  game: GameState | null,
  scenario: Scenario | null,
): readonly string[] | undefined {
  // A Competitive team builds its scenario in secret for the other: the guide lists all, never what was picked.
  if (!config || config.competitive) return undefined;
  const reveal = blindRevealOf(config, game);
  if (reveal && !reveal.stage2Reached) return undefined;
  const picked = config.mainSchemeStageIds ?? scenario?.mainSchemeStages?.recommended;
  return picked?.length ? (picked as readonly string[]) : undefined;
}

/** The rulebook the guide offers: the one with the scenario's own pages. */
export const missionBookIdOf = (scenarioId: string): string | null => MISSION_PAGES.get(scenarioId)?.bookId ?? null;

/** The scenario the run's issue at `nodeId` plays, or null while none is picked or the node names no scenario. */
export function issueScenarioIdOf(definition: CampaignDefinition | null, nodeId: string | null): string | null {
  const scenario = definition?.graph.nodes.find((node) => node.id === nodeId)?.scenario;
  return scenario?.kind === "fixed" ? (scenario.scenarioId as string) : null;
}

/** The pane a narrow screen opens on and goes back to. */
export type MissionPane = "toc" | "text";

/**
 * The pane a narrow screen shows: the text at once when it is the guide's only section, since a contents list of one
 * row reads as an empty page. Not while the rulebook loads, whose pages may join the list.
 */
export const missionPaneOf = (
  chosen: MissionPane,
  sections: readonly BookSection[] | null,
  loading: boolean,
): MissionPane => (isOnlySection(sections, loading) ? "text" : chosen);

/** The scenario's name in the player's language (the villain table's, where it has one). */
export const missionTitleOf = (scenario: Scenario | null, lang: CardLanguage): string =>
  scenario ? villainIn(scenario.name, lang) : t("missionGuide.title");

/** Every main scheme of the scenario with something on its setup side (1A, 2A), in the card language. */
export function missionSchemesOf(
  scenario: Scenario | null,
  cardOf: (id: string) => AnyCard | undefined,
  lang: CardLanguage,
  stageIds?: readonly string[],
): readonly MissionScheme[] {
  if (!scenario) return [];
  const ids = new Set<string>([
    // God of Lies' Worlds Collide, in a game area of its own: its setup is resolved first (MC55 p. 10).
    ...(scenario.neutralCards ? [scenario.neutralCards.mainSchemeCardId as string] : []),
    scenario.mainSchemeCardId as string,
    ...((scenario.mainSchemeChoice?.cardIds ?? []) as readonly string[]),
  ]);
  const schemes = [...ids].flatMap((id) => {
    const card = cardOf(id);
    if (card?.type !== "main_scheme") return [];
    return card.stages.flatMap((stage, stageIndex): readonly MissionScheme[] => {
      if (stageIds && stage.printedCardId && !stageIds.includes(stage.printedCardId as string)) return [];
      const english = stage.aSide.text.current;
      if (english.trim() === "") return [];
      const local = localizedFaceTextOf(card, { kind: "mainSchemeStage", stageIndex, side: "A" }, lang);
      return [
        {
          name: local?.named.n ?? stage.name ?? card.name,
          text: local?.text ? cardTextDisplayEs(local.text) : cardTextDisplay(english),
          ...(lang !== "en" && !local?.text ? { englishOnly: true as const } : {}),
        },
      ];
    });
  });
  // Protection Racket's five schemes print one setup side: said once, under all their names.
  const byText = new Map<string, { readonly names: string[]; readonly scheme: MissionScheme }>();
  for (const scheme of schemes) {
    const said = byText.get(scheme.text) ?? { names: [], scheme };
    if (!said.names.includes(scheme.name)) said.names.push(scheme.name);
    byText.set(scheme.text, said);
  }
  return [...byText.values()].map(({ names, scheme }) => ({ ...scheme, name: names.join(" · ") }));
}

/**
 * The open section after the list is worked out again. An ordinary draw keeps the index (two sections may share a title,
 * MC21's "RULES CLARIFICATION"); when the rulebook joins, `keepTitle` finds the guide section that was open, whose place
 * the rulebook's own pages may have moved.
 */
export function openSectionAfter(
  sections: readonly BookSection[] | null,
  current: number,
  keepTitle: string | null,
): number {
  const found = keepTitle === null ? -1 : (sections?.findIndex((section) => section.title === keepTitle) ?? -1);
  return found >= 0 ? found : Math.min(current, Math.max(0, (sections?.length ?? 1) - 1));
}

/** The reader's model: a rulebook that failed to load hides nothing while the guide has sections of its own. */
export const missionPageModelOf = (input: ReaderModelInput): ReaderPageModel =>
  readerPageModelOf({ ...input, failed: input.failed && !input.sections?.length });

/**
 * The guide's own sections: icon tokens as words (the books are English, `loadBook` words theirs), and a card's line
 * breaks as paragraphs of their own.
 */
function worded(blocks: readonly BookBlock[]): readonly BookBlock[] {
  return blocks.flatMap((block): readonly BookBlock[] => {
    if (block.kind === "illustration") return [block];
    if (block.kind !== "paragraph") return [{ ...block, text: cardTextDisplay(block.text) }];
    return block.text
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => ({ kind: "paragraph", text: cardTextDisplay(line) }));
  });
}

export interface MissionSectionsInput {
  /** `missionGuideOf`'s sections. */
  readonly guide: readonly BookSection[];
  /** The box's whole rulebook, or null when it has none, is still loading or failed. */
  readonly book: readonly BookSection[] | null;
  readonly loading: boolean;
  readonly failed: boolean;
  readonly lang: CardLanguage;
  /** How many of `guide`'s first sections are worded in every language, so the rulebook note goes under them. */
  readonly translated?: number;
}

/**
 * The reader's sections: the guide's, then the rulebook's with each title marked as the rulebook's. Null while there is
 * nothing to show yet (the reader says it is loading). A first line says the rulebook is English only (in Spanish) or
 * that it could not be loaded.
 */
export function missionSectionsOf(input: MissionSectionsInput): readonly BookSection[] | null {
  const sections: BookSection[] = [
    ...input.guide.map(({ title, blocks }) => ({ title, blocks: worded(blocks) })),
    ...(input.book ?? []).map(({ title, blocks }) => ({
      title: t("missionGuide.rulebook", { title }),
      blocks,
    })),
  ];
  if (sections.length === 0) {
    if (input.loading || input.failed) return null;
    return [{ title: t("missionGuide.mission"), blocks: [{ kind: "paragraph", text: t("missionGuide.nothing") }] }];
  }
  const note = input.failed
    ? t("reader.failed")
    : input.book && input.lang !== "en"
      ? t("missionGuide.englishOnly")
      : null;
  if (note === null) return sections;
  const at = Math.min(input.translated ?? 0, sections.length - 1);
  return sections.map((section, index) =>
    index === at ? { title: section.title, blocks: [{ kind: "quote", text: note }, ...section.blocks] } : section,
  );
}

export interface MissionGuideSource {
  readonly scenario: Scenario | null;
  readonly cardOf: (id: string) => AnyCard | undefined;
  readonly lang: CardLanguage;
  /** What the battle under the guide had told when it opened. */
  readonly told: ToldBattle | null;
  /** The box's rulebook by page and as the reader lists it; null when it has none, is still loading or failed. */
  readonly pages: readonly BookPage[] | null;
  readonly rulebook: readonly BookSection[] | null;
  readonly loading: boolean;
  readonly failed: boolean;
}

/** Everything the guide lists for what opened it: its own sections, then the rulebook's. */
export function missionGuideSectionsOf(
  data: MissionGuideData,
  source: MissionGuideSource,
): readonly BookSection[] | null {
  const { scenarioId, nodeId, modes, toggles, mainSchemeStageIds } = data;
  const { scenario, cardOf, lang } = source;
  const differences = missionDifferencesIn(data);
  const told = source.told ? toldNotesOf(source.told) : [];
  const pressed = data.note ? (toldNotesOf(data.note)[0] ?? null) : null;
  const pages = MISSION_PAGES.get(scenarioId) ?? null;
  const guide = missionGuideOf({
    differences,
    pressed,
    told,
    scenarioId,
    pages,
    book: source.pages,
    campaign: missionCampaignOf(data),
    ...(nodeId ? { nodeId } : {}),
    balanced: modes?.campaign?.balanced === true,
    ...(toggles ? { toggles } : {}),
    ...(data.way ? { way: data.way } : {}),
    story: missionStoryOf(data, lang),
    storyFirst:
      data.campaignId !== null && data.campaignId !== pages?.campaignId && issueWordsOf(data, lang).length > 0,
    loading: source.loading,
    lang,
    schemes: missionSchemesOf(scenario, cardOf, lang, mainSchemeStageIds),
  });
  return missionSectionsOf({
    guide,
    translated: (differences.length > 0 || pressed ? 1 : 0) + (told.length > 0 ? 1 : 0),
    book: source.rulebook,
    loading: source.loading,
    failed: source.failed,
    lang,
  });
}

/** The guide as a "book" for the shared reader's page model: the box's page pictures and PDF links, under this title. */
export const missionBookOf = (title: string, box: BookSpec | null): BookSpec => ({
  id: "mission-guide",
  title,
  subtitle: "",
  source: "",
  parse: { splitAt: [] },
  pdfs: box?.pdfs ?? [],
  ...(box?.pageArtId ? { pageArtId: box.pageArtId } : {}),
});
