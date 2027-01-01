/**
 * Pack campaigns (docs/custom-content-packs.md §11.10): the record a pack's `campaigns/*.json` holds, and the checks
 * `validatePack` runs on it. A campaign is data only: the engine's plain-JSON `CampaignDefinition` plus a display and
 * content record, so a pack adds a campaign without touching the engine. Browser-safe (no Node imports).
 */
import {
  CAMPAIGNS,
  campaignDefinitionProblems,
  cardIdsIn,
  isBaseEncounterSetId,
  isBaseScenarioId,
  opsOfKind,
} from "@mc/cards";
import {
  PACK_STORY_LANGUAGES,
  isSafePackPath,
  webpSize,
  type PackCampaignOf,
  type EncounterSet,
  type Scenario,
} from "@mc/content";
import type { CampaignDefinition } from "@mc/engine";

/** One entry of a pack's `campaigns/*.json`: the display record, the content record, the definition and the story. */
export type PackCampaign = PackCampaignOf<CampaignDefinition>;

/** What a campaign's references are checked against, and where its problems go. */
export interface CampaignCheckInput {
  readonly packId: string;
  readonly campaigns: readonly unknown[];
  /** Ids of the pack's own scenarios and encounter sets, and the card codes a step may name. */
  readonly packScenarioIds: ReadonlySet<string>;
  readonly packSetIds: ReadonlySet<string>;
  readonly isCardId: (code: string) => boolean;
  readonly required: { readonly scenarios: readonly Scenario[]; readonly encounterSets: readonly EncounterSet[] };
  /** The paths `pack.json` lists, for a campaign's art. */
  readonly listedFiles: ReadonlySet<string>;
  /** A pack file's bytes, for the checks that read a picture's header (a story page's size). */
  readonly fileBytes?: (path: string) => Uint8Array | undefined;
  readonly add: (path: string, message: string) => void;
}

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** Whether a value is plain JSON: no `undefined`, function, NaN, Infinity, class instance, Map or Set anywhere. */
export function isPlainJson(value: unknown): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isPlainJson);
  if (isObj(value)) {
    const proto = Object.getPrototypeOf(value) as unknown;
    return (proto === Object.prototype || proto === null) && Object.values(value).every(isPlainJson);
  }
  return false;
}

/** Ops and fields the first version of pack campaigns leaves out (a market, roles, composition), by what to say. */
const LIMITED_OPS: Readonly<Record<string, string>> = {
  spend: "spending a currency (a market or shop) is not available to a pack campaign yet",
  composeVillain: "choosing a villain between games is not available to a pack campaign yet",
  composeEncounterSets: "composing encounter sets between games is not available to a pack campaign yet",
};

/** Checks a pack's campaigns; every problem goes through `input.add` with the path `campaigns/<id>`. */
export function checkPackCampaigns(input: CampaignCheckInput): void {
  const { add } = input;
  const ids = new Set<string>();
  const requiredScenarioIds = new Set(input.required.scenarios.map((scenario) => scenario.id as string));
  const requiredSetIds = new Set(input.required.encounterSets.map((set) => set.id as string));
  for (const [index, entry] of input.campaigns.entries()) {
    if (!isObj(entry)) {
      add(`campaigns[${index}]`, "must be a campaign object");
      continue;
    }
    const id = typeof entry.id === "string" ? entry.id : "";
    const at = `campaigns/${id || index}`;
    if (input.packId === "" || !id.startsWith(`${input.packId}-`) || id.length === input.packId.length + 1)
      add(at, `campaign id must be "${input.packId}-<name>"`);
    if (Object.hasOwn(CAMPAIGNS, id)) add(at, "campaign id is a base-game campaign id (the base game always wins)");
    if (ids.has(id)) add(at, "campaign id is used by two campaigns");
    ids.add(id);
    for (const field of ["name", "description"] as const) {
      if (!text(entry[field])) add(at, `${field} must be a non-empty string`);
    }
    if (entry.tagline !== undefined && !text(entry.tagline)) add(at, "tagline must be a non-empty string");
    if (!text(entry.version)) add(at, "version must be a non-empty string");

    const definition = entry.definition;
    if (!isObj(definition)) {
      add(at, "definition must be a campaign definition object");
      continue;
    }
    if (!isPlainJson(definition)) add(at, "definition must be plain JSON (no undefined, functions or NaN)");
    if (definition.campaignId !== id) add(at, `definition.campaignId must equal the campaign's id "${id}"`);
    if (definition.version !== entry.version) add(at, "definition.version must equal the campaign's version");

    const problems = campaignDefinitionProblems(definition as unknown as CampaignDefinition, {
      isCardId: input.isCardId,
      isScenarioId: (scenarioId) =>
        input.packScenarioIds.has(scenarioId) || isBaseScenarioId(scenarioId) || requiredScenarioIds.has(scenarioId),
    });
    for (const problem of problems) add(at, problem);
    // The structure below reads the graph; a definition the generic check could not read has nothing to limit.
    if (!isReadable(definition)) continue;
    const readable = definition as unknown as CampaignDefinition;
    try {
      checkLimits(at, readable, add);
      checkSetAsideCards(at, readable, input.isCardId, add);
      checkElimination(at, readable, input.isCardId, add);
      checkHeroSwitch(at, readable, input.isCardId, add);
      checkRecord(at, entry, readable, input, requiredSetIds);
      checkStory(at, entry, readable, add, input.listedFiles, input.fileBytes);
    } catch (error) {
      add(at, `could not be checked: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (entry.art !== undefined) {
      const cover = isObj(entry.art) ? entry.art.cover : undefined;
      if (!isObj(entry.art) || (cover !== undefined && (typeof cover !== "string" || !isSafePackPath(cover))))
        add(at, "art must be { cover?: a pack file path, extras?: a list }");
      else if (typeof cover === "string" && !input.listedFiles.has(cover))
        add(at, `art.cover "${cover}" is not a listed file`);
      if (isObj(entry.art) && entry.art.extras !== undefined)
        checkExtras(at, entry.art.extras, readable.graph.nodes.length, add, input.listedFiles, input.fileBytes);
    }
  }
}

/**
 * Whether the definition has the shape the checks below read: a graph of node objects with list setup and victory, and a
 * list of log field objects. The generic check has already said what is wrong with one that does not.
 */
function isReadable(definition: Obj): boolean {
  const graph = definition.graph;
  const listOfObjects = (value: unknown): boolean => Array.isArray(value) && value.every(isObj);
  return (
    isObj(graph) &&
    listOfObjects(graph.nodes) &&
    (graph.nodes as Obj[]).every((node) => Array.isArray(node.setup) && Array.isArray(node.victory)) &&
    listOfObjects(definition.logFields)
  );
}

/** The first version's limits (§11.10), each as a sentence naming what to change. */
function checkLimits(at: string, definition: CampaignDefinition, add: (path: string, message: string) => void): void {
  const graph = definition.graph;
  if (graph.kind !== "linear")
    add(at, `the graph must be "linear" (a "${String(graph.kind)}" graph is not available yet)`);
  for (const node of graph.nodes) {
    const name = `node "${String(node.id)}"`;
    if (node.scenario?.kind !== "fixed") add(at, `${name}: the scenario must be "fixed" (a named scenario record)`);
    if (node.composition !== undefined && node.composition.length > 0)
      add(at, `${name}: composition (choosing a villain or sets between games) is not available yet`);
    if (node.requiredModularSetIds !== undefined && node.requiredModularSetIds.length > 0)
      add(at, `${name}: requiredModularSetIds is not available yet`);
  }
  const everything: unknown = [
    definition.everyNodeSetup,
    definition.everyNodeVictory,
    definition.conditionalInstructions,
    definition.logUpgrades,
    definition.loss,
    graph.nodes,
  ];
  for (const [kind, message] of Object.entries(LIMITED_OPS)) {
    if (opsOfKind(everything, kind).length > 0) add(at, message);
  }
  if (opsOfKind(everything, "perSeatSet").length > 0)
    add(at, "a per-seat set (an expert campaign's numbered sets) is not available yet");
  if (JSON.stringify(everything).includes('"unitCostExactly"'))
    add(at, "a Unit Cost filter (a market) is not available yet");
  // `retry: "free"` skips every node's defeat block (`applyCampaignResult`), so an instruction in one never runs: the
  // expert campaign's "the players lose the campaign" (`endCampaign`) needs `retry: "byInstruction"`.
  const loss: unknown = definition.loss;
  if (
    isObj(loss) &&
    loss.retry === "free" &&
    graph.nodes.some((node) => Array.isArray(node.defeat) && node.defeat.length > 0)
  )
    add(at, 'a node has defeat instructions, which loss.retry "free" never runs (use "byInstruction")');
  // A log upgrade is a throwaway run that may only rewrite log data (`applyLogUpgrades`), so cards it set aside would be lost.
  if (opsOfKind(definition.logUpgrades, "setAsideCards").length > 0)
    add(at, "a log upgrade cannot set cards aside (put the setAsideCards op in a Setup or Victory instruction)");
}

/**
 * `offerHeroSwitch` names a hero identity a seat may switch to, and `seatPlays` one a seat may play: both must be cards
 * of the game, a required pack or this pack. An offer's `record` writes per-seat fields of the right type (the engine
 * throws when the player takes the switch otherwise), and its `keepGrants` is one the engine knows.
 */
function checkHeroSwitch(
  at: string,
  definition: CampaignDefinition,
  isCardId: (code: string) => boolean,
  add: (path: string, message: string) => void,
): void {
  const everything: unknown = [
    definition.everyNodeSetup,
    definition.everyNodeVictory,
    definition.conditionalInstructions,
    definition.graph.nodes,
  ];
  const identity = (op: Obj, what: string): void => {
    if (typeof op.identity !== "string" || !isCardId(op.identity))
      add(at, `${what} names identity "${String(op.identity)}", which the game does not have`);
  };
  for (const op of opsOfKind(everything, "seatPlays")) identity(op, "seatPlays");
  for (const op of opsOfKind(everything, "offerHeroSwitch")) {
    identity(op, "offerHeroSwitch");
    if (op.seat !== "self" && op.seat !== "each") add(at, 'offerHeroSwitch seat must be "self" or "each"');
    if (op.keepGrants !== undefined && !["legal", "none", "all"].includes(op.keepGrants as string))
      add(at, 'offerHeroSwitch keepGrants must be "legal", "none" or "all"');
    for (const write of Array.isArray(op.record) ? (op.record as unknown[]) : []) {
      const declared = isObj(write) ? definition.logFields.find((field) => field.id === write.field) : undefined;
      if (!isObj(write) || declared === undefined) {
        add(at, "offerHeroSwitch record must write declared log fields");
        continue;
      }
      const type = declared.type.kind;
      const fits =
        (type === "number" && typeof write.value === "number") ||
        (type === "flag" && typeof write.value === "boolean") ||
        ((type === "text" || type === "choice") && typeof write.value === "string");
      if (declared.scope !== "perSeat")
        add(at, `offerHeroSwitch record writes "${declared.id}", which is not a per-seat field`);
      else if (!fits)
        add(at, `offerHeroSwitch record writes a ${typeof write.value} to ${type} field "${declared.id}"`);
    }
  }
}

/**
 * An elimination policy (a defeated player sits out the Victory steps, an expert campaign's rule): its trace entry is
 * named and cited like an instruction, and the field it rejoins a seat through is a per-seat number the engine writes
 * (it throws at the first win otherwise). Its rejoin draw may name cards, which must exist.
 */
function checkElimination(
  at: string,
  definition: CampaignDefinition,
  isCardId: (code: string) => boolean,
  add: (path: string, message: string) => void,
): void {
  const policy: unknown = definition.elimination;
  if (policy === undefined) return;
  if (!isObj(policy)) {
    add(at, "elimination must be an elimination policy object");
    return;
  }
  for (const field of ["id", "text", "citation"] as const) {
    if (!text(policy[field])) add(at, `elimination.${field} must be a non-empty string`);
  }
  const rejoin = policy.rejoinAtPrintedHitPoints;
  if (rejoin !== undefined) {
    const named = isObj(rejoin) ? rejoin.field : undefined;
    const declared = definition.logFields.find((field) => field.id === named);
    if (typeof named !== "string" || declared === undefined)
      add(at, "elimination.rejoinAtPrintedHitPoints.field must name a declared log field");
    else if (declared.scope !== "perSeat" || declared.type.kind !== "number")
      add(at, `elimination.rejoinAtPrintedHitPoints.field "${named}" must be a per-seat number field`);
  }
  if (policy.rejoinGrant !== undefined && rejoin === undefined)
    add(at, "elimination.rejoinGrant needs rejoinAtPrintedHitPoints (it is the price of that rejoin)");
  for (const card of cardIdsIn(policy.rejoinGrant)) {
    if (!isCardId(card)) add(at, `elimination.rejoinGrant names card "${card}", which the game does not have`);
  }
}

/**
 * `setAsideCards` brings a card in from outside the game, so a literal id must be a card of the game, a required pack or
 * this pack (the engine throws "not in the card pool" at the between-games step otherwise), and `copies` a literal count.
 */
function checkSetAsideCards(
  at: string,
  definition: CampaignDefinition,
  isCardId: (code: string) => boolean,
  add: (path: string, message: string) => void,
): void {
  const everything: unknown = [
    definition.everyNodeSetup,
    definition.everyNodeVictory,
    definition.conditionalInstructions,
    definition.graph.nodes,
  ];
  for (const op of opsOfKind(everything, "setAsideCards")) {
    for (const value of Array.isArray(op.cards) ? (op.cards as unknown[]) : []) {
      if (!isObj(value) || value.kind !== "const") continue;
      for (const card of Array.isArray(value.value) ? (value.value as unknown[]) : [value.value]) {
        if (typeof card !== "string" || !isCardId(card))
          add(at, `setAsideCards names card "${String(card)}", which the game does not have`);
      }
    }
    const copies = op.copies;
    if (isObj(copies) && copies.kind === "const" && !(Number.isInteger(copies.value) && (copies.value as number) >= 0))
      add(at, "setAsideCards copies must be a whole number of 0 or more");
  }
}

/** The content record: the scenarios it lists are the nodes' in order, and its campaign sets are real and not base. */
function checkRecord(
  at: string,
  entry: Obj,
  definition: CampaignDefinition,
  input: CampaignCheckInput,
  requiredSetIds: ReadonlySet<string>,
): void {
  const { add } = input;
  const record = entry.record;
  if (!isObj(record)) {
    add(at, "record must be { scenarioIds, campaignSetIds }");
    return;
  }
  const nodeScenarios = definition.graph.nodes.flatMap((node) =>
    node.scenario?.kind === "fixed" ? [String(node.scenario.scenarioId)] : [],
  );
  const listed: unknown = record.scenarioIds;
  if (!Array.isArray(listed) || listed.some((scenarioId) => typeof scenarioId !== "string"))
    add(at, "record.scenarioIds must be a list of scenario ids");
  else if (listed.join("\n") !== nodeScenarios.join("\n"))
    add(at, `record.scenarioIds must list the nodes' scenarios in order: ${nodeScenarios.join(", ")}`);
  const sets: unknown = record.campaignSetIds;
  if (!Array.isArray(sets) || sets.some((setId) => typeof setId !== "string")) {
    add(at, "record.campaignSetIds must be a list of encounter set ids (empty is fine)");
  } else {
    for (const setId of sets as string[]) {
      if (isBaseEncounterSetId(setId)) add(at, `record.campaignSetIds: "${setId}" is a base-game set`);
      else if (!input.packSetIds.has(setId) && !requiredSetIds.has(setId))
        add(at, `record.campaignSetIds: "${setId}" is not an encounter set of this pack or a required pack`);
    }
    const own = new Set(sets as string[]);
    for (const source of opsOfKind(
      [
        definition.everyNodeSetup,
        definition.everyNodeVictory,
        definition.conditionalInstructions,
        definition.logUpgrades,
        definition.graph,
      ],
      "campaignSet",
    )) {
      if (!own.has(String(source.encounterSetId)))
        add(at, `draws from "${String(source.encounterSetId)}", which is not in record.campaignSetIds`);
    }
  }
  if (record.prohibited !== undefined && !isObj(record.prohibited)) add(at, "record.prohibited must be an object");
}

const SPEAKERS = ["narrator", "villain", "npc"];

/** A story page is a WebP, like the store cover: `mc-pack build` reads its size from the file header. */
const PAGE_PICTURE = /\.webp$/i;
/** The tallest a story page may be, in pixels: a page is held as one texture while it is read. */
const PAGE_MAX_HEIGHT = 3200;

/**
 * `story.comic` (#1227): groups of comic pages, each at a point of the campaign (`before` / `after` an issue number, or
 * `end`). Every page is a listed picture file with its pixel size, listed once in the whole story; an issue number is
 * a node's 1-based position, so it must be within the graph.
 */
function checkStoryComic(
  at: string,
  comic: unknown,
  issueCount: number,
  add: (path: string, message: string) => void,
  listedFiles: ReadonlySet<string>,
  fileBytes?: (path: string) => Uint8Array | undefined,
): void {
  if (!Array.isArray(comic) || comic.length === 0) {
    add(at, "story.comic must be a non-empty list of { at, pages }");
    return;
  }
  const seen = new Set<string>();
  for (const [index, group] of (comic as unknown[]).entries()) {
    const where = `story.comic[${index}]`;
    if (!isObj(group)) {
      add(at, `${where} must be { at, pages }`);
      continue;
    }
    const point = group.at;
    const number = isObj(point) ? (point.before ?? point.after) : undefined;
    const keys = isObj(point) ? Object.keys(point) : [];
    if (!isObj(point) || keys.length !== 1 || !["before", "after", "end"].includes(keys[0]!)) {
      add(at, `${where}.at must be { before: N }, { after: N } or { end: true }`);
    } else if (keys[0] === "end") {
      if (point.end !== true) add(at, `${where}.at.end must be true`);
    } else if (!Number.isInteger(number) || (number as number) < 1 || (number as number) > issueCount) {
      add(at, `${where}.at.${keys[0]} must be an issue number from 1 to ${issueCount}, the campaign's last node`);
    }
    if (!Array.isArray(group.pages) || group.pages.length === 0) {
      add(at, `${where}.pages must be a non-empty list of pages`);
      continue;
    }
    for (const [pageIndex, page] of (group.pages as unknown[]).entries()) {
      const label = `${where}.pages[${pageIndex}]`;
      if (!isObj(page) || typeof page.file !== "string" || !isSafePackPath(page.file)) {
        add(at, `${label} must be { file: a pack file path, width, height, credit? }`);
        continue;
      }
      if (!listedFiles.has(page.file)) add(at, `${label} file "${page.file}" is not a listed file`);
      else if (!PAGE_PICTURE.test(page.file)) add(at, `${label} file "${page.file}" must be a .webp picture`);
      if (seen.has(page.file)) add(at, `${label} file "${page.file}" is listed twice in the story`);
      seen.add(page.file);
      for (const field of ["width", "height"] as const) {
        const size = page[field];
        if (!Number.isInteger(size) || (size as number) < 1)
          add(at, `${label} ${field} must be a positive whole number (mc-pack build fills it from the file)`);
      }
      if (Number.isInteger(page.height) && (page.height as number) > PAGE_MAX_HEIGHT)
        add(at, `${label} is ${String(page.height)} pixels tall: a story page may be at most ${PAGE_MAX_HEIGHT}`);
      const bytes = listedFiles.has(page.file) ? fileBytes?.(page.file) : undefined;
      if (bytes) {
        const actual = webpSize(bytes);
        if (!actual) add(at, `${label} file "${page.file}" is not a WebP picture`);
        else if (actual.width !== page.width || actual.height !== page.height)
          add(
            at,
            `${label} says ${String(page.width)}x${String(page.height)} but "${page.file}" is ${actual.width}x${actual.height}`,
          );
      }
      if (page.credit !== undefined && !text(page.credit)) add(at, `${label} credit must be text`);
    }
  }
}

/** `art.extras`: pictures Extras ▸ Artwork opens as the campaign is won, each a listed file, once, at a point it has. */
function checkExtras(
  at: string,
  extras: unknown,
  issueCount: number,
  add: (path: string, message: string) => void,
  listedFiles: ReadonlySet<string>,
  fileBytes?: (path: string) => Uint8Array | undefined,
): void {
  if (!Array.isArray(extras) || extras.length === 0) {
    add(at, "art.extras must be a non-empty list of { file, title, at }");
    return;
  }
  const seen = new Set<string>();
  for (const [index, extra] of (extras as unknown[]).entries()) {
    const where = `art.extras[${index}]`;
    if (!isObj(extra) || typeof extra.file !== "string" || !isSafePackPath(extra.file)) {
      add(at, `${where} must be { file: a pack file path, title, at, credit?, translations? }`);
      continue;
    }
    if (!listedFiles.has(extra.file)) add(at, `${where} file "${extra.file}" is not a listed file`);
    else if (!PAGE_PICTURE.test(extra.file)) add(at, `${where} file "${extra.file}" must be a .webp picture`);
    else {
      const bytes = fileBytes?.(extra.file);
      if (bytes && !webpSize(bytes)) add(at, `${where} file "${extra.file}" is not a WebP picture`);
    }
    if (seen.has(extra.file)) add(at, `${where} file "${extra.file}" is listed twice`);
    seen.add(extra.file);
    if (!text(extra.title)) add(at, `${where}.title must be text`);
    if (extra.credit !== undefined && !text(extra.credit)) add(at, `${where}.credit must be text`);
    const point = extra.at;
    const keys = isObj(point) ? Object.keys(point) : [];
    if (!isObj(point) || keys.length !== 1 || (point.end !== true && keys[0] !== "after"))
      add(at, `${where}.at must be { after: N } or { end: true }`);
    else if (
      keys[0] === "after" &&
      (!Number.isInteger(point.after) || (point.after as number) < 1 || (point.after as number) > issueCount)
    )
      add(at, `${where}.at.after must be an issue number from 1 to ${issueCount}, the campaign's last node`);
    if (extra.translations === undefined) continue;
    const fine =
      isObj(extra.translations) &&
      Object.entries(extra.translations).every(
        ([language, words]) => PACK_STORY_LANGUAGES.includes(language) && isObj(words) && text(words.title),
      );
    if (!fine) add(at, `${where}.translations must be { ${PACK_STORY_LANGUAGES.join(" | ")}: { title } }`);
  }
}

/** The optional story: node ids that exist, non-empty text, and only the speakers the client knows. */
function checkStory(
  at: string,
  entry: Obj,
  definition: CampaignDefinition,
  add: (path: string, message: string) => void,
  listedFiles: ReadonlySet<string> = new Set(),
  fileBytes?: (path: string) => Uint8Array | undefined,
): void {
  const story = entry.story;
  if (story === undefined) return;
  if (!isObj(story)) {
    add(at, "story must be an object");
    return;
  }
  if (story.comic !== undefined)
    checkStoryComic(at, story.comic, definition.graph.nodes.length, add, listedFiles, fileBytes);
  if (!text(story.blurb)) add(at, "story.blurb must be a non-empty string");
  if (story.rosterBanner !== undefined && !text(story.rosterBanner)) add(at, "story.rosterBanner must be text");
  const nodeIds = new Set(definition.graph.nodes.map((node) => String(node.id)));
  const line = (where: string, value: unknown): void => {
    if (!isObj(value) || !text(value.text) || !isObj(value.speaker) || !SPEAKERS.includes(String(value.speaker.kind))) {
      add(at, `${where} must be { speaker: narrator | villain | npc, text }`);
    } else if (value.speaker.kind === "npc" && !text(value.speaker.name))
      add(at, `${where}: an npc speaker needs a name`);
  };
  if (story.issues !== undefined) {
    if (!Array.isArray(story.issues)) add(at, "story.issues must be a list");
    const seen = new Set<string>();
    for (const issue of Array.isArray(story.issues) ? (story.issues as unknown[]) : []) {
      if (!isObj(issue)) {
        add(at, "every story issue must be an object");
        continue;
      }
      // The client finds an issue's story by the node's exact id, so it is that string, never a number standing in for it.
      if (!text(issue.nodeId)) {
        add(at, "every story issue needs a nodeId, the node id as a string");
        continue;
      }
      const nodeId = issue.nodeId;
      if (!nodeIds.has(nodeId)) add(at, `story issue names node "${nodeId}", which the campaign does not have`);
      if (seen.has(nodeId)) add(at, `story has two issues for node "${nodeId}"`);
      seen.add(nodeId);
      for (const field of ["title", "villain"] as const) {
        if (!text(issue[field])) add(at, `story issue "${nodeId}": ${field} must be text`);
      }
      for (const field of ["blurb", "rewindTaunt"] as const) {
        if (issue[field] !== undefined && !text(issue[field]))
          add(at, `story issue "${nodeId}": ${field} must be text`);
      }
      for (const field of ["briefing", "aftermath"] as const) {
        if (issue[field] !== undefined) line(`story issue "${nodeId}": ${field}`, issue[field]);
      }
    }
  }
  const finale = story.finale;
  if (finale !== undefined) {
    if (
      !isObj(finale) ||
      !text(finale.caption) ||
      !text(finale.headline) ||
      !text(finale.villainLine) ||
      !Array.isArray(finale.heroLines) ||
      finale.heroLines.length === 0 ||
      finale.heroLines.some((heroLine) => !text(heroLine))
    )
      add(at, "story.finale must be { caption, headline, villainLine, heroLines: [text, ...] }");
  }
  if (story.translations !== undefined) {
    const english = new Set(
      (Array.isArray(story.issues) ? (story.issues as unknown[]) : []).flatMap((issue) =>
        isObj(issue) && text(issue.nodeId) ? [issue.nodeId] : [],
      ),
    );
    checkStoryTranslations(at, story.translations, nodeIds, english, story.finale !== undefined, line, add);
  }
}

/** The fields a translated issue and a translated finale may give: the English ones' words, nothing else. */
const ISSUE_TRANSLATION_FIELDS: ReadonlySet<string> = new Set([
  "nodeId",
  "title",
  "villain",
  "blurb",
  "briefing",
  "aftermath",
  "rewindTaunt",
]);
const FINALE_TRANSLATION_FIELDS: ReadonlySet<string> = new Set(["caption", "headline", "villainLine", "heroLines"]);

/**
 * `story.translations` (#1275): by language code, the story's words in that language. Every field is optional (one left
 * out reads in English) and checked as its English field is; an issue names a node the campaign has, once, whose
 * English issue is in `story.issues`.
 */
function checkStoryTranslations(
  at: string,
  translations: unknown,
  nodeIds: ReadonlySet<string>,
  englishIssues: ReadonlySet<string>,
  hasFinale: boolean,
  line: (where: string, value: unknown) => void,
  add: (path: string, message: string) => void,
): void {
  if (!isObj(translations) || Object.keys(translations).length === 0) {
    add(at, `story.translations must be { ${PACK_STORY_LANGUAGES.join(" | ")}: { … } }`);
    return;
  }
  for (const [language, translation] of Object.entries(translations)) {
    const where = `story.translations.${language}`;
    if (!PACK_STORY_LANGUAGES.includes(language)) {
      add(
        at,
        `${where}: "${language}" is not a language the game has (${PACK_STORY_LANGUAGES.join(", ")}; English is the story's own fields)`,
      );
      continue;
    }
    if (!isObj(translation)) {
      add(at, `${where} must be an object`);
      continue;
    }
    const known = new Set(["tagline", "blurb", "rosterBanner", "issues", "finale"]);
    for (const key of Object.keys(translation)) {
      if (!known.has(key)) add(at, `${where}: "${key}" is not a story field that can be translated`);
    }
    for (const field of ["tagline", "blurb", "rosterBanner"] as const) {
      if (translation[field] !== undefined && !text(translation[field])) add(at, `${where}.${field} must be text`);
    }
    if (translation.issues !== undefined) {
      if (!Array.isArray(translation.issues)) add(at, `${where}.issues must be a list`);
      const seen = new Set<string>();
      for (const issue of Array.isArray(translation.issues) ? (translation.issues as unknown[]) : []) {
        if (!isObj(issue)) {
          add(at, `${where}: every issue must be an object`);
          continue;
        }
        // The client matches a translated issue to its English one by the exact id, so it must be the same string.
        if (!text(issue.nodeId)) {
          add(at, `${where}: every issue needs a nodeId, the node id as a string`);
          continue;
        }
        const nodeId = issue.nodeId;
        const label = `${where} issue "${nodeId}"`;
        if (!nodeIds.has(nodeId)) add(at, `${where} issue names node "${nodeId}", which the campaign does not have`);
        else if (!englishIssues.has(nodeId))
          add(at, `${where} issue "${nodeId}" has no English issue in story.issues to translate`);
        if (seen.has(nodeId)) add(at, `${where} has two issues for node "${nodeId}"`);
        seen.add(nodeId);
        for (const key of Object.keys(issue)) {
          if (!ISSUE_TRANSLATION_FIELDS.has(key))
            add(at, `${label}: "${key}" is not an issue field that can be translated`);
        }
        for (const field of ["title", "villain", "blurb", "rewindTaunt"] as const) {
          if (issue[field] !== undefined && !text(issue[field])) add(at, `${label}: ${field} must be text`);
        }
        for (const field of ["briefing", "aftermath"] as const) {
          if (issue[field] !== undefined) line(`${label}: ${field}`, issue[field]);
        }
      }
    }
    const finale = translation.finale;
    if (isObj(finale)) {
      for (const key of Object.keys(finale)) {
        if (!FINALE_TRANSLATION_FIELDS.has(key)) add(at, `${where}.finale: "${key}" is not a finale field`);
      }
    }
    if (finale !== undefined) {
      const fine =
        isObj(finale) &&
        (["caption", "headline", "villainLine"] as const).every(
          (field) => finale[field] === undefined || text(finale[field]),
        ) &&
        (finale.heroLines === undefined ||
          (Array.isArray(finale.heroLines) &&
            finale.heroLines.length > 0 &&
            finale.heroLines.every((heroLine) => text(heroLine))));
      if (!fine) add(at, `${where}.finale must be { caption?, headline?, villainLine?, heroLines?: [text, ...] }`);
      // Like an issue, a translated finale lays its words over the English one, so there must be one to translate.
      else if (!hasFinale) add(at, `${where}.finale has no English story.finale to translate`);
    }
  }
}

/** The campaign records of an input's `campaigns` list that are well formed enough to list; `validatePack` says the rest. */
export function packCampaignsOf(campaigns: readonly unknown[] | undefined): readonly PackCampaign[] {
  return (campaigns ?? []).filter(
    (entry): entry is PackCampaign =>
      isObj(entry) && typeof entry.id === "string" && isObj(entry.definition) && isObj(entry.record),
  );
}
