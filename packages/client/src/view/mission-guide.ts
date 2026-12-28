/**
 * The Mission guide (issue #1678): what a player would look up in the box's insert before a scenario, inside the game.
 * One scenario's story and special rules, its campaign setup and results, its main scheme's setup and the campaign's own
 * rules, as sections the shared reader shows (`views/reader/mc-reader-page`).
 *
 * It explains and never decides: the words are the rulebook's (`content/mission-pages.ts` says which pages), the
 * campaign's own instructions and the cards'. Pure, so every campaign is tested without a scene.
 */
import { campaignDefinitionOf, GMW_BALANCED_TOGGLES, type GmwBalancedToggleId } from "@mc/cards";
import type { CampaignDefinition, CampaignInstruction, CampaignNode, LogValue } from "@mc/engine";
import type { CardLanguage } from "../art/card-language.js";
import { BALANCED_CHANGES } from "./campaign-balanced-model.js";
import { t, type MessageKey } from "../i18n/translate.js";
import type { MissionPages, MissionWay } from "../content/mission-pages.js";
import type { BookBlock, BookPage, BookSection } from "./book-model.js";
import type { ShownDifference } from "./mission-differences-model.js";
import type { ToldNote } from "./mission-told-model.js";

/** A scenario's pages, sorted into what they are for. */
export interface MissionText {
  /** Story, decks and special rules, in the order printed. */
  readonly rules: readonly BookBlock[];
  readonly setup: readonly BookBlock[];
  readonly victory: readonly BookBlock[];
  readonly defeat: readonly BookBlock[];
}

const pagesBetween = (pages: readonly BookPage[], first: number, last: number): readonly BookPage[] =>
  pages.filter((page) => page.last >= first && page.first <= last);

/** What stands under this heading, up to the next one. */
function underHeading(blocks: readonly BookBlock[], heading: string): readonly BookBlock[] {
  const at = blocks.findIndex((block) => block.kind === "heading" && block.text === heading);
  const rest = at < 0 ? [] : blocks.slice(at + 1);
  const end = rest.findIndex((block) => block.kind === "heading");
  return end < 0 ? rest : rest.slice(0, end);
}

/**
 * A leader's words are its story, then the decks of the ready-made scenario. The page says so over both leaders, and it
 * has to be said here too: a custom, random, blind or Competitive game plays other schemes and sets.
 */
function leaderWords(blocks: readonly BookBlock[]): readonly BookBlock[] {
  const decks = blocks.findIndex((block) => block.text.startsWith("Leader Deck:"));
  if (decks < 0) return blocks;
  return [...blocks.slice(0, decks), { kind: "heading", text: "PRECONSTRUCTED SCENARIO" }, ...blocks.slice(decks)];
}

/** The scenario's own pages, only its part where a page has others' words too, then what else in the book is about it. */
function missionPagesOf(
  book: readonly BookPage[],
  { pages, under, also, ways }: MissionPages,
  way: MissionWay | undefined,
): readonly BookPage[] {
  const own = pagesBetween(book, ...pages).map((page) =>
    under === undefined ? page : { ...page, blocks: leaderWords(underHeading(page.blocks, under)) },
  );
  const rest = (way && ways?.[way]) ?? also;
  if (!rest) return own;
  const { under: heading } = rest;
  const more = rest.pages
    .flatMap((span) => pagesBetween(book, ...span))
    .map((page): BookPage =>
      heading === undefined
        ? page
        : { ...page, blocks: [{ kind: "heading", text: heading }, ...underHeading(page.blocks, heading)] },
    );
  return [...own, ...more];
}

type Part = "setup" | "victory" | "defeat";

/** "SETUP:" over a list (never the Setup keyword's own heading), or Shadowland's "Setup" on a line of its own. */
function partHeading(block: BookBlock): Part | null {
  const match =
    block.kind === "heading"
      ? /^(SETUP|VICTORY|DEFEAT):$/.exec(block.text)
      : block.kind === "paragraph"
        ? /^(Setup|Victory|Defeat)$/.exec(block.text)
        : null;
  return match ? (match[1]!.toLowerCase() as Part) : null;
}

/** Shadowland titles a page "Scenario #2 Campaign Instructions: Setup" or "Scenario #2 Victory", with no heading in it. */
const partOfTitle = (title: string): Part | null => {
  const match = /^Scenario #\d (?:Campaign Instructions: )?(Setup|Victory|Defeat)\b/.exec(title);
  return match ? (match[1]!.toLowerCase() as Part) : null;
};

/** What the page repeats of the scenario's own name, and headings the guide words itself. */
const DROPPED_HEADING = /^(SCENARIO #\d.*|CAMPAIGN INSTRUCTIONS|SUGGESTED PLAY AREA.*)$/i;
/**
 * A way of playing the scenario, in a heading that starts with its name ("SCENARIO #2 - GOD OF LIES SINGLE GROUP MODE"),
 * or the recap of one (MC56 p. 20).
 */
const MODE_HEADING =
  /^(?:SCENARIO #\d .*\b(SINGLE GROUP MODE|EPIC MULTIPLAYER MODE|RULES FOR BOTH MODES)|(COMPETITIVE MODE QUICK REFERENCE GUIDE))$/;
/** Labels of a picture of the campaign log, page numbers read as text, and the transcription's own notes. */
const DROPPED_PARAGRAPH =
  /^(In the (campaign log|reputation track):|[\d\s]+|Transcriber's note:.*|© MARVEL\..*|Continue the registration vs\..*|EXPERIMENTAL\. WEAPON\.|Attach to the villain\.)$/i;
/** Stands over the last steps of a list (MC27 p. 17). */
const OPTIONAL = /^Optional:$/;
const EXPERT_RULES = /^EXPERT CAMPAIGN RULES$/i;
const MODE_RULES = /^CAMPAIGN MODE RULES$/i;
/** What a lost game costs, printed at the end of a box's last list; only a lost game reads it. */
const IF_LOST = /^Expert Campaign Only: If the players lose this game/;
/** Shadowland's page title is the only heading over a set of new rules: "Scenario #2 New Rules: The Trap Deck". */
const NEW_RULES_TITLE = /^Scenario #\d New Rules: (.+)$/;

/** A heading with nothing under it says nothing. */
const withoutEmptyHeadings = (blocks: readonly BookBlock[]): readonly BookBlock[] =>
  blocks.filter((block, index) => {
    const next = blocks[index + 1];
    return block.kind !== "heading" || (next !== undefined && next.kind !== "heading");
  });

/** The words alone: quote marks, dashes, spacing and case differ between the conversion and the campaign's own text. */
const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

interface Known {
  readonly part: "setup" | "victory";
  /** Its place in the campaign's own list. */
  readonly order: number;
  readonly printed: string;
}

type KnownOf = (text: string) => Known | null;

/** Shorter than this, the start of one sentence says nothing about another. */
const SAME_SENTENCE = 24;

/**
 * Which list of the campaign prints this sentence, where it is one of the scenario's instructions. One text may carry on
 * where the other stops (a later scenario's page prints a shorter form), so a shared start is enough.
 */
function knownInstruction(node: CampaignNode | null): KnownOf {
  const known = [
    ...(node?.setup ?? []).map(({ text }, order) => ({
      part: "setup" as const,
      order,
      printed: text,
      text: plain(text),
    })),
    ...(node?.victory ?? []).map(({ text }, order) => ({
      part: "victory" as const,
      order,
      printed: text,
      text: plain(text),
    })),
  ];
  return (printed) => {
    const text = plain(printed);
    if (text.length < SAME_SENTENCE) return null;
    const same = known.find((entry) => entry.text === text);
    const starts = (entry: { readonly text: string }): boolean =>
      entry.text.length >= SAME_SENTENCE && (entry.text.startsWith(text) || text.startsWith(entry.text));
    return same ?? known.find(starts) ?? null;
  };
}

/** A list's item, and its place in the campaign's own list where it is one of the campaign's instructions. */
interface Listed {
  readonly block: BookBlock;
  readonly order: number | null;
}

/**
 * A list in the order its steps are followed: the conversion can put one past the end of its list (MC27 p. 13). An item
 * the campaign does not know stays behind the one it follows.
 */
function inOrder(items: readonly Listed[]): readonly BookBlock[] {
  let order = -1;
  return items
    .map((item) => ({ block: item.block, order: (order = item.order ?? order) }))
    .sort((a, b) => a.order - b.order)
    .map((item) => item.block);
}

/**
 * A scenario's pages sorted. The conversion reads a page's columns one after the other, so a campaign list can stand in
 * the middle of the rules, or an item under the wrong heading. An item the campaign itself has goes to the list the
 * campaign has it in; any other under SETUP, VICTORY or DEFEAT goes there; the rest stays with the rules, in order. Where
 * two headings stand together over one list (two columns read as one), the indented items are the first heading's; where
 * a list under one heading starts indented, an item that is not indented is past its end; and a heading whose list comes
 * only after some rules still gets it. Card callouts and the pictures' notes are left out, save an instruction read as the
 * start of a callout (MC10 p. 5), and so are the box's expert rules after its last scenario (`MissionPages`).
 */
export function missionTextOf(pages: readonly BookPage[], node: CampaignNode | null = null): MissionText {
  const out = {
    rules: [] as BookBlock[],
    setup: [] as Listed[],
    victory: [] as Listed[],
    defeat: [] as Listed[],
  };
  const knownOf = knownInstruction(node);
  /** A way of playing it whose heading stands right over another: it names that one ("SINGLE GROUP MODE: SETUP"). */
  let mode: string | null = null;
  /** Text of the box's rules, under the way of playing whose heading came right before it. */
  const pushRule = (block: BookBlock): void => {
    if (mode !== null) out.rules.push({ kind: "heading", text: mode });
    mode = null;
    out.rules.push(block);
  };
  /** The page titles met so far: a scenario's pages often share one. */
  const titles = new Set<string>();
  for (const page of pages) {
    let part = partOfTitle(page.title);
    let indented: Part | null = null;
    let previous: Part | null = null;
    /** The heading still without a list. */
    let waiting: Part | null = null;
    let listDepth: number | null = null;
    let expert = false;
    let headed = false;
    if (titles.size === 0) titles.add(plain(page.title));
    const newRules = NEW_RULES_TITLE.exec(page.title);
    if (newRules) out.rules.push({ kind: "heading", text: newRules[1]! });
    // The conversion's "»" marks read as a second level (`parseBook`): a page's shallowest items are its first level.
    const top = Math.min(...page.blocks.map((block) => (block.kind === "bullet" ? block.depth : Infinity)));
    for (const block of page.blocks) {
      if (block.kind === "quote" && block.text.startsWith("»")) {
        const known = knownOf(block.text);
        if (known)
          out[known.part].push({ block: { kind: "bullet", text: known.printed, depth: 0 }, order: known.order });
      }
      if (block.kind === "quote" || block.kind === "illustration") continue;
      const heading = partHeading(block);
      if (heading) {
        indented = previous !== null && previous !== heading ? previous : null;
        part = previous = waiting = heading;
        listDepth = null;
        continue;
      }
      previous = null;
      if (block.kind === "bullet") {
        const text = block.text.replace(/»\s*/g, "");
        const known = knownOf(block.text);
        const depth = Math.max(0, block.depth - top);
        part ??= waiting;
        waiting = null;
        listDepth ??= depth;
        if (!known && !indented && depth < listDepth) part = null;
        const first = { ...block, text, depth: 0 };
        if (known) out[known.part].push({ block: first, order: known.order });
        else if (IF_LOST.test(block.text)) out.defeat.push({ block: first, order: null });
        else if (expert) continue;
        else if (part && indented && depth > 0) out[indented].push({ block: first, order: null });
        else if (part) out[part].push({ block: { ...block, text, depth }, order: null });
        else pushRule({ ...block, text, depth });
      } else if (block.kind === "heading") {
        part = null;
        expert ||= EXPERT_RULES.test(block.text);
        // A page's first heading often says the page's own title again: the scenario's name (MC60), said already, or a
        // rule's own heading on a later page (MC55 p. 14), which is not.
        const repeats = !headed && plain(block.text) === plain(page.title) && titles.has(plain(block.text));
        headed = true;
        const played = MODE_HEADING.exec(block.text);
        if (played) mode = (played[1] ?? played[2])!;
        else if (!expert && !repeats && !DROPPED_HEADING.test(block.text)) {
          out.rules.push(mode === null ? block : { ...block, text: `${mode}: ${block.text}` });
          mode = null;
        }
      } else if (part && OPTIONAL.test(block.text)) {
        out[part].push({ block, order: null });
      } else if (!expert && !DROPPED_PARAGRAPH.test(block.text)) {
        pushRule(block);
      }
    }
    titles.add(plain(page.title));
  }
  return {
    rules: withoutEmptyHeadings(out.rules),
    setup: inOrder(out.setup),
    victory: inOrder(out.victory),
    defeat: inOrder(out.defeat),
  };
}

/** The campaign's own rules pages, and its expert rules where they follow the last scenario. */
function campaignRulesOf(book: readonly BookPage[], pages: MissionPages): readonly BookBlock[] {
  const isText = (block: BookBlock): boolean =>
    block.kind !== "quote" && block.kind !== "illustration" && !DROPPED_PARAGRAPH.test(block.text);
  const printed = pages.campaign.flatMap((page, index) => {
    const found = pagesBetween(book, page, page).flatMap((each) => each.blocks);
    // MC50 p. 4 prints four general rules ahead of the campaign's own.
    const start =
      index === 0 ? found.findIndex((block) => block.kind === "heading" && MODE_RULES.test(block.text)) : -1;
    return start < 0 ? found : found.slice(start);
  });
  const last = pages.expert === undefined ? [] : pagesBetween(book, pages.expert, pages.expert)[0]!.blocks;
  const from = last.findIndex((block) => block.kind === "heading" && EXPERT_RULES.test(block.text));
  const rules = from < 0 ? [] : last.slice(from);
  const end = rules.findIndex((block) => partHeading(block) !== null);
  const expert = rules
    .slice(0, end < 0 ? undefined : end)
    .filter((block) => !block.text.startsWith("Expert Campaign Only:"));
  return withoutEmptyHeadings([...printed, ...expert].filter(isText));
}

/** Whether anything in `definition` reads the Victory X numbers in the victory display. */
function readsVictoryPoints(definition: unknown): boolean {
  const reads = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(reads);
    if (value === null || typeof value !== "object") return false;
    const record = value as Readonly<Record<string, unknown>>;
    return (record.kind === "keywordValueSum" && record.keyword === "victory") || Object.values(record).some(reads);
  };
  return reads(definition);
}

/**
 * What the Victory X numbers in the victory display are worth after a win. "instruction": one of this scenario's own
 * steps pays for them (The Galaxy's Most Wanted's units). "campaign": every win adds them to the campaign's score
 * (Sinister Motives' reputation). "notHere": other scenarios pay for them and this one does not (Ronan the Accuser, the
 * box's last). "never": nothing in the campaign adds them up.
 */
export type VictoryPointsUse = "instruction" | "campaign" | "notHere" | "never";

export function victoryPointsUse(campaign: CampaignDefinition, scenarioId: string, nodeId?: string): VictoryPointsUse {
  const paying = campaign.graph.nodes.filter(readsVictoryPoints);
  if (paying.some((node) => node === missionNodeOf(campaign, scenarioId, nodeId))) return "instruction";
  if (paying.length > 0) return "notHere";
  return readsVictoryPoints(campaign) ? "campaign" : "never";
}

/** MC27 p. 17: after its last scenario the campaign's score is counted only if the players want it. */
function victoryPointsKey(campaign: CampaignDefinition, scenarioId: string, nodeId?: string): MessageKey {
  const use = victoryPointsUse(campaign, scenarioId, nodeId);
  const last = missionNodeOf(campaign, scenarioId, nodeId) === campaign.graph.nodes.at(-1);
  return use === "campaign" && last && (campaign.campaignId as string) === "sm"
    ? "missionGuide.victoryPoints.campaignFinal"
    : `missionGuide.victoryPoints.${use}`;
}

/** The printed instructions of a list, for a box whose rulebook the game does not have. */
const instructionBlocks = (instructions: readonly CampaignInstruction[]): readonly BookBlock[] =>
  [...new Set(instructions.filter((instruction) => !instruction.unprinted).map((instruction) => instruction.text))].map(
    (text) => ({ kind: "bullet", text, depth: 0 }),
  );

export interface MissionScheme {
  readonly name: string;
  /** What its setup side (1A, 2A) says, in the card language. */
  readonly text: string;
  /** That text is English only: the card language has none for it. */
  readonly englishOnly?: true;
}

/**
 * The Balanced house rule's optional toggles a run has on: hidden flags in its log. A running game's frozen view of the
 * log keeps only the flags the game reads; its `instructions` tell the others that apply to it.
 */
export function balancedTogglesIn(
  log: {
    readonly hidden?: Readonly<Record<string, LogValue>>;
    readonly shared?: Readonly<Record<string, LogValue>>;
  },
  instructions: readonly { readonly instructionId: string }[] = [],
): readonly GmwBalancedToggleId[] {
  const on = (value: LogValue | undefined): boolean => value?.kind === "flag" && value.value;
  return GMW_BALANCED_TOGGLES.filter(
    ({ field, instructionId }) =>
      on(log.hidden?.[field]) ||
      on(log.shared?.[field]) ||
      instructions.some((instruction) => instruction.instructionId === instructionId),
  ).map((toggle) => toggle.id);
}

/** What Balanced changes in this scenario: what is always on, then each optional toggle the run has on. */
const balancedBlocks = (scenarioId: string, toggles: readonly GmwBalancedToggleId[]): readonly BookBlock[] =>
  [
    ...(BALANCED_CHANGES[scenarioId]?.lines ?? []).map((key) => t(key)),
    ...GMW_BALANCED_TOGGLES.filter((toggle) => toggle.nodeId === scenarioId && toggles.includes(toggle.id)).map(
      ({ id }) => `${t(`balanced.toggle.${id}.label`)}: ${t(`balanced.toggle.${id}.detail`)}`,
    ),
  ].map((text) => ({ kind: "bullet", text, depth: 0 }));

/**
 * The rulebook's questions about the campaign say nothing to a game outside it (MC10 p. 12): each is a "Q." block and
 * the "A." under it, and goes when either names the campaign.
 */
function withoutCampaignQuestions(blocks: readonly BookBlock[]): readonly BookBlock[] {
  const dropped = new Set<BookBlock>();
  blocks.forEach((block, index) => {
    if (!block.text.startsWith("Q.")) return;
    const answer = blocks[index + 1]?.text.startsWith("A.") ? [blocks[index + 1]!] : [];
    const entry = [block, ...answer];
    if (entry.some((each) => /campaign/i.test(each.text))) for (const each of entry) dropped.add(each);
  });
  return withoutEmptyHeadings(blocks.filter((block) => !dropped.has(block)));
}

export interface MissionGuideInput {
  readonly scenarioId: string;
  readonly pages: MissionPages | null;
  /** The box's rulebook, or null when there is none (or while it loads). */
  readonly book: readonly BookPage[] | null;
  /** The campaign being played; null for a scenario played on its own, which has no campaign parts. */
  readonly campaign: CampaignDefinition | null;
  /** The issue being played: a campaign may play one scenario in two. Absent: the scenario's first. */
  readonly nodeId?: string;
  /** The run is played with the Balanced house rule. */
  readonly balanced?: boolean;
  /** The optional toggles that run has on (`balancedTogglesIn`); read only with `balanced`. */
  readonly toggles?: readonly GmwBalancedToggleId[];
  /** How the running game is played, where it is not the usual way: the book has other rules for it. */
  readonly way?: MissionWay;
  /** The story held for this mission, told where there are no rulebook pages to read: none printed, or none loaded. */
  readonly story?: readonly BookBlock[];
  /** That story is the words of a campaign other than the book's, so it is told over the book's too. */
  readonly storyFirst?: boolean;
  /** The rulebook is on its way: the story does not stand in for it only to be swapped out. */
  readonly loading?: boolean;
  /** The main schemes with something on their setup side. */
  readonly schemes: readonly MissionScheme[];
  /** "What's different in this mission" (#1681), already true for this game: the guide's first section. */
  readonly differences?: readonly ShownDifference[];
  /** The rule note the guide was opened from (#1681): it stands over those points, which do not all repeat it. */
  readonly pressed?: ToldNote | null;
  /** The rule notes a running battle has told (#1681), newest first: the section after it. */
  readonly told?: readonly ToldNote[];
  /** The card language; English by default. */
  readonly lang?: CardLanguage;
}

/** The campaign's node being played, else its first for the scenario, where the campaign fixes it. */
export const missionNodeOf = (campaign: CampaignDefinition, scenarioId: string, nodeId?: string) => {
  const plays = (node: CampaignNode): boolean =>
    node.scenario.kind === "fixed" && (node.scenario.scenarioId as string) === scenarioId;
  const played = campaign.graph.nodes.find((node) => node.id === nodeId);
  if (played && (plays(played) || played.scenario.kind !== "fixed")) return played;
  return campaign.graph.nodes.find(plays) ?? null;
};

export function missionGuideOf(input: MissionGuideInput): readonly BookSection[] {
  const { book, pages, campaign, scenarioId, nodeId } = input;
  const node = campaign ? missionNodeOf(campaign, scenarioId, nodeId) : null;
  // The book's lists and rules are its own campaign's: another campaign playing the scenario has its own.
  const own = !!campaign && !!pages && (campaign.campaignId as string) === pages.campaignId;
  // Its pages are sorted by its own campaign's steps either way, so none of them is left among the rules.
  const boxCampaign = !own && pages?.campaignId ? campaignDefinitionOf(pages.campaignId) : undefined;
  const boxNode = own ? node : boxCampaign ? missionNodeOf(boxCampaign, scenarioId) : null;
  const text = book && pages ? missionTextOf(missionPagesOf(book, pages, input.way), boxNode) : null;
  const sections: BookSection[] = [];
  const add = (title: string, blocks: readonly BookBlock[]): void => {
    if (blocks.length > 0) sections.push({ title, blocks });
  };
  const rules = text && (own ? text.rules : withoutCampaignQuestions(text.rules));
  const cited = (note: ToldNote): string => (note.citation ? `${note.text} (${note.citation})` : note.text);
  add(t("differences.title"), [
    ...(input.pressed ? [{ kind: "quote" as const, text: cited(input.pressed) }] : []),
    ...(input.differences ?? []).flatMap((point): readonly BookBlock[] => [
      { kind: "heading", text: point.title },
      { kind: "paragraph", text: point.page ? `${point.text} (${point.page})` : point.text },
      ...point.items.map((item): BookBlock => ({ kind: "bullet", text: item, depth: 0 })),
    ]),
  ]);
  add(
    t("told.title"),
    (input.told ?? []).map((note): BookBlock => ({ kind: "paragraph", text: cited(note) })),
  );
  const story = input.story ?? [];
  const waiting = !!pages && input.loading === true && !input.storyFirst;
  add(t("missionGuide.mission"), rules ? [...(input.storyFirst ? story : []), ...rules] : waiting ? [] : story);
  const toggles = input.balanced ? (input.toggles ?? []) : [];
  if (input.balanced) add(t("missionGuide.balanced"), balancedBlocks(scenarioId, toggles));
  add(t("missionGuide.schemeSetup"), [
    ...(input.schemes.some((scheme) => scheme.englishOnly)
      ? [{ kind: "quote" as const, text: t("missionGuide.schemesEnglishOnly") }]
      : []),
    ...input.schemes.flatMap((scheme): readonly BookBlock[] => [
      { kind: "heading", text: scheme.name },
      { kind: "paragraph", text: scheme.text },
    ]),
  ]);
  if (!campaign) return sections;
  let noted = (input.lang ?? "en") === "en";
  const part = (key: Part, instructions: readonly CampaignInstruction[] | undefined): readonly BookBlock[] => {
    if (own && text && text[key].length > 0) return text[key];
    const listed = instructionBlocks(instructions ?? []);
    if (noted || listed.length === 0) return listed;
    noted = true;
    // The campaign's instructions are English only, said once over the first list of them.
    return [{ kind: "quote", text: t("missionGuide.instructionsEnglishOnly") }, ...listed];
  };
  const setup = part("setup", [...(node?.composition ?? []), ...(node?.setup ?? [])]);
  // With the Kree Supremacy toggle on, the game never offers the printed reveal (`kreeRevealIsPrinted`).
  add(
    t("missionGuide.setup"),
    toggles.includes("kreeSupremacy")
      ? setup.filter((block) => !plain(block.text).startsWith("optionalrevealthekreesupremacy"))
      : setup,
  );
  add(t("missionGuide.victory"), part("victory", node?.victory));
  add(t("missionGuide.defeat"), part("defeat", node?.defeat));
  add(t("missionGuide.counts"), [{ kind: "paragraph", text: t(victoryPointsKey(campaign, scenarioId, nodeId)) }]);
  add(t("missionGuide.campaignRules"), own && book ? campaignRulesOf(book, pages) : []);
  return sections;
}
