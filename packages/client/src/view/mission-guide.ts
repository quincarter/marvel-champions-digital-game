/**
 * The Mission guide (issue #1678): what a player would look up in the box's insert before a scenario, inside the game.
 * One scenario's story and special rules, its campaign setup and results, its main scheme's setup and the campaign's own
 * rules, as sections the shared reader shows (`views/reader/mc-reader-page`).
 *
 * It explains and never decides: the words are the rulebook's (`content/mission-pages.ts` says which pages), the
 * campaign's own instructions and the cards'. Pure, so every campaign is tested without a scene.
 */
import type { CampaignDefinition, CampaignInstruction, CampaignNode } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { MissionPages } from "../content/mission-pages.js";
import type { BookBlock, BookPage, BookSection } from "./book-model.js";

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
/** Labels of a picture of the campaign log, page numbers read as text, and the transcription's own notes. */
const DROPPED_PARAGRAPH =
  /^(In the (campaign log|reputation track):|[\d\s]+|Transcriber's note:.*|EXPERIMENTAL\. WEAPON\.|Attach to the villain\.)$/i;
/** Stands over the last steps of a list (MC27 p. 17). */
const OPTIONAL = /^Optional:$/;
const EXPERT_RULES = /^EXPERT CAMPAIGN RULES$/i;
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
export function missionTextOf(
  book: readonly BookPage[],
  [first, last]: MissionPages["pages"],
  node: CampaignNode | null = null,
): MissionText {
  const out = {
    rules: [] as BookBlock[],
    setup: [] as Listed[],
    victory: [] as Listed[],
    defeat: [] as Listed[],
  };
  const knownOf = knownInstruction(node);
  for (const page of pagesBetween(book, first, last)) {
    let part = partOfTitle(page.title);
    let indented: Part | null = null;
    let previous: Part | null = null;
    /** The heading still without a list. */
    let waiting: Part | null = null;
    let listDepth: number | null = null;
    let expert = false;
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
        else out.rules.push({ ...block, text, depth });
      } else if (block.kind === "heading") {
        part = null;
        expert ||= EXPERT_RULES.test(block.text);
        if (!expert && !DROPPED_HEADING.test(block.text)) out.rules.push(block);
      } else if (part && OPTIONAL.test(block.text)) {
        out[part].push({ block, order: null });
      } else if (!expert && !DROPPED_PARAGRAPH.test(block.text)) out.rules.push(block);
    }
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
  const blocks = pages.campaign.flatMap((page) => pagesBetween(book, page, page).flatMap((found) => found.blocks));
  const last = pages.expert === undefined ? [] : pagesBetween(book, pages.expert, pages.expert)[0]!.blocks;
  const from = last.findIndex((block) => block.kind === "heading" && EXPERT_RULES.test(block.text));
  const rules = from < 0 ? [] : last.slice(from);
  const end = rules.findIndex((block) => partHeading(block) !== null);
  const expert = rules
    .slice(0, end < 0 ? undefined : end)
    .filter((block) => !block.text.startsWith("Expert Campaign Only:"));
  return withoutEmptyHeadings([...blocks, ...expert].filter(isText));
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

export function victoryPointsUse(campaign: CampaignDefinition, scenarioId: string): VictoryPointsUse {
  const paying = campaign.graph.nodes.filter(readsVictoryPoints);
  if (paying.some((node) => node === missionNodeOf(campaign, scenarioId))) return "instruction";
  if (paying.length > 0) return "notHere";
  return readsVictoryPoints(campaign) ? "campaign" : "never";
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
}

export interface MissionGuideInput {
  readonly scenarioId: string;
  readonly pages: MissionPages | null;
  /** The box's rulebook, or null when there is none (or while it loads). */
  readonly book: readonly BookPage[] | null;
  /** The campaign being played; null for a scenario played on its own, which has no campaign parts. */
  readonly campaign: CampaignDefinition | null;
  /** The main schemes with something on their setup side. */
  readonly schemes: readonly MissionScheme[];
}

/** The campaign's node for a scenario, where the campaign fixes it. */
export const missionNodeOf = (campaign: CampaignDefinition, scenarioId: string) =>
  campaign.graph.nodes.find(
    (node) => node.scenario.kind === "fixed" && (node.scenario.scenarioId as string) === scenarioId,
  ) ?? null;

export function missionGuideOf(input: MissionGuideInput): readonly BookSection[] {
  const { book, pages, campaign } = input;
  const node = campaign ? missionNodeOf(campaign, input.scenarioId) : null;
  const text = book && pages ? missionTextOf(book, pages.pages, node) : null;
  const sections: BookSection[] = [];
  const add = (title: string, blocks: readonly BookBlock[]): void => {
    if (blocks.length > 0) sections.push({ title, blocks });
  };
  add(t("missionGuide.mission"), text?.rules ?? []);
  add(
    t("missionGuide.schemeSetup"),
    input.schemes.flatMap((scheme): readonly BookBlock[] => [
      { kind: "heading", text: scheme.name },
      { kind: "paragraph", text: scheme.text },
    ]),
  );
  if (!campaign) return sections;
  const part = (key: Part, instructions: readonly CampaignInstruction[] | undefined): readonly BookBlock[] =>
    text && text[key].length > 0 ? text[key] : instructionBlocks(instructions ?? []);
  add(t("missionGuide.setup"), part("setup", [...(node?.composition ?? []), ...(node?.setup ?? [])]));
  add(t("missionGuide.victory"), part("victory", node?.victory));
  add(t("missionGuide.defeat"), part("defeat", undefined));
  add(t("missionGuide.counts"), [
    {
      kind: "paragraph",
      text: t(`missionGuide.victoryPoints.${victoryPointsUse(campaign, input.scenarioId)}`),
    },
  ]);
  add(t("missionGuide.campaignRules"), book && pages ? campaignRulesOf(book, pages) : []);
  return sections;
}
