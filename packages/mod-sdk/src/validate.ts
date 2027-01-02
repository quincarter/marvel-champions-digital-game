import { deckLimitsOf, isLiftablePlayerCard } from "./pack-deck-lifts.js";
import { packModularSetIds } from "./pack-modular-sets.js";
import {
  PLAYABLE_DEPS,
  customScenarioProblems,
  isBaseEncounterSetId,
  isBaseScenarioId,
  printedXCostClashes,
  lastingAmountProblems,
  playedEventCostProblems,
  validateDefinition,
} from "@mc/cards";
import {
  PACK_COVER_MAX_BYTES,
  packAchievementProblems,
  packSettingProblems,
  packLinkProblems,
  packCatalogFieldProblems,
  PACK_HOUSE_RULE_CHANGES,
  PACK_HOUSE_RULE_MODES,
  PACK_KINDS,
  PACK_PERMISSION_STATUSES,
  PACK_SCHEMA_VERSION,
  PLAYABLE_CARDS,
  customCardPrefix,
  isLanguageTag,
  isPackCoverPath,
  isPackId,
  isSafePackPath,
  officialFaceOfCode,
  officialCardsByPictureCode,
  houseRuleMayRebuild,
  packStagedPictureCodes,
  parsePackCardImagePath,
  identityPrintingErrors,
  validateCard,
  validateEncounterSet,
  validateScenario,
  validateStarterDeck,
  webpSize,
  type AnyCard,
  type DeckLiftKind,
  type EncounterSet,
  type PackHouseRuleMode,
  type PackIdentityPrinting,
  type PackManifest,
  type Scenario,
  type StarterDeck,
} from "@mc/content";
import type { AbilityDefinition, AbilityRegistry } from "@mc/engine";
import { checkPackCampaigns } from "./campaigns.js";
import {
  RELEASED_TRIGGER_OPTION_FIELD_KEYS,
  SUPPORTED_DSL_FEATURES,
  campaignDefinitionsOf,
  dslFeatures,
} from "./features.js";
import { PACK_ABILITY_ID } from "./define.js";
import { sha256Hex } from "./sha256.js";

/**
 * What kind of problem an issue is. Absent means a plain defect. `"unscripted-ability"` means the pack is otherwise
 * well formed but a card names an ability nobody has written yet: the normal state of a pack converted from card data
 * (`importMarvelCdbPack`) before its scripts exist. Tools list these apart from real defects (`splitIssues`).
 * `"unsupported-feature"` means the pack uses or lists a DSL feature this build lacks: it needs a newer app, not a fix.
 */
export type PackIssueCategory = "unscripted-ability" | "unsupported-feature";

/** One problem `validatePack` found: where (a manifest field, a file path, a card code) and what. */
export interface PackIssue {
  readonly path: string;
  readonly message: string;
  readonly category?: PackIssueCategory;
}

/** Whether an issue is only "this ability is not scripted yet". */
export const isUnscriptedAbilityIssue = (issue: PackIssue): boolean => issue.category === "unscripted-ability";

/** Splits issues into the unscripted-ability ones and every other (real) defect. */
export function splitIssues(issues: readonly PackIssue[]): {
  readonly unscripted: readonly PackIssue[];
  readonly defects: readonly PackIssue[];
} {
  return {
    unscripted: issues.filter(isUnscriptedAbilityIssue),
    defects: issues.filter((issue) => !isUnscriptedAbilityIssue(issue)),
  };
}

/** A pack held in memory: the manifest, every file by path (except `pack.json`) and the parsed data files. */
export interface PackInput {
  readonly manifest: PackManifest;
  /** Every file of the pack except `pack.json`, by its path inside the pack. */
  readonly files: ReadonlyMap<string, Uint8Array>;
  readonly cards: readonly AnyCard[];
  /** The pack's own abilities, keyed `x.<pack-id>.<card number>.<slug>`. */
  readonly abilities: AbilityRegistry;
  readonly decks?: readonly StarterDeck[];
  readonly scenarios?: readonly unknown[];
  /** The pack's own `EncounterSet` records (a nemesis set, a modular set, a scenario's own set): ids `<pack-id>-<name>`. */
  readonly encounterSets?: readonly EncounterSet[];
  /** The pack's campaigns (`PackCampaign`, docs/custom-content-packs.md §11.10), validated by `validatePack`. */
  readonly campaigns?: readonly unknown[];
  /** Alternate printings of identities the pack does not own (`PackIdentityPrinting`, issue #1186). */
  readonly printings?: readonly PackIdentityPrinting[];
}

/** What a pack is checked against: the base game's abilities and card codes, and the DSL features the client has. */
export interface ValidateOptions {
  readonly baseAbilities?: AbilityRegistry;
  readonly baseCardCodes?: ReadonlySet<string>;
  /** The base game's card records, which a house rule's codes must name (`officialFaceOfCode`). Default: the pool. */
  readonly baseCards?: readonly AnyCard[];
  readonly supportedFeatures?: readonly string[];
  /**
   * How `requires.dslFeatures` is checked against the features the pack's abilities use. `"exact"` (the default, for
   * `mc-pack build` / `validate` and the registry): it must list exactly them, so an older app can refuse what it
   * lacks. `"supported"` (an app loading an installed pack, #1581): both lists need only be features this build
   * supports. A published zip never changes, so a later SDK that reads the same abilities a little differently (a new
   * query field, a reclassified key) must not stop an app from loading a pack it can run.
   */
  readonly declaredFeatures?: "exact" | "supported";
  /**
   * The card codes of the packs this one lists in `requires.packs`, so its decks and cards may name them. Without
   * it, only the pack's own cards and the base game's are known.
   */
  readonly requiredPackCards?: ReadonlySet<string>;
  /**
   * The cards and encounter sets of the packs this one lists in `requires.packs`, so a scenario may name their villain,
   * main scheme and sets (a recommended modular set of a required pack), and a card may join a required pack's set.
   */
  readonly requiredPackContent?: {
    readonly cards: readonly AnyCard[];
    readonly encounterSets: readonly EncounterSet[];
    /** The scenarios of the required packs, so a campaign may play one. */
    readonly scenarios?: readonly Scenario[];
  };
}

export const REQUIRED_PACK_FILES: readonly string[] = ["CREDITS.md", "PERMISSION.md"];

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const CARD_NUMBER = /^\d+[a-z]?$/;
const SHA256 = /^[0-9a-f]{64}$/;

let defaultBaseCodes: ReadonlySet<string> | undefined;
const baseCodes = (): ReadonlySet<string> => (defaultBaseCodes ??= new Set(PLAYABLE_CARDS.map((card) => card.id)));
let defaultBaseCards: ReadonlyMap<string, AnyCard> | undefined;
const baseCardsById = (cards: readonly AnyCard[] | undefined): ReadonlyMap<string, AnyCard> =>
  cards
    ? new Map(cards.map((card) => [card.id as string, card]))
    : (defaultBaseCards ??= new Map(PLAYABLE_CARDS.map((card) => [card.id as string, card])));

type Add = (path: string, message: string, category?: PackIssueCategory) => void;
type Obj = Record<string, unknown>;

const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const has = (record: object, key: string): boolean => Object.hasOwn(record, key);
const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Checks a pack against docs/custom-content-packs.md §11.2. An empty list means the pack is valid. The input is
 * untrusted (a downloaded pack): it never throws on a malformed one, it reports it.
 */
export function validatePack(input: PackInput, options: ValidateOptions = {}): readonly PackIssue[] {
  const issues: PackIssue[] = [];
  const add: Add = (path, message, category) =>
    void issues.push(category ? { path, message, category } : { path, message });
  try {
    validateInto(input, options, add);
  } catch (error) {
    add("pack", `could not be checked: ${errorText(error)}`);
  }
  return issues;
}

/**
 * A name typed as the card face prints it, all capitals ("SUE STORM"): two or more words of letters and no lowercase
 * letter. Titles match exactly (`characterTitledAs`), so such a subtitle never matches `titled("Sue Storm")`. A single
 * capitalized word ("IPAC", "MACH-IV") or initials ("S.H.I.E.L.D.") is left alone.
 */
const writtenInCapitals = (value: string): boolean =>
  !/\p{Ll}/u.test(value) && value.split(/\s+/).filter((word) => /\p{Lu}{2,}/u.test(word)).length >= 2;

function validateInto(input: PackInput, options: ValidateOptions, add: Add): void {
  if (!isObj(input) || !isObj(input.manifest)) {
    add("pack.json", "must be a JSON object");
    return;
  }
  const baseAbilities = options.baseAbilities ?? PLAYABLE_DEPS.abilities;
  const baseCardCodes = options.baseCardCodes ?? baseCodes();
  const supported = new Set(options.supportedFeatures ?? SUPPORTED_DSL_FEATURES);
  const { manifest } = input;

  checkManifestFields(manifest, add);
  const packId = typeof manifest.id === "string" ? manifest.id : "";
  const prefix = customCardPrefix(packId);

  // Cards: custom codes under the pack's prefix, none twice, each passing the content schema's own checks.
  const cards: Obj[] = [];
  if (!Array.isArray(input.cards)) add("data/cards.json", "must be a list of cards");
  else {
    input.cards.forEach((card, index) => {
      if (isObj(card)) cards.push(card);
      else add(`cards[${index}]`, "must be a card object");
    });
  }
  const packCodes = new Set<string>();
  for (const card of cards) {
    const code = typeof card.id === "string" ? card.id : "";
    const at = `cards/${code || "?"}`;
    if (code === "") add(at, "card needs an id");
    else if (!code.startsWith(prefix)) add(at, `card code must start with "${prefix}"`);
    else if (!CARD_NUMBER.test(code.slice(prefix.length)))
      add(at, `card code must be "${prefix}<number>" with an optional face letter, e.g. "${prefix}01a"`);
    if (packCodes.has(code)) add(at, "card code is used by two cards");
    packCodes.add(code);
    runContentCheck(at, () => validateCard(card as unknown as AnyCard), add);
    for (const field of ["name", "subtitle"] as const) {
      const value = card[field];
      if (typeof value === "string" && writtenInCapitals(value))
        add(
          at,
          `${field} "${value}" is written in capitals: write it as the title reads in sentence text ("Sue Storm"), since a card that names a character by title matches it exactly`,
        );
    }
  }
  const knownCard = (code: string): boolean =>
    packCodes.has(code) || baseCardCodes.has(code) || (options.requiredPackCards?.has(code) ?? false);
  for (const card of cards) {
    const at = `cards/${String(card.id)}`;
    if (card.type === "hero_identity" && !knownCard(String(card.obligationCardId)))
      add(at, `obligationCardId "${String(card.obligationCardId)}" is in neither the pack nor the base game`);
    if (card.otherFaceId !== undefined && !knownCard(String(card.otherFaceId)))
      add(at, `otherFaceId "${String(card.otherFaceId)}" is in neither the pack nor the base game`);
  }
  // Two records of one double-sided card: each names the other, and when both list an encounter set the deal keeps the
  // record whose code sorts first as the card's front (`encounterCardsOf`), so the codes must say which face is which.
  const packCardByCode = new Map(cards.map((card) => [String(card.id), card] as const));
  const setsOf = (card: Obj): readonly unknown[] => (Array.isArray(card.encounterSetIds) ? card.encounterSetIds : []);
  for (const card of cards) {
    if (card.otherFaceId === undefined) continue;
    const other = packCardByCode.get(String(card.otherFaceId));
    if (other === undefined) continue;
    const at = `cards/${String(card.id)}`;
    if (String(other.otherFaceId) !== String(card.id))
      add(at, `otherFaceId names "${String(other.id)}", whose otherFaceId does not name this card back`);
    const code = String(card.id);
    const otherCode = String(other.id);
    // A villain or main scheme's other face is never dealt, whatever its code.
    const setupFace = [card.type, other.type].some((type) => type === "villain" || type === "main_scheme");
    if (code >= otherCode || setupFace || !setsOf(card).some((set) => setsOf(other).includes(set))) continue;
    const stem = code.slice(0, -1);
    if (!(code.endsWith("a") && otherCode === `${stem}b`))
      add(
        at,
        `this card and its other face "${otherCode}" both list an encounter set: give them the codes <code>a (front) and <code>b (back), since the deal keeps the face whose code sorts first`,
      );
  }
  // A set-aside list names a two-record card by its front: the deal and the set-aside filter both go by the front's code,
  // so a back named here would leave the front in the encounter deck too, two copies of one card.
  const faceRecords = faceRecordsOf(cards, options);
  for (const scenario of Array.isArray(input.scenarios) ? (input.scenarios as readonly Obj[]) : []) {
    if (!isObj(scenario)) continue;
    for (const cardId of Array.isArray(scenario.setAsideCardIds) ? (scenario.setAsideCardIds as unknown[]) : []) {
      const card = faceRecords.get(String(cardId));
      const front = card === undefined ? undefined : frontOfBackFace(card, faceRecords);
      if (front !== undefined) add(`scenarios/${String(scenario.id)}`, backFaceSetAside(cardId, front));
    }
  }

  // An identity's alternate printings (issue #1186) have codes of their own under the pack's prefix, which name their
  // abilities and pictures but no card.
  const printingCodes = new Set<string>();
  for (const card of cards) {
    if (card.type !== "hero_identity" || !Array.isArray(card.alternatePrintings)) continue;
    for (const printing of card.alternatePrintings as unknown[]) {
      const at = `cards/${String(card.id)}`;
      // A paired printing's alter-ego face (The Thing's 01d) has a picture code of its own too.
      for (const code of printingCodesOf(printing)) {
        if (!code.startsWith(prefix) || !CARD_NUMBER.test(code.slice(prefix.length)))
          add(at, `alternate printing code "${code}" must be "${prefix}<number>" with an optional face letter`);
        else if (packCodes.has(code) || printingCodes.has(code))
          add(at, `alternate printing code "${code}" is already used by a card or another printing`);
        printingCodes.add(code);
      }
    }
  }
  checkPackPrintings(input, prefix, printingCodes, packCodes, options, add);
  // The card numbers abilities may name: a double-sided card's other face (`01b` of card `01a`) shares its digits.
  const cardNumbers = new Set([...packCodes, ...printingCodes].map((code) => digitsOf(code.slice(prefix.length))));
  // Abilities: well-formed ids on one of the pack's cards, each passing the base DSL's own checks, none shadowing
  // the base game's.
  const abilities: AbilityRegistry = isObj(input.abilities) ? (input.abilities as AbilityRegistry) : {};
  if (input.abilities !== undefined && !isObj(input.abilities)) add("data/abilities.json", "must be a JSON object");
  for (const [id, definition] of Object.entries(abilities)) {
    const at = `abilities/${id}`;
    if (!PACK_ABILITY_ID.test(id) || !id.startsWith(prefix))
      add(at, `ability id must be "${prefix}<card number>.<slug>"`);
    else if (!cardNumbers.has(digitsOf(id.slice(prefix.length).split(".")[0]!)))
      add(at, "ability id names a card number the pack has no card for");
    if (has(baseAbilities, id)) add(at, "ability id is already defined by the base game");
    if (!isObj(definition)) {
      add(at, "must be an ability definition object");
      continue;
    }
    try {
      for (const problem of validateDefinition(definition as unknown as AbilityDefinition)) add(at, problem);
      // Not as an app loads an installed pack: one published before this check still loads (`lastingAmountProblems`).
      if (options.declaredFeatures !== "supported")
        for (const problem of lastingAmountProblems(definition as unknown as AbilityDefinition)) add(at, problem);
      for (const path of bareKeywordsIn(definition)) {
        add(at, `${path}: a keyword is an object such as { "name": "villainous" }, not a bare string`);
      }
    } catch (error) {
      add(at, `could not be checked: ${errorText(error)}`);
    }
  }
  for (const card of cards) {
    for (const ref of abilityRefsOf(card)) {
      // A card printed with cost X binds var "x" to the X paid; its own `chooseX` cost cannot bind it too.
      const own = has(abilities, ref) ? abilities[ref] : undefined;
      if (card.specialCost === "X" && isObj(own))
        for (const problem of printedXCostClashes(own as unknown as AbilityDefinition))
          add(`abilities/${ref}`, problem);
      // An event's played ability is paid with the play, so it is held to the play-cost random-draw rules too
      // (`playedEventCostProblems`, #1235).
      if (card.type === "event" && isObj(own))
        for (const problem of playedEventCostProblems(own as unknown as AbilityDefinition))
          add(`abilities/${ref}`, problem);
      if (!has(abilities, ref) && !has(baseAbilities, ref))
        add(
          `cards/${String(card.id)}`,
          `ability "${ref}" is defined by neither the pack nor the base game (not scripted yet)`,
          "unscripted-ability",
        );
    }
  }
  for (const printing of Array.isArray(input.printings) ? input.printings : []) {
    for (const ref of abilityRefsOf(printing)) {
      if (!has(abilities, ref) && !has(baseAbilities, ref))
        add(
          `printings/${String(isObj(printing) ? printing.id : "?")}`,
          `ability "${ref}" is defined by neither the pack nor the base game (not scripted yet)`,
          "unscripted-ability",
        );
    }
  }

  // DSL features: the pack's own, all known to the client, and the manifest declares exactly them.
  const features = dslFeatures(
    abilities,
    campaignDefinitionsOf(Array.isArray(input.campaigns) ? input.campaigns : undefined),
    {
      cards,
      printings: Array.isArray(input.printings) ? input.printings : [],
      scenarios: Array.isArray(input.scenarios) ? input.scenarios : [],
      encounterSets: Array.isArray(input.encounterSets) ? input.encounterSets : [],
      campaigns: Array.isArray(input.campaigns) ? input.campaigns : [],
    },
  );
  for (const feature of features) {
    if (!supported.has(feature))
      add("abilities", `uses DSL feature "${feature}", which this game version lacks`, "unsupported-feature");
  }
  // A pack built with SDK 1.3.0 or earlier also lists the `trigger-option:<option>.<field>` keys later SDKs no longer
  // record (#1259). They claim nothing the walk above does not already check, so the comparison leaves them out.
  const declared = manifest.requires?.dslFeatures;
  if (options.declaredFeatures === "supported") {
    // The walk's own features were checked against `supported` above; the declared ones must be supported too.
    for (const key of Array.isArray(declared) ? declared : [])
      if (!supported.has(key))
        add(
          "pack.json requires.dslFeatures",
          `needs DSL feature "${key}", which this game version lacks`,
          "unsupported-feature",
        );
  } else {
    const compared = Array.isArray(declared)
      ? declared.filter((key) => !RELEASED_TRIGGER_OPTION_FIELD_KEYS.includes(key))
      : [];
    if (Array.isArray(declared) && compared.join("\n") !== features.join("\n"))
      add("pack.json requires.dslFeatures", `must list exactly the features the abilities use: ${features.join(", ")}`);
  }

  checkFiles(input, add);
  checkCover(input, add);
  // A picture may be of any face of a pack card: `01b` is the back of card `01a`, which shares its number.
  const isPackFace = (code: string): boolean =>
    code.startsWith(prefix) &&
    CARD_NUMBER.test(code.slice(prefix.length)) &&
    cardNumbers.has(digitsOf(code.slice(prefix.length)));
  // A house rule's pictures are the official faces it rebuilds, by their printed codes (§11.11).
  const officialById = baseCardsById(options.baseCards);
  const officialPictures = officialCardsByPictureCode(options.baseCards ?? PLAYABLE_CARDS);
  // ...and only ones the rule may rebuild (`houseRuleMayRebuild`): its own trait additions, or the Balanced cards.
  const ruleBlock: unknown = manifest.houseRule;
  const isRuleFace = (code: string): boolean =>
    manifest.kind === "house-rule" &&
    officialPictures.has(code) &&
    isObj(ruleBlock) &&
    houseRuleMayRebuild(ruleBlock as Parameters<typeof houseRuleMayRebuild>[0], code);
  checkLanguagesAndArt(
    input,
    (code) => knownCard(code) || isPackFace(code),
    (code) => isPackFace(code) || isRuleFace(code),
    add,
  );
  checkHouseRule(input, officialById, add);
  checkStagePictures(input, cards, add);

  // Decks: unique ids under the pack's id, every card in the pack or the base pool, and the content schema's checks.
  const deckIds = new Set<string>();
  const decks = input.decks;
  if (decks !== undefined && !Array.isArray(decks)) add("data/decks.json", "must be a list of decks");
  for (const [index, deck] of (Array.isArray(decks) ? decks : []).entries()) {
    if (!isObj(deck)) {
      add(`decks[${index}]`, "must be a deck object");
      continue;
    }
    const id = typeof deck.id === "string" ? deck.id : "";
    const at = `decks/${id || index}`;
    if (!id.startsWith(`${packId}-`) || packId === "") add(at, `deck id must start with "${packId}-"`);
    if (deckIds.has(id)) add(at, "deck id is used by two decks");
    deckIds.add(id);
    runContentCheck(at, () => validateStarterDeck(deck as unknown as StarterDeck), add);
    if (!knownCard(String(deck.identityCardId)))
      add(at, `identity "${String(deck.identityCardId)}" is in neither the pack nor the base game`);
    for (const entry of Array.isArray(deck.cards) ? deck.cards : []) {
      if (!isObj(entry)) {
        add(at, "every deck line must be an object");
        continue;
      }
      if (!knownCard(String(entry.cardId)))
        add(at, `card "${String(entry.cardId)}" is in neither the pack nor the base game`);
      if (typeof entry.quantity !== "number" || !Number.isInteger(entry.quantity) || entry.quantity < 1)
        add(at, `card "${String(entry.cardId)}" needs a whole quantity of at least 1`);
    }
  }

  checkEncounterSets(input, cards, packId, options, add);
  checkScenarios(input, cards, packId, options, add);
  const campaigns: unknown = input.campaigns;
  if (campaigns !== undefined && !Array.isArray(campaigns)) add("data/campaigns.json", "must be a list of campaigns");
  else if (campaigns !== undefined) {
    const required = options.requiredPackContent;
    const requiredCards = new Set((required?.cards ?? []).map((card) => card.id as string));
    checkPackCampaigns({
      packId,
      campaigns,
      packScenarioIds: new Set(
        (Array.isArray(input.scenarios) ? input.scenarios : []).flatMap((scenario) =>
          isObj(scenario) && typeof scenario.id === "string" ? [scenario.id] : [],
        ),
      ),
      packSetIds: new Set(
        (Array.isArray(input.encounterSets) ? input.encounterSets : []).flatMap((set) =>
          isObj(set) && typeof set.id === "string" ? [set.id] : [],
        ),
      ),
      isCardId: (code) => knownCard(code) || requiredCards.has(code),
      required: { scenarios: required?.scenarios ?? [], encounterSets: required?.encounterSets ?? [] },
      fileBytes: (path) => (input.files instanceof Map ? input.files.get(path) : undefined),
      listedFiles: new Set(
        Array.isArray(manifest.files)
          ? (manifest.files as unknown[]).flatMap((f) => (isObj(f) && typeof f.path === "string" ? [f.path] : []))
          : [],
      ),
      add,
    });
  }
  checkAchievements(input, cards, packId, add);
  for (const message of packSettingProblems(input.manifest.settings)) add("pack.json settings", message);
  checkSettingEffects(input, add);
  checkDeckBuilderAvailability(input, cards, add);
  checkLimitedTo(input, cards, add);
  for (const message of packLinkProblems(input.manifest.links)) add("pack.json links", message);
  // Store listing fields: the creator's tags, the wave the pack sits beside, how it unlocks.
  for (const message of packCatalogFieldProblems(input.manifest)) add("pack.json", message);
}

/** A `hideModularSets` effect may only name modular sets this pack brings (the shape is `packSettingProblems`'). */
function checkSettingEffects(input: PackInput, add: Add): void {
  const settings: unknown = input.manifest.settings;
  if (!Array.isArray(settings)) return;
  const own = new Set(packModularSetIds(input));
  const additions = houseRuleAdditionCodes(input.manifest.houseRule);
  const rule: unknown = input.manifest.houseRule;
  const mode: unknown = isObj(rule) ? rule.enablesMode : undefined;
  const ownCards = new Set(
    (Array.isArray(input.cards) ? (input.cards as unknown[]) : []).flatMap((card) =>
      isObj(card) && typeof card.id === "string" ? [card.id] : [],
    ),
  );
  settings.forEach((setting: unknown, index) => {
    if (isObj(setting) && setting.kind === "checklist" && isObj(setting.effect)) {
      checkHouseRuleScope(
        setting,
        `pack.json settings[${index}]`,
        { additions, mode, hasRule: isObj(rule), ownCards },
        add,
      );
      return;
    }
    if (!isObj(setting) || setting.kind !== "toggle" || !isObj(setting.effect)) return;
    const effect = setting.effect;
    if (effect.kind !== "hideModularSets") return;
    const at = `pack.json settings[${index}]`;
    if (effect.sets === undefined && own.size === 0)
      add(at, "effect hideModularSets hides every modular set the pack brings, but it brings none");
    if (Array.isArray(effect.sets))
      for (const id of effect.sets)
        if (typeof id === "string" && !own.has(id))
          add(at, `effect.sets names "${id}", which is not a modular set this pack brings`);
  });
}

/**
 * A `deckBuilderAvailability` effect (issue #1443 §1) names only the pack's own player-deck cards (none of an identity
 * set), every lift meets a limit of at least one card it covers, and every card it names has a limit it lifts (the shape
 * is `packSettingProblems`').
 */
function checkDeckBuilderAvailability(input: PackInput, cards: readonly Obj[], add: Add): void {
  const settings: unknown = input.manifest.settings;
  if (!Array.isArray(settings)) return;
  const own = new Map(cards.filter(isLiftablePlayerCard).map((card) => [String(card.id), card] as const));
  settings.forEach((setting: unknown, index) => {
    if (!isObj(setting) || setting.kind !== "toggle" || !isObj(setting.effect)) return;
    const effect = setting.effect;
    if (effect.kind !== "deckBuilderAvailability" || !Array.isArray(effect.lift)) return;
    const at = `pack.json settings[${index}]`;
    const lift = (effect.lift as unknown[]).filter((kind): kind is string => typeof kind === "string");
    let covered: Obj[];
    if (Array.isArray(effect.cards)) {
      covered = [];
      for (const code of effect.cards as unknown[]) {
        if (typeof code !== "string") continue;
        const card = own.get(code);
        if (!card) {
          add(
            at,
            `effect.cards names "${code}", which is not a player card of this pack (identity set cards excluded)`,
          );
          continue;
        }
        covered.push(card);
        if (!deckLimitsOf(card).some((kind) => lift.includes(kind)))
          add(at, `effect.cards names "${code}", which has none of the limits the effect lifts (${lift.join(", ")})`);
      }
    } else {
      covered = [...own.values()];
      if (covered.length === 0)
        add(at, "effect deckBuilderAvailability covers every player card the pack brings, but it brings none");
    }
    for (const kind of lift)
      if (covered.length > 0 && !covered.some((card) => deckLimitsOf(card).includes(kind as DeckLiftKind)))
        add(at, `effect.lift "${kind}" lifts a limit none of the cards it covers has`);
  });
}

/**
 * A card's `limitedTo` (#1443 §1; the shape is the content schema's): `identities` are hero identity `a` codes, and a
 * `campaign` names one of the pack's own campaigns when the pack brings any. A pack with none may name another pack's
 * campaign (the Fantastic Four campaign cards ship apart from the campaign box), which cannot be checked here.
 */
function checkLimitedTo(input: PackInput, cards: readonly Obj[], add: Add): void {
  const campaigns = new Set(
    (Array.isArray(input.campaigns) ? (input.campaigns as unknown[]) : []).flatMap((one) =>
      isObj(one) && typeof one.id === "string" ? [one.id] : [],
    ),
  );
  for (const card of cards) {
    const limit = card.limitedTo;
    if (!isObj(limit)) continue;
    const at = `cards/${String(card.id)}`;
    if (Array.isArray(limit.identities))
      for (const code of limit.identities as unknown[])
        if (typeof code === "string" && !code.endsWith("a"))
          add(at, `limitedTo.identities names "${code}", which is not a hero identity's \`a\` face code`);
    if (typeof limit.campaign === "string" && campaigns.size > 0 && !campaigns.has(limit.campaign))
      add(at, `limitedTo.campaign names "${limit.campaign}", which is not one of this pack's campaigns`);
  }
}

/** The identity codes (`a` face) a house rule's trait additions name; a `b` alter-ego addition counts under its `a`. */
function houseRuleAdditionCodes(rule: unknown): ReadonlySet<string> | undefined {
  if (!isObj(rule) || !Array.isArray(rule.traitAdditions)) return undefined;
  const codes = new Set<string>();
  for (const addition of rule.traitAdditions as unknown[]) {
    if (!isObj(addition) || typeof addition.code !== "string") continue;
    codes.add(addition.code.endsWith("b") ? `${addition.code.slice(0, -1)}a` : addition.code);
  }
  return codes;
}

/**
 * A `houseRuleScope` checklist's scope parts must fit the pack: `identities` need the house rule's trait additions and
 * name identities they cover; `changes` need `enablesMode` and name changes that mode offers; `cards` name the pack's
 * own cards. An effect with nothing to scope (no additions, no card or change named) is refused.
 */
function checkHouseRuleScope(
  setting: Obj,
  at: string,
  rule: {
    readonly additions: ReadonlySet<string> | undefined;
    readonly mode: unknown;
    readonly hasRule: boolean;
    readonly ownCards: ReadonlySet<string>;
  },
  add: Add,
): void {
  const effect = setting.effect;
  if (!isObj(effect) || effect.kind !== "houseRuleScope") return;
  const scopes = (Array.isArray(setting.options) ? (setting.options as unknown[]) : []).map((option) =>
    isObj(option) && isObj(option.scope) ? option.scope : {},
  );
  const names = (scope: Obj, key: string): readonly unknown[] =>
    Array.isArray(scope[key]) ? (scope[key] as unknown[]) : [];
  const usesOther = scopes.some((scope) => names(scope, "cards").length > 0 || names(scope, "changes").length > 0);
  if (rule.additions === undefined && !usesOther) {
    add(at, "effect houseRuleScope needs the pack's houseRule to have traitAdditions");
    return;
  }
  // Said once for the setting, not once per card.
  if (!rule.hasRule && scopes.some((scope) => names(scope, "cards").length > 0))
    add(at, "scope.cards needs the pack to have a houseRule (houseRule: {} will do)");
  const known = typeof rule.mode === "string" ? PACK_HOUSE_RULE_CHANGES[rule.mode as PackHouseRuleMode] : undefined;
  scopes.forEach((scope, index) => {
    const where = `${at}.options[${index}]`;
    for (const code of names(scope, "identities"))
      if (typeof code !== "string") continue;
      else if (rule.additions === undefined)
        add(where, "scope.identities needs the pack's houseRule to have traitAdditions");
      else if (!code.endsWith("a"))
        add(where, `scope.identities names "${code}", which is not a hero identity's \`a\` face code`);
      else if (!rule.additions.has(code))
        add(where, `scope.identities names "${code}", which no trait addition of the pack's houseRule covers`);
    for (const id of names(scope, "cards"))
      if (typeof id !== "string") continue;
      else if (rule.hasRule && !rule.ownCards.has(id))
        add(where, `scope.cards names "${id}", which is not a card of this pack`);
    for (const id of names(scope, "changes"))
      if (typeof id !== "string") continue;
      else if (known === undefined)
        add(
          where,
          typeof rule.mode === "string"
            ? `scope.changes: the pack's houseRule.enablesMode "${rule.mode}" is not a known mode (${PACK_HOUSE_RULE_MODES.join(", ")})`
            : "scope.changes needs the pack's houseRule to have enablesMode",
        );
      else if (!known.includes(id))
        add(
          where,
          `scope.changes names "${id}", which is not an optional change of the ${String(rule.mode)} mode (${known.join(", ")})`,
        );
  });
}

type FaceRecord = {
  readonly id?: unknown;
  readonly type?: unknown;
  readonly otherFaceId?: unknown;
  readonly encounterSetIds?: unknown;
};

/** This pack's cards and its required packs' cards, by code, for reading two-record cards. */
function faceRecordsOf(cards: readonly Obj[], options: ValidateOptions): ReadonlyMap<string, FaceRecord> {
  return new Map<string, FaceRecord>(
    [...(options.requiredPackContent?.cards ?? []), ...cards].map((card) => [String(card.id), card] as const),
  );
}

const setsOfRecord = (card: FaceRecord): readonly unknown[] =>
  Array.isArray(card.encounterSetIds) ? card.encounterSetIds : [];

/**
 * The front's code when `card` is the back face of a two-record card, as `encounterCardsOf` reads one: the other face
 * lists a set and names this card back, and either this card lists none of the other face's sets (only the front is
 * dealt) or both list one and the other face's code sorts first. A villain or main scheme's other face is never dealt.
 */
function frontOfBackFace(card: FaceRecord, records: ReadonlyMap<string, FaceRecord>): string | undefined {
  if (card.otherFaceId === undefined) return undefined;
  const front = records.get(String(card.otherFaceId));
  if (front === undefined || String(front.otherFaceId) !== String(card.id)) return undefined;
  if (front.type === "villain" || front.type === "main_scheme") return undefined;
  const frontSets = setsOfRecord(front);
  if (frontSets.length === 0) return undefined;
  const ownSets = setsOfRecord(card);
  if (ownSets.length === 0) return String(front.id);
  const shared = ownSets.some((set) => frontSets.includes(set));
  return shared && String(front.id) < String(card.id) ? String(front.id) : undefined;
}

const backFaceSetAside = (cardId: unknown, front: string): string =>
  `setAsideCardIds "${String(cardId)}" is the back face of "${front}": set aside the front, the card the deal and set-aside go by`;

/**
 * The pack's achievements (docs/custom-content-packs.md §11.12): shape, limits, unique ids, and conditions that name only
 * this pack's own heroes, scenarios, campaigns and (for a house rule) own toggle.
 */
function checkAchievements(input: PackInput, cards: readonly Obj[], packId: string, add: Add): void {
  const { manifest } = input;
  const idsOf = (list: unknown): Set<string> =>
    new Set(
      (Array.isArray(list) ? list : []).flatMap((one) => (isObj(one) && typeof one.id === "string" ? [one.id] : [])),
    );
  const rule: unknown = manifest.houseRule;
  const toggle =
    manifest.kind === "house-rule" &&
    isObj(rule) &&
    Array.isArray(rule.traitAdditions) &&
    rule.traitAdditions.length > 0 &&
    rule.enablesMode === undefined;
  const problems = packAchievementProblems(manifest.achievements, {
    packId,
    heroIds: new Set(cards.filter((card) => card.type === "hero_identity").map((card) => String(card.id))),
    scenarioIds: idsOf(input.scenarios),
    campaignIds: idsOf(input.campaigns),
    houseRuleToggle: toggle,
  });
  for (const message of problems) add("pack.json achievements", message);
}

/**
 * The pack's encounter sets (docs/custom-content-packs.md section 5.1): ids under the pack's id, none twice, each
 * passing the content schema's checks and carrying no feature a pack set cannot use yet. Every encounter set id a card
 * of the pack names under the pack's id, and every identity's nemesis set, must be one of these.
 */
function checkEncounterSets(
  input: PackInput,
  cards: readonly Obj[],
  packId: string,
  options: ValidateOptions,
  add: Add,
): void {
  const sets = input.encounterSets;
  if (sets !== undefined && !Array.isArray(sets)) add("data/encounter-sets.json", "must be a list of encounter sets");
  const ids = new Set<string>();
  const faceRecords = faceRecordsOf(cards, options);
  for (const [index, set] of (Array.isArray(sets) ? sets : []).entries()) {
    if (!isObj(set)) {
      add(`encounterSets[${index}]`, "must be an encounter set object");
      continue;
    }
    const id = typeof set.id === "string" ? set.id : "";
    const at = `encounterSets/${id || index}`;
    if (!id.startsWith(`${packId}-`) || packId === "") add(at, `encounter set id must start with "${packId}-"`);
    if (ids.has(id)) add(at, "encounter set id is used by two sets");
    if (isBaseEncounterSetId(id)) add(at, "encounter set id is a base-game set id (the base game always wins)");
    ids.add(id);
    runContentCheck(at, () => validateEncounterSet(set as unknown as EncounterSet), add);
    if (!Array.isArray(set.packCodes)) add(at, "packCodes must be a list");
    for (const field of UNSUPPORTED_SET_FIELDS) {
      if (set[field] !== undefined) add(at, `"${field}" is not available to a pack's encounter set yet`);
    }
    // #1238: a set-aside card is one of this pack's or of a pack it requires, and one no scenario field places.
    for (const cardId of Array.isArray(set.setAsideCardIds) ? (set.setAsideCardIds as unknown[]) : []) {
      const card =
        cards.find((own) => own.id === cardId) ??
        (options.requiredPackContent?.cards ?? []).find((other) => other.id === cardId);
      const front = card === undefined ? undefined : frontOfBackFace(card, faceRecords);
      if (!card)
        add(at, `setAsideCardIds "${String(cardId)}" is a card of neither this pack nor the packs it requires`);
      else if (front !== undefined) add(at, backFaceSetAside(cardId, front));
      else if (card.type === "villain" || card.type === "main_scheme" || card.type === "evidence")
        add(at, `setAsideCardIds "${String(cardId)}" is a ${String(card.type)}, which a scenario places, not a set`);
      else if ("encounterSetIds" in card && !(card.encounterSetIds as readonly unknown[]).includes(id))
        add(at, `setAsideCardIds "${String(cardId)}" belongs to another encounter set, not this one`);
    }
    if (set.scenarioBound === true) {
      const listed = [
        ...(Array.isArray(input.scenarios) ? (input.scenarios as readonly Obj[]) : []),
        ...(options.requiredPackContent?.scenarios ?? []),
      ].some(
        (scenario) =>
          (Array.isArray(scenario.encounterSetIds) && scenario.encounterSetIds.includes(id)) ||
          // #1256: or one of its main schemes sets the set aside (`mainSchemeModularSets`), fixed or as an option.
          (Array.isArray(scenario.mainSchemeModularSets) &&
            (scenario.mainSchemeModularSets as readonly unknown[]).some(
              (entry) =>
                isObj(entry) &&
                ((Array.isArray(entry.always) && entry.always.includes(id)) ||
                  (Array.isArray(entry.choices) &&
                    entry.choices.some((option) => Array.isArray(option) && option.includes(id)))),
            )),
      );
      if (!listed)
        add(
          at,
          "is scenarioBound but no scenario of this pack or its required packs lists it in encounterSetIds or " +
            "mainSchemeModularSets",
        );
    }
    const nemesisOf = cards.find((card) => card.type === "hero_identity" && card.nemesisEncounterSetId === id);
    if (set.nemesisOfIdentityId !== undefined) {
      const owner = cards.find((card) => card.id === set.nemesisOfIdentityId);
      if (!owner || owner.type !== "hero_identity")
        add(at, `nemesisOfIdentityId "${String(set.nemesisOfIdentityId)}" is not a hero identity of this pack`);
      else if (owner.nemesisEncounterSetId !== id)
        add(at, `the identity names "${String(owner.nemesisEncounterSetId)}" as its nemesis set, not this one`);
    } else if (nemesisOf) {
      add(
        at,
        `is ${String(nemesisOf.id)}'s nemesis set, so it needs nemesisOfIdentityId (or it is offered as a modular set)`,
      );
    }
  }
  const required = new Set((options.requiredPackContent?.encounterSets ?? []).map((set) => set.id as string));
  const belongsToPack = (id: string): boolean => id === packId || id.startsWith(`${packId}-`);
  for (const card of cards) {
    const at = `cards/${String(card.id)}`;
    for (const id of Array.isArray(card.encounterSetIds) ? (card.encounterSetIds as unknown[]) : []) {
      if (typeof id !== "string") continue;
      if (belongsToPack(id)) {
        if (!ids.has(id)) add(at, `encounter set "${id}" has no record in the pack's encounter sets`);
      } else if (!required.has(id))
        add(at, `encounter set "${id}" is not this pack's: a card may not join a base-game set (RRG 1.8 p. 29)`);
    }
    const nemesis = card.type === "hero_identity" ? card.nemesisEncounterSetId : undefined;
    if (typeof nemesis === "string" && belongsToPack(nemesis) && !ids.has(nemesis))
      add(at, `nemesis set "${nemesis}" has no record in the pack's encounter sets`);
  }
}

/**
 * A `house-rule` pack (docs/custom-content-packs.md §11.11): its `houseRule` block, and nothing a house rule may not
 * carry. It adds no scenario, encounter set or campaign; each trait addition names an official card face
 * (`officialFaceOfCode`) once and only adds traits; and the rule does something (adds traits, enables a mode, or adds
 * cards). Any other kind of pack may not carry a `houseRule`.
 *
 * Its cards (#890 item 13): only identity-specific cards for an official hero that no deck must hold
 * (`PlayerCard.optionalForIdentity`, aspect `hero:<official identity id>`), such as "Don't Make Me Angry!" for Hulk
 * (`hulk-angry-bf`, "Permanent. Setup."), with their abilities and the starter decks that use them. Official decks
 * stay legal without them, and a deck takes them only by listing them.
 */
function checkHouseRule(input: PackInput, officialById: ReadonlyMap<string, AnyCard>, add: Add): void {
  const { manifest } = input;
  const at = (field: string): string => `pack.json ${field}`;
  const rule: unknown = manifest.houseRule;
  if (manifest.kind !== "house-rule") {
    if (rule !== undefined) add(at("houseRule"), 'only a "house-rule" pack may carry a house rule');
    return;
  }
  if (!isObj(rule)) {
    add(at("houseRule"), "a house-rule pack needs its houseRule: { traitAdditions?, enablesMode? }");
    return;
  }
  for (const key of Object.keys(rule)) {
    if (key !== "traitAdditions" && key !== "enablesMode") add(at(`houseRule.${key}`), "is not a house rule field");
  }
  const lengthOf = (value: unknown): number => (Array.isArray(value) ? value.length : 0);
  const cards: readonly unknown[] = Array.isArray(input.cards) ? input.cards : [];
  for (const [index, card] of cards.entries()) {
    const aspect = isObj(card) && typeof card.aspect === "string" ? card.aspect : "";
    const identityId = aspect.startsWith("hero:") ? aspect.slice("hero:".length) : "";
    const official = officialById.get(identityId);
    if (!isObj(card) || card.optionalForIdentity !== true || official?.type !== "hero_identity")
      add(
        `data/cards.json[${index}]`,
        "a house-rule pack adds only cards for an official hero that no deck must hold (optionalForIdentity, aspect hero:<official identity id>): it changes official ones otherwise",
      );
  }
  if (cards.length === 0 && Object.keys(isObj(input.abilities) ? input.abilities : {}).length > 0)
    add("data/abilities.json", "a house-rule pack carries no abilities (its rules are data, or the game's own)");
  if (cards.length === 0 && lengthOf(input.decks) > 0) add("data/decks.json", "a house-rule pack carries none");
  for (const [field, path] of [
    ["scenarios", "data/scenarios.json"],
    ["encounterSets", "data/encounter-sets.json"],
    ["campaigns", "data/campaigns.json"],
  ] as const) {
    if (lengthOf(input[field]) > 0) add(path, "a house-rule pack carries none");
  }
  if (manifest.altArt !== undefined)
    add(at("altArt"), "a house rule's faces are its cards/<lang>/<code>.webp pictures, not altArt");
  const mode: unknown = rule.enablesMode;
  if (mode !== undefined && !(PACK_HOUSE_RULE_MODES as readonly unknown[]).includes(mode))
    add(at("houseRule.enablesMode"), `must be one of ${PACK_HOUSE_RULE_MODES.join(", ")}`);
  const additions: unknown = rule.traitAdditions;
  // The runtime reads a mode pack's rule as a mode only (`packEnablingMode`; `setupHouseRules` skips it), so a pack
  // with both would validate but never apply its traits.
  if (mode !== undefined && lengthOf(additions) > 0)
    add(at("houseRule"), "enablesMode and traitAdditions cannot be combined: make two packs");
  if (additions !== undefined && !Array.isArray(additions)) {
    add(at("houseRule.traitAdditions"), "must be a list of { code, traits }");
    return;
  }
  if (mode === undefined && lengthOf(additions) === 0 && cards.length === 0)
    add(at("houseRule"), "does nothing: give it traitAdditions, enablesMode or a card for an official hero");
  const seen = new Set<string>();
  for (const [index, addition] of (Array.isArray(additions) ? additions : []).entries()) {
    const where = at(`houseRule.traitAdditions[${index}]`);
    if (!isObj(addition)) {
      add(where, "must be { code, traits }");
      continue;
    }
    for (const key of Object.keys(addition)) {
      if (key !== "code" && key !== "traits")
        add(`${where}.${key}`, "is not a trait addition field (traits are only added)");
    }
    const code = typeof addition.code === "string" ? addition.code : "";
    if (code === "" || officialFaceOfCode(code, officialById) === undefined)
      add(where, `code "${code}" is not a face of an official card (a card code, or a hero identity's alter-ego "b")`);
    if (seen.has(code)) add(where, `code "${code}" is listed twice`);
    seen.add(code);
    const traits: unknown = addition.traits;
    if (
      !Array.isArray(traits) ||
      traits.length === 0 ||
      traits.some((name) => typeof name !== "string" || name.trim() === "" || name.length > 40)
    )
      add(where, "traits must list at least one trait name");
  }
}

/** `EncounterSet` fields the generic pack path does not build yet. */
const UNSUPPORTED_SET_FIELDS: readonly string[] = [
  "campaignSpecific",
  "competitiveOnly",
  "side",
  "separateDecks",
  "singleVillainOnly",
  "extraModular",
  "autoIncluded",
];

/**
 * The pack's scenarios: the content schema's own checks, ids under the pack's id, and the villain, main scheme and
 * sets resolving to the pack or the base game, with only the fields a pack scenario may carry
 * (`customScenarioProblems`, the same check the game builds from).
 */
function checkScenarios(
  input: PackInput,
  cards: readonly Obj[],
  packId: string,
  options: ValidateOptions,
  add: Add,
): void {
  const scenarios = input.scenarios;
  if (scenarios !== undefined && !Array.isArray(scenarios)) add("data/scenarios.json", "must be a list of scenarios");
  const ids = new Set<string>();
  const checked: Scenario[] = [];
  for (const [index, scenario] of (Array.isArray(scenarios) ? scenarios : []).entries()) {
    if (!isObj(scenario)) {
      add(`scenarios[${index}]`, "must be a scenario object");
      continue;
    }
    const id = typeof scenario.id === "string" ? scenario.id : "";
    const at = `scenarios/${id || index}`;
    if (!id.startsWith(`${packId}-`) || packId === "") add(at, `scenario id must start with "${packId}-"`);
    if (ids.has(id)) add(at, "scenario id is used by two scenarios");
    if (isBaseScenarioId(id)) add(at, "scenario id is a base-game scenario id (the base game always wins)");
    ids.add(id);
    if (typeof scenario.packCode === "string" && scenario.packCode !== packId)
      add(at, `packCode must be the pack's id "${packId}"`);
    let problems = 0;
    runContentCheck(
      at,
      () => {
        const result = validateScenario(scenario as unknown as Scenario);
        problems = result.errors.length;
        return result;
      },
      add,
    );
    if (problems === 0) checked.push(scenario as unknown as Scenario);
  }
  // The references, checked as the game reads them: against the pack's own cards and sets, plus the base game's.
  const custom = {
    cards: [...(cards as unknown as readonly AnyCard[]), ...(options.requiredPackContent?.cards ?? [])],
    encounterSets: [
      ...((Array.isArray(input.encounterSets) ? input.encounterSets : []).filter(isObj) as unknown as EncounterSet[]),
      ...(options.requiredPackContent?.encounterSets ?? []),
    ],
    scenarios: checked,
  };
  for (const scenario of checked) {
    try {
      for (const problem of customScenarioProblems(scenario, custom)) add(`scenarios/${String(scenario.id)}`, problem);
    } catch (error) {
      add(`scenarios/${String(scenario.id)}`, `could not be checked: ${errorText(error)}`);
    }
  }
}

const digitsOf = (cardNumber: string): string => cardNumber.replace(/[a-z]$/, "");

/** Runs one of `@mc/content`'s validators and reports what it finds; a validator that throws on bad shape is an issue. */
function runContentCheck(path: string, check: () => { readonly errors: readonly string[] }, add: Add): void {
  try {
    for (const message of check().errors) add(path, message);
  } catch (error) {
    add(path, `could not be checked: ${errorText(error)}`);
  }
}

function checkManifestFields(manifest: PackManifest, add: Add): void {
  const at = (field: string): string => `pack.json ${field}`;
  if (manifest.schema !== PACK_SCHEMA_VERSION) add(at("schema"), `must be ${PACK_SCHEMA_VERSION}`);
  if (typeof manifest.id !== "string" || !isPackId(manifest.id))
    add(at("id"), "must be lowercase letters, digits and single dashes, at most 64 characters");
  if (typeof manifest.version !== "string" || !SEMVER.test(manifest.version)) add(at("version"), "must be semver");
  if (!PACK_KINDS.includes(manifest.kind)) add(at("kind"), `must be one of ${PACK_KINDS.join(", ")}`);
  for (const field of ["name", "description", "license"] as const) {
    if (typeof manifest[field] !== "string" || manifest[field].trim() === "")
      add(at(field), "must be a non-empty string");
  }
  if (
    !Array.isArray(manifest.authors) ||
    manifest.authors.length === 0 ||
    manifest.authors.some((a) => typeof a !== "string" || a.trim() === "")
  )
    add(at("authors"), "must list at least one author");
  const requires = manifest.requires;
  if (!isObj(requires)) {
    add(at("requires"), "is required");
  } else {
    if (typeof requires.app !== "string" || requires.app.trim() === "")
      add(at("requires.app"), "must be a semver range");
    if (!Array.isArray(requires.dslFeatures)) add(at("requires.dslFeatures"), "must be a list");
    if (!Array.isArray(requires.packs) || requires.packs.some((p) => typeof p !== "string" || !isPackId(p)))
      add(at("requires.packs"), "must be a list of pack ids");
    else if (requires.packs.includes(manifest.id)) add(at("requires.packs"), "a pack cannot require itself");
  }
  if (manifest.includes !== undefined) {
    const packs = isObj(manifest.includes) ? manifest.includes.packs : undefined;
    if (!Array.isArray(packs) || packs.length === 0 || packs.some((p) => typeof p !== "string" || !isPackId(p)))
      add(at("includes.packs"), "must be a non-empty list of pack ids");
    else if (packs.includes(manifest.id)) add(at("includes.packs"), "a pack cannot include itself");
    else if (new Set(packs).size !== packs.length) add(at("includes.packs"), "lists a pack twice");
    else if (
      isObj(requires) &&
      Array.isArray(requires.packs) &&
      packs.some((p) => (requires.packs as unknown[]).includes(p))
    )
      add(at("includes.packs"), "lists a pack that requires.packs already names");
  }
  const contents = manifest.contents;
  if (!isObj(contents) || typeof contents.cards !== "string") add(at("contents.cards"), "must name the cards file");
  if (!Array.isArray(manifest.files)) add(at("files"), "must be a list");
  if (typeof manifest.totalBytes !== "number" || !Number.isInteger(manifest.totalBytes) || manifest.totalBytes < 0)
    add(at("totalBytes"), "must be a whole number");
  if (manifest.pictures !== undefined && !isObj(manifest.pictures)) add(at("pictures"), "must be an object");
  const credits: unknown = manifest.pictureCredits;
  if (credits !== undefined) {
    if (!isObj(credits)) add(at("pictureCredits"), "must map roles to card codes to credit lines");
    else
      for (const [role, byCard] of Object.entries(credits)) {
        if (!isObj(byCard)) {
          add(at(`pictureCredits.${role}`), "must map card codes to credit lines");
          continue;
        }
        for (const [code, line] of Object.entries(byCard)) {
          if (typeof line !== "string" || line.trim() === "")
            add(at(`pictureCredits.${role}.${code}`), "must be a non-empty credit line");
        }
      }
  }
  checkCredits(manifest, add);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The optional credit fields: permission, template credit and translators. */
function checkCredits(manifest: PackManifest, add: Add): void {
  const at = (field: string): string => `pack.json ${field}`;
  const text = (value: unknown): boolean => typeof value === "string" && value.trim() !== "";
  const permission: unknown = manifest.permission;
  if (permission !== undefined) {
    if (!isObj(permission)) add(at("permission"), "must be an object");
    else {
      if (!text(permission.by)) add(at("permission.by"), "must say who gave permission");
      if (permission.date !== undefined && (typeof permission.date !== "string" || !ISO_DATE.test(permission.date)))
        add(at("permission.date"), "must be YYYY-MM-DD");
      for (const field of ["evidence", "scope", "note"] as const) {
        if (permission[field] !== undefined && !text(permission[field])) add(at(`permission.${field}`), "must be text");
      }
      const status: unknown = permission.status;
      if (status !== undefined && !(PACK_PERMISSION_STATUSES as readonly unknown[]).includes(status))
        add(at("permission.status"), `must be one of ${PACK_PERMISSION_STATUSES.join(", ")}`);
      const languages: unknown = permission.languages;
      if (
        languages !== undefined &&
        (!Array.isArray(languages) || languages.some((lang) => typeof lang !== "string" || !isLanguageTag(lang)))
      )
        add(at("permission.languages"), "must be a list of language tags");
      // A grant is only a grant with its record: who, when, where it is kept, what it covers.
      if (status === "granted") {
        for (const field of ["date", "evidence", "scope"] as const) {
          if (permission[field] === undefined) add(at(`permission.${field}`), "is required when the status is granted");
        }
        if (languages === undefined) add(at("permission.languages"), "is required when the status is granted");
      }
    }
  }
  if (manifest.templateCredit !== undefined && !text(manifest.templateCredit))
    add(at("templateCredit"), "must be text");
  const translators: unknown = manifest.translators;
  if (translators !== undefined) {
    if (!isObj(translators)) add(at("translators"), "must map language tags to names");
    else {
      for (const [lang, name] of Object.entries(translators)) {
        if (!isLanguageTag(lang) || !text(name)) add(at(`translators.${lang}`), "needs a language tag and a name");
      }
    }
  }
}

/**
 * The approval gate of a pack this repo publishes (docs/custom-content-packs.md §11.4): what stops it being published,
 * on top of `validatePack`. Its `pack.json` `permission` must record an explicit grant (`status: "granted"` with who,
 * when, the evidence and the scope; `checkCredits` checks those fields are there) whose `languages` cover every
 * language the pack ships: its card pictures' (`languages.available`), its campaign stories' translations
 * (`story.translations`, #1275) and those of the pictures to earn (`art.extras`), all translations of the creator's
 * work. It takes the whole pack, so the campaigns are never left out of the check. Empty when the pack may be
 * published. A pack with a `DRAFT` file is never published, so `mc-pack validate --publish` doesn't run this on one.
 */
export function publishIssues(pack: {
  readonly manifest: PackManifest;
  readonly campaigns?: readonly unknown[] | undefined;
}): PackIssue[] {
  const { manifest, campaigns = [] } = pack;
  const issues: PackIssue[] = [];
  const add = (path: string, message: string): void => void issues.push({ path: `pack.json ${path}`, message });
  const permission: unknown = manifest.permission;
  if (!isObj(permission)) {
    add(
      "permission",
      "is required to publish: record the creator's grant (status, by, date, evidence, scope, languages)",
    );
    return issues;
  }
  if (permission.status !== "granted") {
    const status = typeof permission.status === "string" ? permission.status : "missing";
    const note = typeof permission.note === "string" && permission.note.trim() !== "" ? `: ${permission.note}` : "";
    add("permission.status", `is ${status}, not granted, so the pack is not published${note}`);
    return issues;
  }
  const covered = new Set(Array.isArray(permission.languages) ? permission.languages : []);
  const stories = campaigns.flatMap((campaign) => {
    const translations = isObj(campaign) && isObj(campaign.story) ? campaign.story.translations : undefined;
    const extras = isObj(campaign) && isObj(campaign.art) ? campaign.art.extras : undefined;
    return [translations, ...(Array.isArray(extras) ? extras : []).map((one) => (isObj(one) ? one.translations : null))]
      .filter(isObj)
      .flatMap(Object.keys);
  });
  const shipped = [...new Set([...(manifest.languages?.available ?? []), ...stories])];
  const missing = shipped.filter((lang) => !covered.has(lang));
  if (missing.length > 0)
    add(
      "permission.languages",
      `does not cover ${missing.join(", ")}: a translation needs the creator's permission too`,
    );
  return issues;
}

/**
 * `languages`, the per-language pictures under `cards/<lang>/<code>.webp` and `altArt`
 * (docs/custom-content-packs.md section 5.1): tags are legal, `base` is one of `available`, every picture is of one
 * of the pack's cards in an available language, and every alternate art names a card the game knows and a listed file.
 */
function checkLanguagesAndArt(
  input: PackInput,
  knownCard: (code: string) => boolean,
  isPackFace: (code: string) => boolean,
  add: Add,
): void {
  const { manifest } = input;
  const at = (field: string): string => `pack.json ${field}`;
  const languages: unknown = manifest.languages;
  let available: ReadonlySet<string> | undefined;
  if (languages !== undefined) {
    if (!isObj(languages)) add(at("languages"), "must be { base, available }");
    else {
      const list = languages.available;
      if (!Array.isArray(list) || list.length === 0 || list.some((l) => typeof l !== "string" || !isLanguageTag(l)))
        add(at("languages.available"), 'must list language tags such as "en"');
      else {
        available = new Set(list as string[]);
        if (available.size !== list.length) add(at("languages.available"), "lists a language twice");
        if (typeof languages.base !== "string" || !available.has(languages.base))
          add(at("languages.base"), "must be one of the available languages");
      }
      if (languages.text !== undefined && (typeof languages.text !== "string" || !isLanguageTag(languages.text)))
        add(at("languages.text"), "must be a language tag");
    }
  }
  const listed = new Set(
    Array.isArray(manifest.files)
      ? (manifest.files as unknown[]).flatMap((f) => (isObj(f) && typeof f.path === "string" ? [f.path] : []))
      : [],
  );
  for (const path of listed) {
    const picture = parsePackCardImagePath(path);
    if (!picture) continue;
    if (!available) add(path, 'card pictures need "languages" in pack.json');
    else if (!available.has(picture.lang)) add(path, `language "${picture.lang}" is not in languages.available`);
    if (!isPackFace(picture.code))
      add(
        path,
        `"${picture.code}" is not a card of this pack` +
          (manifest.kind === "house-rule"
            ? " (a house rule rebuilds only its trait additions' faces, or the Balanced cards for enablesMode balanced)"
            : ""),
      );
  }
  const altArt: unknown = manifest.altArt;
  if (altArt === undefined) return;
  if (!isObj(altArt)) {
    add(at("altArt"), "must map languages to card codes to file paths");
    return;
  }
  for (const [lang, byCode] of Object.entries(altArt)) {
    if (!isObj(byCode)) {
      add(at(`altArt.${lang}`), "must map card codes to file paths");
      continue;
    }
    if (!isLanguageTag(lang) || (available && !available.has(lang)))
      add(at(`altArt.${lang}`), "language is not in languages.available");
    for (const [code, path] of Object.entries(byCode)) {
      if (!knownCard(code)) add(at(`altArt.${lang}.${code}`), "is a card neither the pack nor the base game has");
      if (typeof path !== "string" || !listed.has(path))
        add(at(`altArt.${lang}.${code}`), `"${String(path)}" is not a listed file`);
    }
  }
}

/**
 * A villain stage and a main scheme stage and side each have a lettered picture (`packStagedPictureCodes`: `01`, `01b`,
 * `01c`; `02a` ... `02f`). A pack that ships pictures for such a card (any picture of its number, in the base language)
 * ships every one of them, so no stage silently draws another stage's picture. A pack with none at all is fine: the
 * card draws its generated frame.
 */
function checkStagePictures(input: PackInput, cards: readonly Obj[], add: Add): void {
  const languages: unknown = input.manifest.languages;
  const base = isObj(languages) && typeof languages.base === "string" ? languages.base : undefined;
  if (!base || !Array.isArray(input.manifest.files)) return;
  const shipped = new Set<string>();
  for (const f of input.manifest.files as unknown[]) {
    const picture = isObj(f) && typeof f.path === "string" ? parsePackCardImagePath(f.path) : undefined;
    if (picture?.lang === base) shipped.add(picture.code);
  }
  for (const card of cards) {
    const id = String(card.id);
    const wanted = packStagedPictureCodes(card as unknown as { id: string });
    if (wanted.length < 2) continue;
    const number = digitsOf(id);
    if (![...shipped].some((code) => digitsOf(code) === number)) continue;
    for (const code of wanted) {
      if (!shipped.has(code)) add(`cards/${id}`, `stage picture "cards/${base}/${code}.webp" is not a listed file`);
    }
  }
}

/** The card types printed sideways: a scheme's picture is wider than it is tall. */
const LANDSCAPE_CARD_TYPES: ReadonlySet<string> = new Set(["main_scheme", "side_scheme", "player_side_scheme"]);

/**
 * A scheme's pictures (its own, every stage and side of a main scheme, and its alternate art) are landscape. The game
 * draws a card in its picture's own shape, so a scan stored on its side shows the scheme as a portrait card with its
 * text running down the page (issue #1278: four packs shipped English scheme scans at 644x900). A file that is not a
 * WebP is left to the other checks. Alternate art may picture a base-game scheme (every printed picture code, each
 * stage and side included) or a required pack's scheme, so those are checked too.
 *
 * An authoring check, run by `mc-pack validate` (and so by the registry's publish gate), never by `validatePack`: the
 * game loads installed packs through `validatePack` and drops a pack with any issue, and a sideways picture is a
 * picture to fix, not a reason for an installed pack (and the packs that require it) to stop loading.
 */
export function schemePictureIssues(input: PackInput, options: ValidateOptions = {}): PackIssue[] {
  const issues: PackIssue[] = [];
  const add: Add = (path, message) => void issues.push({ path, message });
  try {
    checkSchemePictureShapes(input, options, add);
  } catch (error) {
    add("pack", `could not check its scheme pictures: ${errorText(error)}`);
  }
  return issues;
}

function checkSchemePictureShapes(input: PackInput, options: ValidateOptions, add: Add): void {
  if (!isObj(input) || !isObj(input.manifest) || !(input.files instanceof Map)) return;
  const cards: readonly Obj[] = Array.isArray(input.cards) ? (input.cards as readonly unknown[]).filter(isObj) : [];
  const officialPictures = officialCardsByPictureCode(options.baseCards ?? PLAYABLE_CARDS);
  const requiredCards = options.requiredPackContent?.cards ?? [];
  const schemeOf = new Map<string, string>();
  for (const card of [...(requiredCards as readonly unknown[] as readonly Obj[]), ...cards]) {
    if (!isObj(card) || typeof card.type !== "string" || !LANDSCAPE_CARD_TYPES.has(card.type)) continue;
    const id = String(card.id);
    schemeOf.set(id, id);
    for (const code of packStagedPictureCodes(card as unknown as { id: string; type: string })) schemeOf.set(code, id);
  }
  const schemeFor = (code: string): string | undefined => {
    const own = schemeOf.get(code);
    if (own) return own;
    const official = officialPictures.get(code);
    return official && LANDSCAPE_CARD_TYPES.has(official.type) ? (official.id as string) : undefined;
  };
  const pictures: { readonly path: string; readonly code: string }[] = [];
  if (Array.isArray(input.manifest.files))
    for (const f of input.manifest.files as unknown[]) {
      const path = isObj(f) && typeof f.path === "string" ? f.path : undefined;
      const picture = path ? parsePackCardImagePath(path) : undefined;
      if (path && picture) pictures.push({ path, code: picture.code });
    }
  const altArt: unknown = input.manifest.altArt;
  if (isObj(altArt))
    for (const byCode of Object.values(altArt)) {
      if (!isObj(byCode)) continue;
      for (const [code, path] of Object.entries(byCode)) if (typeof path === "string") pictures.push({ path, code });
    }
  for (const { path, code } of pictures) {
    const id = schemeFor(code);
    const bytes = id ? input.files.get(path) : undefined;
    const size = bytes instanceof Uint8Array ? webpSize(bytes) : undefined;
    if (!id || !size || size.width > size.height) continue;
    add(
      `cards/${id}`,
      `picture "${path}" is ${size.width}x${size.height}: a scheme is a landscape card, so its picture must be wider than it is tall (is it on its side?)`,
    );
  }
}

/** The narrowest and widest a cover may be, as width over height: portrait box art (600x984 is 0.61, a card 0.71). */
const COVER_ASPECT = { min: 0.5, max: 0.8 } as const;
/** The smallest and largest a cover may be on its long side, in pixels. */
const COVER_HEIGHT = { min: 300, max: 4096 } as const;

/**
 * The store cover (`pack.json` `cover`): a listed `.webp` file of the pack, a real WebP under `PACK_COVER_MAX_BYTES`,
 * in portrait (`COVER_ASPECT`) and of a sane size (`COVER_HEIGHT`). It becomes the catalog's thumbnail (`preview.ts`).
 */
function checkCover(input: PackInput, add: Add): void {
  const cover: unknown = input.manifest.cover;
  if (cover === undefined) return;
  const at = "pack.json cover";
  if (typeof cover !== "string" || !isPackCoverPath(cover)) {
    add(at, 'must be the path of a .webp file in the pack, such as "cover.webp"');
    return;
  }
  const bytes = input.files instanceof Map ? input.files.get(cover) : undefined;
  if (!(bytes instanceof Uint8Array)) {
    add(at, `"${cover}" is not a file of the pack`);
    return;
  }
  if (bytes.length > PACK_COVER_MAX_BYTES)
    add(at, `"${cover}" is ${bytes.length} bytes, more than a cover's ${PACK_COVER_MAX_BYTES}`);
  const size = webpSize(bytes);
  if (!size) {
    add(at, `"${cover}" is not a WebP picture`);
    return;
  }
  const { width, height } = size;
  const aspect = width / height;
  if (aspect < COVER_ASPECT.min || aspect > COVER_ASPECT.max)
    add(at, `"${cover}" is ${width}x${height}: a cover is portrait, about 600x984 (width/height 0.5 to 0.8)`);
  if (height < COVER_HEIGHT.min || height > COVER_HEIGHT.max)
    add(at, `"${cover}" is ${width}x${height}: its height must be ${COVER_HEIGHT.min} to ${COVER_HEIGHT.max} pixels`);
}

function checkFiles(input: PackInput, add: Add): void {
  const { manifest, files } = input;
  if (!(files instanceof Map)) {
    add("files", "the pack's files must be a Map of path to bytes");
    return;
  }
  for (const [path, bytes] of files) {
    if (!(bytes instanceof Uint8Array)) add(String(path), "file content must be bytes");
  }
  if (!Array.isArray(manifest.files)) return;
  const listed = new Set<string>();
  let total = 0;
  for (const entry of manifest.files as unknown[]) {
    if (!isObj(entry) || typeof entry.path !== "string") {
      add("pack.json files", "every entry needs a string path");
      continue;
    }
    const path = entry.path;
    if (!isSafePackPath(path)) {
      add(path, "unsafe file path (must be relative, with / separators and no .. or empty parts)");
      continue;
    }
    if (path === "pack.json") add(path, "pack.json does not list itself");
    if (listed.has(path)) add(path, "listed twice");
    listed.add(path);
    if (typeof entry.sha256 !== "string" || !SHA256.test(entry.sha256)) {
      add(path, "sha256 must be 64 lowercase hex characters");
      continue;
    }
    if (typeof entry.bytes !== "number" || !Number.isInteger(entry.bytes) || entry.bytes < 0) {
      add(path, "bytes must be a whole number");
      continue;
    }
    const bytes = files.get(path);
    if (!(bytes instanceof Uint8Array)) {
      add(path, "listed in pack.json but missing from the pack");
      continue;
    }
    total += entry.bytes;
    if (bytes.length !== entry.bytes) add(path, `size is ${bytes.length} bytes, pack.json says ${entry.bytes}`);
    else if (sha256Hex(bytes) !== entry.sha256) add(path, "sha256 does not match pack.json");
  }
  for (const path of files.keys()) {
    if (!listed.has(path)) add(path, "in the pack but not listed in pack.json");
  }
  if (Number.isInteger(manifest.totalBytes) && manifest.totalBytes !== total)
    add("pack.json totalBytes", `is ${manifest.totalBytes}, the listed files add up to ${total}`);
  for (const required of REQUIRED_PACK_FILES) {
    const bytes = files.get(required);
    if (!(bytes instanceof Uint8Array)) add(required, "required file is missing");
    else if (bytes.length === 0) add(required, "required file is empty");
  }
  if (isObj(manifest.contents)) {
    for (const [role, path] of Object.entries(manifest.contents)) {
      if (typeof path === "string" && !listed.has(path))
        add(`pack.json contents.${role}`, `"${path}" is not a listed file`);
    }
  }
  if (isObj(manifest.pictures)) {
    for (const [role, byCard] of Object.entries(manifest.pictures)) {
      if (!isObj(byCard)) {
        add(`pack.json pictures.${role}`, "must map card codes to file paths");
        continue;
      }
      for (const [code, path] of Object.entries(byCard)) {
        if (typeof path !== "string" || !listed.has(path))
          add(`pack.json pictures.${role}.${code}`, `"${String(path)}" is not a listed file`);
      }
    }
  }
}

/**
 * Where an ability gives or names a keyword as a bare string (`"keyword": "villainous"`) instead of a keyword object
 * (`{ "name": "villainous" }`): the engine reads `keyword.name`, so the grant was ignored without a word (issue #1012,
 * a community pack's Twisted Allegiance). Every `keyword` field an ability definition holds is a keyword object.
 */
function bareKeywordsIn(value: unknown, path = ""): readonly string[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => bareKeywordsIn(item, `${path}[${i}]`));
  if (!isObj(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const at = path ? `${path}.${key}` : key;
    return key === "keyword" && typeof child === "string" ? [at] : bareKeywordsIn(child, at);
  });
}

/** Every ability id a card record names, on any face. */
export function abilityRefsOf(value: unknown): readonly string[] {
  const refs: string[] = [];
  const visit = (node: unknown, key: string): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item, key);
    } else if (isObj(node)) {
      if (key === "abilities" && typeof node.id === "string") refs.push(node.id);
      for (const [childKey, child] of Object.entries(node)) visit(child, childKey);
    }
  };
  visit(value, "");
  return refs;
}

const decoder = new TextDecoder();

/**
 * Builds a `PackInput` from what a client holds after unzipping: `pack.json` parsed, and the files by path. Parses the
 * data files `contents` names. A file that is missing or not JSON is thrown as an `Error` naming it, so a caller can
 * show "this pack is damaged"; everything else is left to `validatePack`.
 */
export function readPackInput(manifest: PackManifest, files: ReadonlyMap<string, Uint8Array>): PackInput {
  const parse = (path: string | undefined): unknown => {
    if (path === undefined) return undefined;
    const bytes = files.get(path);
    if (!bytes) throw new Error(`${path}: missing from the pack`);
    try {
      return JSON.parse(decoder.decode(bytes));
    } catch {
      throw new Error(`${path}: not valid JSON`);
    }
  };
  const list = (path: string | undefined): readonly never[] | undefined => {
    const parsed = parse(path);
    if (parsed === undefined) return undefined;
    if (!Array.isArray(parsed)) throw new Error(`${path}: must be a JSON array`);
    return parsed as never[];
  };
  const abilities = parse(manifest.contents.abilities) ?? {};
  if (typeof abilities !== "object" || abilities === null || Array.isArray(abilities))
    throw new Error(`${manifest.contents.abilities}: must be a JSON object`);
  const decks = list(manifest.contents.decks);
  const scenarios = list(manifest.contents.scenarios);
  const encounterSets = list(manifest.contents.encounterSets);
  const campaigns = list(manifest.contents.campaigns);
  const printings = list(manifest.contents.printings);
  return {
    manifest,
    files,
    cards: list(manifest.contents.cards) ?? [],
    abilities: abilities as AbilityRegistry,
    ...(decks ? { decks } : {}),
    ...(scenarios ? { scenarios } : {}),
    ...(encounterSets ? { encounterSets } : {}),
    ...(campaigns ? { campaigns } : {}),
    ...(printings ? { printings } : {}),
  };
}

/**
 * The codes a printing files abilities and pictures under: its own, and its paired alter-ego face's
 * (`IdentityPrinting.alterEgo.id`) when it prints one. A missing or empty code is left to the content check.
 */
function printingCodesOf(printing: unknown): readonly string[] {
  if (!isObj(printing)) return [];
  const alterEgo = isObj(printing.alterEgo) ? printing.alterEgo.id : undefined;
  return [printing.id, alterEgo].filter((code): code is string => typeof code === "string" && code !== "");
}

/**
 * The pack's `printings` file (issue #1186): each entry names a hero identity of the base game, a required pack or the
 * pack itself, has a code of its own under the pack's prefix, passes the content schema's printing checks against that
 * identity, and names only scripted abilities. The codes join `printingCodes`, so abilities and pictures may be filed
 * under them.
 */
function checkPackPrintings(
  input: PackInput,
  prefix: string,
  printingCodes: Set<string>,
  packCodes: ReadonlySet<string>,
  options: ValidateOptions,
  add: Add,
): void {
  const printings: unknown = input.printings;
  if (printings === undefined) return;
  if (!Array.isArray(printings)) {
    add("data/printings.json", "must be a list of printings");
    return;
  }
  const identities = new Map<string, unknown>();
  for (const card of [...(options.baseCards ?? PLAYABLE_CARDS), ...(options.requiredPackContent?.cards ?? [])])
    identities.set(card.id as string, card);
  for (const card of Array.isArray(input.cards) ? input.cards : []) identities.set(String(card?.id), card);
  for (const [index, printing] of printings.entries()) {
    const at = `printings[${index}]`;
    if (!isObj(printing)) {
      add(at, "must be a printing object");
      continue;
    }
    const code = typeof printing.id === "string" ? printing.id : "";
    const where = `printings/${code || index}`;
    const identity = identities.get(String(printing.identityCardId));
    if (!isObj(identity) || identity.type !== "hero_identity") {
      add(
        where,
        `identityCardId "${String(printing.identityCardId)}" is not a hero identity of the base game, a required pack or this pack`,
      );
      continue;
    }
    for (const own of printingCodesOf(printing)) {
      const label = own === code ? "printing code" : `alter-ego printing code "${own}"`;
      if (!own.startsWith(prefix) || !CARD_NUMBER.test(own.slice(prefix.length)))
        add(where, `${label} must be "${prefix}<number>" with an optional face letter`);
      else if (packCodes.has(own) || printingCodes.has(own))
        add(where, `${label} is already used by a card or another printing`);
      printingCodes.add(own);
    }
    const { identityCardId: _identity, ...own } = printing;
    const known = (identity.alternatePrintings as unknown[] | undefined) ?? [];
    if (known.some((other) => isObj(other) && other.id === code))
      add(where, "the identity already lists this printing");
    for (const message of identityPrintingErrors({ ...identity, alternatePrintings: [own] } as never))
      add(where, message);
  }
}
