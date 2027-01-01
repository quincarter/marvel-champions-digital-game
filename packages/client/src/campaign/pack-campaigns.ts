/**
 * Pack campaigns on the client (docs/custom-content-packs.md §11.10): what a loaded pack's `PackCampaign` becomes for
 * the screens that were written for the base game's boxes: the `@mc/content` `Campaign` record the service stores a
 * name from, the `CampaignStory` the openers and Briefing read, the Saga shelf's volume, and which pack a run keeps.
 *
 * Plain functions over a list of `PackRuntime`s, so every one is tested without Phaser. The base game always wins: a
 * pack campaign id that is a base campaign's is never looked up here (`validatePack` rejects it too).
 */
import {
  CAMPAIGNS as CONTENT_CAMPAIGNS,
  cardId,
  campaignId as toCampaignId,
  encounterSetId,
  scenarioId as toScenarioId,
  setCode,
  type Campaign,
  type PackCampaignStory,
} from "@mc/content";
import { packCampaignRecords, packCampaignDefinitionOf } from "@mc/mod-sdk/game";
import type { PackCampaign } from "@mc/mod-sdk";
import { artLanguageNow } from "../art/art-source.js";
import { t, tPlural } from "../i18n/translate.js";
import type { CardLanguage } from "../art/card-language.js";
import { campaignDefinitionOf } from "@mc/cards";
import type { CampaignDefinition } from "@mc/engine";
import type { CampaignSummary, PackCampaignRef } from "../engine/campaign-storage.js";
import type { CustomSagaVolume } from "../view/campaign-saga-model.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { packsOwningContent, withRequiredPacks, type PackRuntime } from "../packs/pack-runtime.js";
import type {
  CampaignStory,
  ComicBeatRef,
  ComicPage,
  IssueStory,
  SagaVolume,
  StoryLine,
  StorySpeaker,
} from "./story.js";

/** The first number a Custom campaigns volume gets on the shelf: past every base volume, so the two never collide. */
export const CUSTOM_VOLUME_BASE = 101;

const BASE_IDS: ReadonlySet<string> = new Set(CONTENT_CAMPAIGNS.map((campaign) => campaign.id as string));

/** One pack campaign with the pack it came from. */
export interface PackCampaignEntry {
  readonly campaign: PackCampaign;
  readonly pack: { readonly id: string; readonly name: string; readonly version: string };
}

/** Every campaign of `packs`, in pack then file order, leaving out one whose id is a base-game campaign's. */
export function packCampaignEntries(packs: readonly PackRuntime[]): readonly PackCampaignEntry[] {
  return packs.flatMap((pack) =>
    packCampaignRecords([pack])
      .filter((campaign) => !BASE_IDS.has(campaign.id))
      .map((campaign) => ({ campaign, pack: { id: pack.id, name: pack.name, version: pack.version } })),
  );
}

/** The pack campaign with this id among `packs`, or undefined (also for a base-game campaign's id). */
export function packCampaignEntryOf(packs: readonly PackRuntime[], campaignId: string): PackCampaignEntry | undefined {
  return packCampaignEntries(packs).find((entry) => entry.campaign.id === campaignId);
}

/** The pack campaign's definition from the loaded packs, or undefined: what the service uses before a run has its own copy. */
export function loadedPackCampaignDefinition(
  packs: readonly PackRuntime[],
  campaignId: string,
): CampaignDefinition | undefined {
  return BASE_IDS.has(campaignId) ? undefined : packCampaignDefinitionOf(packs, campaignId);
}

/**
 * What a new run of this pack campaign keeps (`CampaignRecord.pack`), or undefined when no loaded pack has the campaign:
 * the owning pack, the packs owning its nodes' scenarios and campaign sets, and every pack those require, as loaded now.
 */
export function packRefOf(packs: readonly PackRuntime[], campaignId: string): PackCampaignRef | undefined {
  const entry = packCampaignEntryOf(packs, campaignId);
  const owner = entry ? packs.find((pack) => pack.id === entry.pack.id) : undefined;
  if (!entry || !owner) return undefined;
  const used = new Set<PackRuntime>([
    owner,
    ...entry.campaign.record.scenarioIds.flatMap((scenarioId) => packsOwningContent(scenarioId, [], packs)),
    ...packsOwningContent("", entry.campaign.record.campaignSetIds, packs),
  ]);
  return {
    id: entry.pack.id,
    version: entry.pack.version,
    name: entry.pack.name,
    packs: withRequiredPacks([...used], packs),
  };
}

/** The campaign of a run's own embedded packs, or undefined. */
export function embeddedCampaignEntry(ref: PackCampaignRef, campaignId: string): PackCampaignEntry | undefined {
  return packCampaignEntryOf(ref.packs, campaignId);
}

/** The definition a run plays by: the one embedded in it, whatever is installed now. */
export function embeddedDefinitionOf(ref: PackCampaignRef, campaignId: string): CampaignDefinition | undefined {
  return embeddedCampaignEntry(ref, campaignId)?.campaign.definition;
}

/**
 * The `@mc/content` `Campaign` a pack campaign stands in for: no box code (the screens print none), the pack's
 * display name and its content record. `packCode` is the pack's id, never a base set code.
 */
export function campaignOfPackRecord(entry: PackCampaignEntry): Campaign {
  const { campaign, pack } = entry;
  const prohibited = campaign.record.prohibited;
  return {
    id: toCampaignId(campaign.id),
    name: campaign.name,
    boxCode: "",
    packCode: setCode(pack.id),
    scenarioIds: campaign.record.scenarioIds.map(toScenarioId),
    campaignSetIds: campaign.record.campaignSetIds.map(encounterSetId),
    ...(prohibited
      ? {
          prohibited: {
            ...(prohibited.cardIds ? { cardIds: prohibited.cardIds.map(cardId) } : {}),
            ...(prohibited.encounterSetIds ? { encounterSetIds: prohibited.encounterSetIds.map(encounterSetId) } : {}),
          },
        }
      : {}),
    logSheetReference: "",
  };
}

/** The base game's record, or a loaded pack campaign's stand-in; undefined for neither. */
export function campaignRecordIn(packs: readonly PackRuntime[], campaignId: string): Campaign | undefined {
  const base = CONTENT_CAMPAIGNS.find((campaign) => (campaign.id as string) === campaignId);
  if (base) return base;
  const entry = packCampaignEntryOf(packs, campaignId);
  return entry ? campaignOfPackRecord(entry) : undefined;
}

const speakerOf = (speaker: unknown): StorySpeaker => speaker as StorySpeaker;

/** What a pack campaign's `story.comic` becomes: the page table and the beat lists for each point it shows at. */
export interface PackComic {
  readonly pages: readonly ComicPage[];
  /** By node id: the pages read before that issue's scenario (the opener), then after its win (the Aftermath). */
  readonly before: ReadonlyMap<string, readonly ComicBeatRef[]>;
  readonly after: ReadonlyMap<string, readonly ComicBeatRef[]>;
  /** The pages read at the end of the campaign (the Finale). */
  readonly end: readonly ComicBeatRef[];
}

/**
 * A pack campaign's comic pages as the client's own `ComicPage`s (`story.ts`): each is a lettered page (the picture's
 * own printed lettering, no captions of ours) read whole as one beat, named by its pack-relative path. Groups at one
 * point read in the order listed. Undefined when the story has no `comic`. `campaignPagePicture` resolves a page's
 * picture from the loaded pack by that same path.
 */
export function packComicOf(campaign: PackCampaign): PackComic | undefined {
  const groups = campaign.story?.comic;
  if (!groups) return undefined;
  const nodes = campaign.definition.graph.nodes;
  const pages: ComicPage[] = [];
  const before = new Map<string, ComicBeatRef[]>();
  const after = new Map<string, ComicBeatRef[]>();
  const end: ComicBeatRef[] = [];
  for (const group of groups) {
    const refs: ComicBeatRef[] = [];
    for (const page of group.pages) {
      if (!pages.some((known) => known.file === page.file)) {
        const whole = { x: 0, y: 0, w: page.width, h: page.height };
        pages.push({
          file: page.file,
          width: page.width,
          height: page.height,
          lettered: true,
          // `show` makes the reader fit the whole page into its frame rather than pan across it: a look choice.
          beats: [{ panel: whole, show: whole, lines: [] }],
          ...(page.credit ? { credit: page.credit } : {}),
        });
      }
      refs.push({ page: page.file, beatIndex: 0 });
    }
    const at = group.at;
    if ("end" in at) end.push(...refs);
    else {
      const side = "before" in at ? before : after;
      const nodeId = nodes[("before" in at ? at.before : at.after) - 1]?.id as string | undefined;
      if (nodeId !== undefined) side.set(nodeId, [...(side.get(nodeId) ?? []), ...refs]);
    }
  }
  return { pages, before, after, end };
}

/**
 * The issue of a loaded pack campaign that plays `scenarioId` and opens on comic pages (`story.comic`'s `before`
 * group), or undefined. A one-off game of that scenario reads those pages first, as a base scenario reads its intro
 * (`scenario-intros.ts`), so a scenario played alone still opens on the campaign's comic (#1276). The first campaign
 * that names it wins.
 */
export function packScenarioOpenerIn(
  packs: readonly PackRuntime[],
  scenarioId: string,
): { readonly campaignId: string; readonly nodeId: string } | undefined {
  return scenarioOpenerOf(
    packCampaignEntries(packs).map((entry) => entry.campaign),
    scenarioId,
  );
}

/** `packScenarioOpenerIn` over the campaigns themselves. */
export function scenarioOpenerOf(
  campaigns: readonly PackCampaign[],
  scenarioId: string,
): { readonly campaignId: string; readonly nodeId: string } | undefined {
  for (const campaign of campaigns) {
    const comic = packComicOf(campaign);
    if (!comic) continue;
    for (const node of campaign.definition.graph.nodes) {
      const plays = node.scenario?.kind === "fixed" && (node.scenario.scenarioId as string) === scenarioId;
      if (plays && comic.before.has(node.id as string)) return { campaignId: campaign.id, nodeId: node.id as string };
    }
  }
  return undefined;
}

/**
 * A pack campaign's story with its words in `lang` (#1275): each field `story.translations[lang]` gives replaces the
 * English one, and every field it leaves out stays English. English, or a language the story has no translation for,
 * is the story as written. Comic pages are pictures and are the same in every language.
 */
export function storyInLanguage(story: PackCampaignStory, lang: CardLanguage): PackCampaignStory {
  const own = lang === "en" ? undefined : story.translations?.[lang];
  if (!own) return story;
  const issues = story.issues?.map((issue) => {
    const translated = own.issues?.find((candidate) => candidate.nodeId === issue.nodeId);
    if (!translated) return issue;
    return {
      ...issue,
      ...(translated.title !== undefined ? { title: translated.title } : {}),
      ...(translated.villain !== undefined ? { villain: translated.villain } : {}),
      ...(translated.blurb !== undefined ? { blurb: translated.blurb } : {}),
      ...(translated.briefing !== undefined ? { briefing: translated.briefing } : {}),
      ...(translated.aftermath !== undefined ? { aftermath: translated.aftermath } : {}),
      ...(translated.rewindTaunt !== undefined ? { rewindTaunt: translated.rewindTaunt } : {}),
    };
  });
  const finale = story.finale && {
    caption: own.finale?.caption ?? story.finale.caption,
    headline: own.finale?.headline ?? story.finale.headline,
    villainLine: own.finale?.villainLine ?? story.finale.villainLine,
    heroLines: own.finale?.heroLines ?? story.finale.heroLines,
  };
  const rosterBanner = own.rosterBanner ?? story.rosterBanner;
  return {
    ...story,
    blurb: own.blurb ?? story.blurb,
    ...(rosterBanner !== undefined ? { rosterBanner } : {}),
    ...(issues ? { issues } : {}),
    ...(finale ? { finale } : {}),
  };
}

/**
 * The client's `CampaignStory` from a pack's story fields, in `lang` (`storyInLanguage`). Every field a screen needs
 * and the pack left out gets the client's plain wording, so a pack with no story at all still reads; the pack's own
 * story is words plus, when it lists `comic` pages, those pages (`packComicOf`); never a `comicFor` or
 * `handledWords`.
 */
export function storyOfPackCampaign(campaign: PackCampaign, lang: CardLanguage = "en"): CampaignStory {
  const story = campaign.story && storyInLanguage(campaign.story, lang);
  const nodes = campaign.definition.graph.nodes;
  const line = (value: { readonly speaker: unknown; readonly text: string } | undefined, fallback: string): StoryLine =>
    value ? { speaker: speakerOf(value.speaker), text: value.text } : { speaker: { kind: "narrator" }, text: fallback };
  const comic = packComicOf(campaign);
  const issues: IssueStory[] = nodes.map((node) => {
    const own = story?.issues?.find((issue) => issue.nodeId === (node.id as string));
    const title = own?.title ?? node.label;
    const briefing = line(
      own?.briefing,
      own?.blurb ?? t("campaign.pack.briefing", { title, name: campaign.name }, lang),
    );
    const opens = comic?.before.get(node.id as string);
    const closes = comic?.after.get(node.id as string);
    return {
      ...(opens ? { comicBeats: opens } : {}),
      ...(closes ? { aftermathBeats: closes } : {}),
      nodeId: node.id as string,
      title,
      villain: own?.villain ?? node.label,
      blurb: own?.blurb ?? t("campaign.pack.nextIssue", { name: campaign.name }, lang),
      recap: own?.aftermath?.text ?? t("campaign.pack.recap", { title }, lang),
      // One panel over the issue's villain picture (where the scenario has none, the opener draws its placeholder).
      opener: [{ art: { kind: "villain" }, caption: own?.blurb ?? title, lines: own?.briefing ? [briefing] : [] }],
      stageLines: {},
      briefing,
      ...(own?.aftermath ? { aftermath: line(own.aftermath, "") } : {}),
      rewindTaunt: own?.rewindTaunt ?? t("campaign.pack.rewindTaunt", undefined, lang),
      teaser: own?.blurb ?? t("campaign.pack.teaser", undefined, lang),
    };
  });
  return {
    campaignId: campaign.id,
    tagline:
      (lang === "en" ? undefined : campaign.story?.translations?.[lang]?.tagline) ??
      campaign.tagline ??
      tPlural("campaign.pack.tagline", nodes.length, undefined, lang),
    blurb: story?.blurb ?? campaign.description,
    rosterBanner: story?.rosterBanner ?? t("campaign.pack.rosterBanner", undefined, lang),
    castIdentityIds: [],
    issues,
    ...(comic ? { pages: comic.pages } : {}),
    campaignLost: {
      headline: t("campaign.pack.lostHeadline", undefined, lang),
      line: t("campaign.pack.lostLine", undefined, lang),
    },
    finale: {
      caption: story?.finale?.caption ?? t("campaign.pack.finaleCaption", { name: campaign.name }, lang),
      headline: story?.finale?.headline ?? t("campaign.pack.finaleHeadline", undefined, lang),
      sfx: "",
      villainLine: story?.finale?.villainLine ?? "",
      heroLines: story?.finale?.heroLines ?? [t("campaign.pack.finaleHeroLine", undefined, lang)],
      // The Finale's own page: the first page read at the end, with every one of them in the reader behind it.
      ...(comic && comic.end.length > 0 ? { page: comic.end[0]!.page, comicBeats: comic.end } : {}),
    },
  };
}

const STORY_CACHE = new WeakMap<object, Map<string, ReadonlyMap<string, CampaignStory>>>();

/**
 * The story of a loaded pack's campaign in `lang` (the player's language unless given), built once per loaded set and
 * language; undefined for any other id.
 */
export function packStoryIn(
  packs: readonly PackRuntime[],
  campaignId: string,
  lang: CardLanguage = artLanguageNow(),
): CampaignStory | undefined {
  if (packs.length === 0 || BASE_IDS.has(campaignId)) return undefined;
  let byLanguage = STORY_CACHE.get(packs);
  if (!byLanguage) {
    byLanguage = new Map();
    STORY_CACHE.set(packs, byLanguage);
  }
  let stories = byLanguage.get(lang);
  if (!stories) {
    stories = new Map(
      packCampaignEntries(packs).map(
        (entry) => [entry.campaign.id, storyOfPackCampaign(entry.campaign, lang)] as const,
      ),
    );
    byLanguage.set(lang, stories);
  }
  return stories.get(campaignId);
}

/**
 * The campaigns of the runs the screens have opened, by campaign id: the story a run reads is the one in its own embedded
 * pack, so an update or removal never rewrites it. `CampaignService` remembers a run when it starts or loads it, and the
 * latest one wins; a campaign no run has opened this session reads the installed pack's story (`packStoryIn`). The story
 * is built in the player's language when read, once per language.
 */
const RUN_CAMPAIGNS = new Map<
  string,
  { readonly campaign: PackCampaign; readonly stories: Map<string, CampaignStory> }
>();

export function rememberRunPack(ref: PackCampaignRef, campaignId: string): void {
  const entry = embeddedCampaignEntry(ref, campaignId);
  if (entry) RUN_CAMPAIGNS.set(campaignId, { campaign: entry.campaign, stories: new Map() });
}

export function runStoryOf(campaignId: string, lang: CardLanguage = artLanguageNow()): CampaignStory | undefined {
  const run = RUN_CAMPAIGNS.get(campaignId);
  if (!run) return undefined;
  let story = run.stories.get(lang);
  if (!story) {
    story = storyOfPackCampaign(run.campaign, lang);
    run.stories.set(lang, story);
  }
  return story;
}

/** A Saga volume for a pack campaign: numbered past the base game's, named for the campaign, badged by its pack. */
export function sagaVolumeOf(entry: PackCampaignEntry, index: number): SagaVolume {
  return {
    number: CUSTOM_VOLUME_BASE + index,
    campaignId: entry.campaign.id,
    boxCode: "",
    name: entry.campaign.name,
    custom: { packId: entry.pack.id, packName: entry.pack.name },
  };
}

/**
 * The shelf's Custom campaigns section: every loaded pack campaign, then each campaign that only a stored run still
 * knows (its pack was removed: the run keeps its own content and goes on from it). Orphans are named from the run.
 */
export function customSagaVolumes(
  packs: readonly PackRuntime[],
  summaries: readonly CampaignSummary[],
): readonly CustomSagaVolume[] {
  const entries = packCampaignEntries(packs);
  const out: CustomSagaVolume[] = entries.map((entry, index) => ({
    volume: sagaVolumeOf(entry, index),
    definition: entry.campaign.definition,
    installedVersion: entry.pack.version,
  }));
  const known = new Set([...BASE_IDS, ...entries.map((entry) => entry.campaign.id)]);
  for (const summary of summaries) {
    const campaignId = summary.campaignId as string;
    if (!summary.pack || known.has(campaignId)) continue;
    known.add(campaignId);
    out.push({
      volume: {
        number: CUSTOM_VOLUME_BASE + out.length,
        campaignId,
        boxCode: "",
        name: summary.name,
        custom: { packId: summary.pack.id, packName: summary.pack.name },
      },
      definition: packRunDefinition(summary),
    });
  }
  return out;
}

/**
 * A stand-in `CampaignDefinition` for the shelf and the run list, which read only a run's version and node ids, from what
 * a summary holds (`CampaignSummary.pack`). Never handed to the runner: `CampaignService.definitionFor` reads the real one.
 */
export function packRunDefinition(
  summary: Pick<CampaignSummary, "campaignId" | "definitionVersion" | "pack">,
): CampaignDefinition {
  return {
    campaignId: summary.campaignId,
    version: summary.definitionVersion,
    graph: { kind: "linear", nodes: (summary.pack?.nodeIds ?? []).map((id) => ({ id })) },
  } as unknown as CampaignDefinition;
}

/**
 * The content record of any campaign the screens open: a base box, a run's own embedded pack campaign, or a loaded pack
 * campaign's stand-in.
 */
export function campaignRecordOf(campaignId: string, run?: { readonly pack?: PackCampaignRef }): Campaign | undefined {
  const embedded = run?.pack ? embeddedCampaignEntry(run.pack, campaignId) : undefined;
  return embedded ? campaignOfPackRecord(embedded) : campaignRecordIn(loadedPacks(), campaignId);
}

/** The definition a screen reads for a campaign id: the run's own embedded copy, a base box's, or a loaded pack campaign's. */
export function campaignDefinitionIn(
  campaignId: string,
  run?: { readonly pack?: PackCampaignRef },
): CampaignDefinition | undefined {
  return (
    (run?.pack ? embeddedDefinitionOf(run.pack, campaignId) : undefined) ??
    campaignDefinitionOf(campaignId) ??
    loadedPackCampaignDefinition(loadedPacks(), campaignId)
  );
}

/** The scenario the run's issue at `nodeId` plays, or null while none is picked or the node names no scenario. */
export function issueScenarioIdOf(definition: CampaignDefinition | null, nodeId: string | null): string | null {
  const scenario = definition?.graph.nodes.find((node) => node.id === nodeId)?.scenario;
  return scenario?.kind === "fixed" ? (scenario.scenarioId as string) : null;
}

/**
 * The pack campaign the screens are showing: the one in the run last opened this session, which outlives its pack
 * (`rememberRunPack`), else the loaded pack's. Undefined for a base box.
 */
export function shownPackCampaign(campaignId: string): PackCampaign | undefined {
  return RUN_CAMPAIGNS.get(campaignId)?.campaign ?? packCampaignEntryOf(loadedPacks(), campaignId)?.campaign;
}
