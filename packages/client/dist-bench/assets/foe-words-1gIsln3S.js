import { Xn as activeAbilityRefs, h as costAsDetermined, sr as controllerOf } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as faceUpName } from "./names-Bs13_Idf.js";
// src/view/card-text-display.ts
/**
* Card rules text as a reader should see it. The data keeps icons as bracket tokens (`[star]`, `[boost]`, `[wild]`,
* `1[per_hero]`) and traits with underscores (`Alter_Ego`); the Phaser `Text` objects draw strings verbatim, so
* every surface that prints `rulesText` goes through this one function (the view models call it, scenes never
* re-implement it). Plain words rather than glyphs the table font may lack.
*/
var ICON_WORDS = {
	star: "★",
	boost: "boost icon",
	wild: "wild",
	energy: "energy",
	mental: "mental",
	physical: "physical",
	crisis: "crisis",
	acceleration: "acceleration",
	hazard: "hazard",
	unique: "unique",
	cost: "cost"
};
function cardTextDisplay(text) {
	return text.replace(/\[per_hero\]/g, " per hero").replace(/\[per_group\]/g, " per group").replace(/\[([a-z]+)\]/g, (whole, key) => ICON_WORDS[key] ?? whole).replace(/\b([A-Z][a-z]+)_([A-Z][a-z]+)\b/g, "$1 $2").replace(/ {2,}/g, " ");
}
/** `ICON_WORDS` in Spanish, worded to read after the noun MarvelCDB's Spanish text puts first ("un recurso [energy]"). */
var ICON_WORDS_ES = {
	star: "★",
	boost: "icono de Aumento",
	wild: "comodín",
	energy: "de energía",
	mental: "mental",
	physical: "físico",
	crisis: "Crisis",
	acceleration: "Aceleración",
	amplify: "Amplificación",
	hazard: "Riesgo",
	unique: "único",
	cost: "coste",
	consequential: "derivado"
};
/**
* `cardTextDisplay` for Spanish card text (issue #391, from MarvelCDB's Spanish site): the same bracket tokens, worded in
* Spanish. A token with no word (MarvelCDB's Spanish text has a stray `[rasgos]`) loses its brackets rather than
* printing them.
*/
/** A resource's own name, for a run of resource icons ("gasta recursos [energy][mental]"). */
var RESOURCE_NAMES_ES = {
	energy: "energía",
	mental: "mental",
	physical: "físico",
	wild: "comodín"
};
/** "energía, mental y físico": a run of two or more resource icons, each named, so none runs into the next. */
var resourceRunEs = (run) => {
	const names = [...run.matchAll(/\[(\w+)\]/g)].map((m) => RESOURCE_NAMES_ES[m[1]] ?? m[1]);
	return `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
};
function cardTextDisplayEs(text) {
	return text.replace(/(?:\[(?:energy|mental|physical|wild)\]){2,}/g, resourceRunEs).replace(/\[per_hero\]/g, " por héroe").replace(/\[per_group\]/g, " por grupo").replace(/\]\[/g, "] [").replace(/\[([a-z_]+)\]/g, (_whole, key) => ICON_WORDS_ES[key] ?? key).replace(/ {2,}/g, " ");
}
// src/view/ability-label.ts
/**
* A human name for one action ability on a card in play, for the board's
* ability affordance and the Inspect picker (PLAN.md Phase 4, "Abilities on
* cards in play are not reachable from the UI").
*
* `AbilityReference.label` — the printed sub-ability name, e.g. "Rechannel",
* "Spider-Sense" — only exists "when the card names it" (`@mc/content`
* `schema/abilities.ts`). Scanning every real Core game (Rhino solo, Klaw
* 2-player, Ultron 4-player; see this file's test), no action ability that
* ever reaches the player through `useAbility` carries one: the labeled ones
* in Core content are all resource or interrupt/response abilities, consumed
* as payment or triggers rather than tapped from the board. So the fallback
* path below — the card's own name plus its cost, read straight off the
* engine's `AbilityCost` — is what every real Core case uses today. This
* still checks the printed label first, so a future card that does name an
* action ability is named correctly rather than by its cost alone.
*
* Either way, nothing here is invented: every word traces back to
* `AbilityReference.label`, `faceUpName`, or a field on `AbilityCost`.
*/
/**
* Abilities the engine owns for a keyword (`keyword-abilities.ts`; ids carry a `keyword:` head) have no card
* script and no `deps.abilities` entry, so their wording lives here: the keyword and its reminder text.
*/
var KEYWORD_ABILITY_TEXT = { "keyword:temporary": {
	name: "Temporary",
	reminder: "discard at the end of the round"
} };
/** "Temporary — discard at the end of the round" for an engine-owned keyword ability id; null for any other id. */
function keywordAbilityLabel(id) {
	const text = KEYWORD_ABILITY_TEXT[id];
	return text ? `${text.name} — ${text.reminder}` : null;
}
/** "Aunt May — exhaust" or, once a card names the ability, "Rocket Boots — Afterburners". */
function abilityLabelOf(state, instanceId, abilityId, deps) {
	const name = faceUpName(state, instanceId);
	const short = abilityShortLabelOf(state, instanceId, abilityId, deps);
	return short ? `${name} — ${short}` : name;
}
/**
* The same label with the card's own name left off, for the affordance drawn
* *on* the card.
*
* The card is right there with its name on it, so repeating it spends the line's
* whole width on the one thing the player can already read: at a play-area
* panel's width "Surveillance Team — exhaust, remove 1 snoop counter" showed as
* "▶ Surveillance Te…" — the name twice and the cost not at all. The cost is the
* half the player cannot see anywhere else on the table.
*
* Null when the engine's `AbilityCost` yields no phrase at all, so the caller
* decides what a nameless, costless ability should say rather than being handed
* an invented word.
*/
function abilityShortLabelOf(state, instanceId, abilityId, deps) {
	const printed = activeAbilityRefs(state, instanceId).find((ref) => ref.id === abilityId)?.label;
	if (printed) return cardTextDisplay(printed);
	const keyword = keywordAbilityLabel(abilityId);
	if (keyword) return keyword;
	if (deps.abilities[abilityId]?.trigger.kind === "special") return "Special";
	const written = deps.abilities[abilityId]?.cost;
	const controllerId = controllerOf(state, instanceId);
	return costPhrase(controllerId ? costAsDetermined(state, deps, instanceId, controllerId, written) : written);
}
/** "Spend X [energy]", or with a cap "spend up to 2 resources" (Nebula's Ship, issue #174), never "spend X any". */
function chosenSpendPhrase(x) {
	const kind = x.resource === "any" ? "" : ` ${x.resource}`;
	if (x.max === void 0) return `spend X${kind || " resources"}`;
	return `spend up to ${x.max}${kind} resource${x.max === 1 ? "" : "s"}`;
}
/**
* The cost in the engine's own terms, comma-joined in the order `AbilityCost`
* declares its fields. Never a made-up verb: each phrase names exactly the
* field that produced it, so a new cost shape either gets a phrase here or
* silently contributes nothing rather than a guess.
*/
function costPhrase(cost) {
	return costWords(cost).phrase;
}
/**
* `costPhrase`, but null when any part of the cost has no words of its own here (a discard narrowed by a resource icon
* or a trait, Haywire 29038): for a line that states the whole cost (an attachment's removal chip), which must say
* "see card" rather than offer a cheaper-sounding cost than the card prints.
*/
function fullCostPhrase(cost) {
	const { phrase, unsaid } = costWords(cost);
	return unsaid ? null : phrase;
}
/** Card types a "discard a … you control" cost names plainly (`discardCards` with nothing narrower than its type). */
var DISCARD_TYPE_WORDS = {
	ally: "an ally",
	upgrade: "an upgrade",
	support: "a support"
};
/** "discard an ally you control", or null when the pick is narrower than one card type (a resource icon, a trait). */
function discardCardsPhrase(pick) {
	const { categories, ...narrower } = pick.query;
	if (Object.keys(narrower).length > 0 || pick.min !== 1 || (pick.max ?? 1) !== 1) return null;
	if ("measure" in pick || "superlative" in pick) return null;
	const word = categories?.length === 1 ? DISCARD_TYPE_WORDS[categories[0]] : void 0;
	return word ? `discard ${word} you control` : null;
}
/**
* The `AbilityCost` fields `costWords` has words for. Any other field set on a cost (exhausting another card, Love
* Triangle 55062) is a part the phrase leaves out, so `fullCostPhrase` gives none rather than a cheaper-sounding cost.
* `changeFormFolded` is engine bookkeeping, never a printed part.
*/
var WORDED_COST_FIELDS = /* @__PURE__ */ new Set([
	"changeForm",
	"changeFormFolded",
	"chooseTarget",
	"damageSelf",
	"damageThisCard",
	"discardCards",
	"discardFromHand",
	"discardSelf",
	"eachPlayer",
	"either",
	"exhaustIdentity",
	"exhaustSelf",
	"healCharacter",
	"healIdentity",
	"indirectDamage",
	"payPrintedCostOf",
	"resources",
	"resourcesX",
	"spendCounters"
]);
function costWords(cost) {
	if (!cost) return {
		phrase: null,
		unsaid: false
	};
	let unsaid = Object.entries(cost).some(([field, part]) => part !== void 0 && !WORDED_COST_FIELDS.has(field));
	const parts = [];
	if (cost.either) {
		const branches = cost.either.map((branch) => costWords(branch));
		if (branches.every((branch) => branch.phrase !== null && !branch.unsaid)) parts.push(branches.map((branch) => branch.phrase).join(" or "));
		else unsaid = true;
	}
	if (cost.changeForm) parts.push(`change to ${cost.changeForm === "hero" ? "hero" : "alter-ego"} form`);
	if (cost.exhaustSelf) parts.push("exhaust");
	if (cost.exhaustIdentity) parts.push("exhaust your identity");
	const everyone = eachPlayerPhrase(cost.eachPlayer);
	if (everyone) parts.push(everyone);
	const resources = resourcePhrase(cost.resources);
	if (resources) parts.push(resources);
	if (cost.resourcesX) parts.push(chosenSpendPhrase(cost.resourcesX));
	if (cost.chooseTarget) parts.push("choose a card");
	if (cost.spendCounters) {
		const { amount, counterType } = cost.spendCounters;
		parts.push(typeof amount === "number" ? `remove ${amount} ${counterType} counter${amount === 1 ? "" : "s"}` : `remove X ${counterType} counters`);
	}
	if (cost.damageSelf !== void 0) parts.push(typeof cost.damageSelf === "number" ? `take ${cost.damageSelf} damage` : "take damage");
	if (cost.damageThisCard !== void 0) parts.push(typeof cost.damageThisCard === "number" ? `deal ${cost.damageThisCard} damage to it` : "deal damage to it");
	if (cost.healIdentity !== void 0) parts.push(typeof cost.healIdentity === "number" ? `heal ${cost.healIdentity} damage` : "heal damage");
	if (cost.healCharacter) parts.push(`heal ${cost.healCharacter.amount} damage from a character`);
	if (cost.discardFromHand) {
		const { min, max, filter, combined } = cost.discardFromHand;
		if (filter && Object.keys(filter).some((key) => key !== "trait")) unsaid = true;
		const noun = filter?.trait ? `${filter.trait.charAt(0)}${filter.trait.slice(1).toLowerCase()} cards` : "cards";
		if (combined) parts.push(`discard ${noun} with a combined cost of ${combined.atLeast} or more`);
		else if (min === max) parts.push(`discard ${min} card${min === 1 ? "" : "s"}`);
		else if (max !== void 0) parts.push(`discard up to ${max} ${noun}`);
		else if (min > 0) parts.push(`discard at least ${min} ${noun}`);
		else parts.push(`discard any number of ${noun}`);
	}
	if (cost.discardCards) {
		const words = discardCardsPhrase(cost.discardCards);
		if (words) parts.push(words);
		else unsaid = true;
	}
	if (typeof cost.indirectDamage === "number") parts.push(`take ${cost.indirectDamage} indirect damage`);
	if (cost.discardSelf) parts.push("discard this card");
	if (cost.payPrintedCostOf) parts.push("pay a card's printed cost");
	return {
		phrase: parts.length > 0 ? parts.join(", ") : null,
		unsaid
	};
}
/**
* "each player exhausts, takes 1 damage": `AbilityCost.eachPlayer`, a cost every player in the game pays in kind
* (Crown of the Enchantress). Null when the cost has none or names no component.
*/
function eachPlayerPhrase(each) {
	if (!each) return null;
	const doing = [];
	if (each.exhaustIdentity) doing.push("exhausts");
	if (each.damageSelf) doing.push(`takes ${each.damageSelf} damage`);
	return doing.length > 0 ? `each player ${doing.join(", ")}` : null;
}
function resourcePhrase(resources) {
	if (!resources) return null;
	if (typeof resources === "number") return resources > 0 ? `spend ${resources}` : null;
	const typed = Object.entries(resources).filter((entry) => typeof entry[1] === "number" && entry[1] > 0).map(([type, amount]) => `${amount} ${type}`);
	return typed.length > 0 ? `spend ${typed.join(", ")}` : null;
}
// src/view/random-villain.ts
/** The family a `bySetup` villain is drawn from: the shared trait of the villain and its set-aside siblings ("AVATAR OF LOKI" -> "Avatar of Loki"). */
function bySetupVillainLabel(scenario, cardsById) {
	const traitSets = [scenario.villainCardId, ...scenario.setAsideVillainCardIds ?? []].map((id) => {
		const card = cardsById.get(id);
		const stage = card?.type === "villain" ? card.sides[0]?.stages[0] : void 0;
		return new Set((stage?.traits ?? []).map((t) => t));
	});
	const shared = [...traitSets[0] ?? []].find((t) => traitSets.every((set) => set.has(t)));
	if (!shared) return void 0;
	return shared.toLowerCase().split(" ").map((word, i) => i > 0 && ["of", "the"].includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
/**
* A card-keyed choice drawn at random that puts the drawn villain in play (Shadows in the Night): the record's own
* `villainCardId` is only the default option, a placeholder. One that keeps the draw set aside (Shadow Labyrinth) leaves
* the scenario's own villain as the villain, so it is not random here.
*/
var hasRandomChosenVillain = (scenario) => {
	const choice = scenario.villainOptions;
	return choice?.keyedBy === "card" && choice.selection === "random" && choice.chosenVillain !== "setAside";
};
/** True when the opening villain is not known until the game is dealt. */
var hasRandomVillain = (scenario) => scenario.randomVillainName !== void 0 || scenario.startingVillain === "bySetup" || hasRandomChosenVillain(scenario);
/** The card to show for a scenario: its villain, or its main scheme while the villain is not known until the deal. */
var scenarioCardIdOf = (scenario) => hasRandomVillain(scenario) ? scenario.mainSchemeCardId : scenario.villainCardId;
/**
* The label for a random opening villain, or undefined for a scenario that names its villain. `setNames` (encounter
* set id to name) names the pool a random chosen villain comes from ("Dark Protégé").
*/
function randomVillainLabel(scenario, cardsById, setNames, lang = "en") {
	if (scenario.randomVillainName !== void 0) return scenario.randomVillainName;
	if (hasRandomChosenVillain(scenario)) {
		const setId = scenario.villainOptions?.defaultSetId;
		return (setId ? setNames?.get(setId) : void 0) ?? t("scenario.randomVillain", void 0, lang);
	}
	return scenario.startingVillain === "bySetup" ? bySetupVillainLabel(scenario, cardsById) : void 0;
}
// src/view/foe-words.ts
/** True for a Civil War leader: a villain-type card printed as a leader. */
var isLeaderCard = (card) => card?.type === "villain" && card.printedType === "leader";
var isScenario = (subject) => "villainCardId" in subject;
/**
* "Villain"/"Leader" (or lower case / plural, per `options`) for a card or a scenario. A scenario whose opening
* villain is not known yet (`bySetup`, a random family) keeps the villain wording.
*/
function foeWord(subject, options = {}) {
	let leader = false;
	let plural = options.plural ?? false;
	if (subject !== void 0 && isScenario(subject)) {
		if (options.plural === void 0) plural = subject.multipleVillains !== void 0;
		leader = !hasRandomVillain(subject) && isLeaderCard(options.cardsById?.get(subject.villainCardId));
	} else leader = isLeaderCard(subject);
	const lang = options.lang ?? "en";
	if (options.lower) return leader ? t(plural ? "foe.leadersLower" : "foe.leaderLower", void 0, lang) : t(plural ? "foe.villainsLower" : "foe.villainLower", void 0, lang);
	return leader ? t(plural ? "foe.leaders" : "foe.leader", void 0, lang) : t(plural ? "foe.villains" : "foe.villain", void 0, lang);
}
export { randomVillainLabel as a, abilityShortLabelOf as c, keywordAbilityLabel as d, cardTextDisplay as f, hasRandomVillain as i, eachPlayerPhrase as l, isLeaderCard as n, scenarioCardIdOf as o, cardTextDisplayEs as p, hasRandomChosenVillain as r, abilityLabelOf as s, foeWord as t, fullCostPhrase as u };
