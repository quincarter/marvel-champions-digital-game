import { Bc as deckId } from "./src-CjKF1qqL.js";
import { D as holdsAspectCard, E as parseMarvelCdbDeckJsonText, F as splitTitleSuffix, I as MAX_IMPORT_TEXT_LENGTH, M as normalizeName, N as resolveTitleCopies, O as cardMatchesToken, j as indexByName, k as describeCandidates, m as communityDecks, z as CATALOG_REPRINTS } from "./src-DScCXzM6.js";
import { ct as hiddenNotReadyCard } from "./session-DZB5jeGQ.js";
import { d as isCommunityDeckId, o as matchesSearch, u as communityDeckIdOf } from "./roster-filter-f09bs0Cg.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { a as deckOptionOf, i as cachedDeckOption, l as pendingDeckOption, o as deckOptionsOf, u as preconDecks } from "./deck-list-model-JTT_Ej7y.js";
// ../content/src/import/from-text.ts
var problem = (code, message, cardIds) => ({
	code,
	message,
	...cardIds ? { cardIds } : {}
});
var HERO_LINE = /^\s*(?:hero|identity)\s*:\s*(.+?)\s*$/i;
var ASPECT_LINE = /^\s*aspect\s*:\s*(.+?)\s*$/i;
/** `2x Card Name`, `2 Card Name`, `x2 Card Name`. Quantity leads, so a group header like `Aggression (15)` never matches. */
var LEADING_QTY = /^\s*[xX]?\s*([+-]?\d+)\s*[xX]?\s+(.+?)\s*$/;
/**
* `Card Name x2`. Deliberately not `Card Name (2)`: that shape is
* indistinguishable from a group header printed the same way (`Justice (14)`,
* `Hero (5)`), and guessing which one a line is would risk exactly the "half
* a real card, half a section total" deck this parser exists to refuse.
*/
var TRAILING_QTY = /^\s*(.+?)\s*[xX]\s*([+-]?\d+)\s*$/;
/** Splits an aspect header's value on "and"/",", so `Aspect: Aggression and Justice` reads as two aspects. */
function splitAspects(value) {
	return value.split(/\s*(?:,|\band\b)\s*/i).map((part) => part.trim()).filter((part) => part.length > 0).map((part) => part.toLowerCase());
}
function parseLine(line) {
	const trimmed = line.trim();
	if (trimmed.length === 0) return null;
	const leading = LEADING_QTY.exec(trimmed);
	if (leading) return {
		raw: trimmed,
		quantityText: leading[1],
		name: leading[2]
	};
	const trailing = TRAILING_QTY.exec(trimmed);
	if (trailing) return {
		raw: trimmed,
		quantityText: trailing[2],
		name: trailing[1]
	};
	return null;
}
/** `Deck name: Stolen Thunder!`, `Name: …`, `Title: …`: the deck's own name, when the export carries one. */
var NAME_LINE = /^\s*(?:deck\s*name|deck\s*title|name|title)\s*:\s*(.+?)\s*$/i;
/** Summary/metadata lines a text export prints (`Deck Size: 40`, `Total Cards: 40`): informational, never cards. */
var META_LINE = /^\s*(?:deck\s*size|total(?:\s*cards)?|cards?|size|deck|pack|packs|set|sets|author|source|url|link|description|notes?|date|version|created|updated|tags?)\s*:/i;
/** Comment and rule lines: `# Hero`, `// notes`, `-----`, `=====`, `**Hero**`. */
var COMMENT_LINE = /^\s*(?:#|\/\/|--|==|\*\*|>)/;
/**
* Section names a text export prints between card groups. A bare line made of one of these (optionally with a
* `(14)` count or a trailing colon) is a header, not a card.
*/
var SECTION_WORDS = /* @__PURE__ */ new Set([
	"hero",
	"hero cards",
	"basic",
	"basic cards",
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool",
	"determination",
	"aspect",
	"aspect cards",
	"event",
	"events",
	"ally",
	"allies",
	"upgrade",
	"upgrades",
	"support",
	"supports",
	"resource",
	"resources",
	"obligation",
	"obligations",
	"nemesis",
	"nemesis set",
	"signature",
	"signature cards",
	"campaign",
	"campaign cards",
	"other",
	"other cards",
	"cards",
	"deck",
	"main deck",
	"identity",
	"sideboard"
]);
var COUNT_SUFFIX = /\s*\(\s*\d+(?:\s*cards?)?\s*\)\s*$/i;
function isSectionHeader(line) {
	const bare = line.trim().replace(COUNT_SUFFIX, "").replace(/\s*:\s*$/, "").trim().toLowerCase();
	return SECTION_WORDS.has(bare);
}
function parseDecklistText(text, pool) {
	if (text.trim().length === 0) return {
		ok: false,
		problems: [problem("invalid_input", "Paste a decklist first.")]
	};
	if (text.length > 2e4) return {
		ok: false,
		problems: [problem("oversized_input", `That decklist is ${text.length} characters, more than the ${MAX_IMPORT_TEXT_LENGTH} this importer accepts.`)]
	};
	const lines = text.split(/\r?\n/);
	if (lines.length > 300) return {
		ok: false,
		problems: [problem("oversized_input", `That decklist has ${lines.length} lines, more than the 300 this importer accepts.`)]
	};
	const problems = [];
	let heroName = null;
	const aspects = [];
	const cardLines = [];
	const names = indexByName(pool);
	const notes = [];
	let deckName = null;
	let seenContent = false;
	for (const [index, line] of lines.entries()) {
		const trimmed = line.trim();
		if (trimmed.length === 0) continue;
		const hero = HERO_LINE.exec(line);
		if (hero) {
			heroName = hero[1];
			seenContent = true;
			continue;
		}
		const aspect = ASPECT_LINE.exec(line);
		if (aspect) {
			aspects.push(...splitAspects(aspect[1]));
			seenContent = true;
			continue;
		}
		const named = NAME_LINE.exec(line);
		if (named) {
			deckName ??= named[1];
			continue;
		}
		if (META_LINE.test(line) || COMMENT_LINE.test(line) || isSectionHeader(trimmed)) continue;
		const card = parseLine(line);
		if (card) {
			cardLines.push({
				...card,
				lineNumber: index + 1
			});
			seenContent = true;
			continue;
		}
		if ((names.get(normalizeName(trimmed)) ?? []).some((c) => c.type !== "hero_identity")) {
			cardLines.push({
				raw: trimmed,
				quantityText: "1",
				name: trimmed,
				lineNumber: index + 1
			});
			seenContent = true;
			continue;
		}
		if (!seenContent && deckName === null) {
			deckName = trimmed;
			continue;
		}
		notes.push({
			code: "unreadable_line",
			message: `Could not read line ${index + 1}: ${trimmed}`
		});
	}
	if (!heroName) problems.push(problem("missing_identity", "No \"Hero:\" or \"Identity:\" line was found, so no identity can be determined."));
	if (cardLines.length === 0) problems.push(problem("invalid_input", "No card lines were recognized in this text (expected lines like \"2x Web-Shooter\")."));
	const byName = names;
	let identityCard = null;
	if (heroName) {
		const isIdentity = (card) => card.type === "hero_identity";
		let candidates = (byName.get(normalizeName(heroName)) ?? []).filter(isIdentity);
		const suffix = candidates.length === 0 ? splitTitleSuffix(heroName) : null;
		if (suffix) {
			const titled = (byName.get(normalizeName(suffix.title)) ?? []).filter(isIdentity);
			const picked = titled.filter((card) => cardMatchesToken(card, suffix.token));
			candidates = picked.length > 0 ? picked : titled;
			heroName = suffix.title;
		}
		if (candidates.length > 1) {
			const listed = new Set(cardLines.map((line) => normalizeName(splitTitleSuffix(line.name)?.title ?? line.name)));
			const score = (identity) => new Set([...listed].filter((title) => (byName.get(title) ?? []).some((card) => "aspect" in card && card.aspect === `hero:${identity.id}`))).size;
			const scored = candidates.map((card) => [card, score(card)]).sort((x, y) => y[1] - x[1]);
			if (scored[0][1] > 0 && scored[0][1] > scored[1][1]) candidates = [scored[0][0]];
		}
		if (candidates.length === 0) problems.push(problem("unknown_identity", `No hero identity named "${heroName}" is in the card pool.`));
		else if (candidates.length > 1) problems.push(problem("ambiguous_card_name", `More than one hero identity is named "${heroName}": ${describeCandidates(candidates)}. Write the one you mean with its code, like "Hero: ${heroName} (${candidates[0].id})", or import by MarvelCDB id.`, candidates.map((card) => card.id)));
		else identityCard = candidates[0];
	}
	const context = {
		identity: identityCard,
		aspects
	};
	const merged = /* @__PURE__ */ new Map();
	for (const line of cardLines) {
		const key = normalizeName(line.name);
		const existing = merged.get(key);
		merged.set(key, {
			quantity: (existing?.quantity ?? 0) + Number(line.quantityText),
			raw: line.raw,
			name: line.name
		});
	}
	const totals = /* @__PURE__ */ new Map();
	const addCard = (cardId, quantity) => totals.set(cardId, (totals.get(cardId) ?? 0) + quantity);
	for (const [key, { quantity, raw, name }] of merged) {
		if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
			problems.push(problem("invalid_quantity", `"${raw}" lists a quantity of ${quantity}, which is not a whole number between 1 and 50.`));
			continue;
		}
		let matches = byName.get(key) ?? [];
		let suffixed = false;
		let label = name;
		if (matches.length === 0) {
			const suffix = splitTitleSuffix(name);
			if (suffix) {
				const titled = byName.get(normalizeName(suffix.title)) ?? [];
				const picked = titled.filter((card) => cardMatchesToken(card, suffix.token));
				matches = picked.length > 0 ? picked : titled;
				suffixed = picked.length > 0;
				label = suffix.title;
			}
		}
		if (matches.length === 0) {
			problems.push(problem("unknown_card", `No card named "${raw}" is in the card pool.`));
			continue;
		}
		if (matches.length === 1) {
			addCard(matches[0].id, quantity);
			continue;
		}
		const split = resolveTitleCopies(matches, quantity, context, CATALOG_REPRINTS);
		if (!split) {
			const candidates = matches.filter((card) => card.type !== "hero_identity" && "aspect" in card);
			problems.push(problem("ambiguous_card_name", `"${label}" is printed as ${matches.length} different cards and this decklist doesn't say which one${suffixed ? " (even with that pack)" : ""}: ${describeCandidates(candidates.length > 0 ? candidates : matches)}. Write the one you mean with its code, like "${quantity}x ${label} (${(candidates[0] ?? matches[0]).id})", or import by MarvelCDB id.`, matches.map((card) => card.id)));
			continue;
		}
		for (const [cardId, qty] of split) addCard(cardId, qty);
	}
	const cards = [...totals].map(([cardId, quantity]) => ({
		cardId,
		quantity
	}));
	if (aspects.length === 0 && holdsAspectCard(cards, pool)) problems.push(problem("missing_aspect", "No \"Aspect:\" line was found."));
	if (problems.length > 0 || !identityCard) return {
		ok: false,
		problems
	};
	return {
		ok: true,
		heroName,
		deckName,
		contents: {
			identityCardId: identityCard.id,
			aspects,
			cards
		},
		...notes.length > 0 ? { notes } : {}
	};
}
// ../content/src/import/to-text.ts
function exportDecklistText$1(deck, pool) {
	const byId = new Map(pool.map((card) => [card.id, card]));
	const byName = indexByName(pool);
	const identity = byId.get(deck.identityCardId) ?? null;
	const context = {
		identity,
		aspects: deck.aspects.map((a) => a.toLowerCase())
	};
	const heroTwins = identity ? (byName.get(normalizeName(identity.name)) ?? []).filter((c) => c.type === "hero_identity") : [];
	const lines = [`Hero: ${identity ? heroTwins.length > 1 ? `${identity.name} (${identity.id})` : identity.name : deck.identityCardId}`];
	for (const aspect of deck.aspects) lines.push(`Aspect: ${aspect.charAt(0).toUpperCase()}${aspect.slice(1)}`);
	const groups = /* @__PURE__ */ new Map();
	for (const entry of deck.cards) {
		const card = byId.get(entry.cardId);
		if (!card) continue;
		const key = normalizeName(card.name);
		const group = groups.get(key) ?? {
			name: card.name,
			copies: /* @__PURE__ */ new Map()
		};
		group.copies.set(card.id, (group.copies.get(card.id) ?? 0) + entry.quantity);
		groups.set(key, group);
	}
	const out = [];
	for (const [key, { name, copies }] of groups) {
		const total = [...copies.values()].reduce((a, b) => a + b, 0);
		const matches = byName.get(key) ?? [];
		if (matches.length === 1 || (() => {
			const resolved = resolveTitleCopies(matches, total, context, CATALOG_REPRINTS);
			return resolved !== null && resolved.size === copies.size && [...copies].every(([id, quantity]) => resolved.get(id) === quantity);
		})()) out.push({
			name,
			line: `${total}x ${name}`
		});
		else for (const [id, quantity] of copies) out.push({
			name,
			line: `${quantity}x ${name} (${id})`
		});
	}
	out.sort((a, b) => a.name.localeCompare(b.name) || a.line.localeCompare(b.line));
	for (const { line } of out) lines.push(line);
	return lines.join("\n");
}
// src/view/deck-import-model.ts
/**
* Turning a successful `@mc/content` import parse into a `Deck` this app can
* store and seat. The parsing itself (resolving untrusted decklist data to
* card ids) is `@mc/content`'s job (`import/`); this module's job is the
* client-specific remainder — assigning an id, naming the deck, and recording
* where it came from (`DeckSource`) — kept pure by taking `now`/`newId` as
* arguments rather than reading a clock or `crypto` itself, the same pattern
* `EngineSessionCore` uses for the same reason (testable without mocking
* globals).
*/
/** The pool an importer reads titles and codes from: a not-ready pack's cards are left out, so they are reported as unknown cards. */
var importablePool = (env) => env.pool.filter((card) => !hiddenNotReadyCard(card));
/** `name`, or `name (2)`, `name (3)` … the first one not already taken (case-insensitive). */
function uniqueDeckName(name, existing = []) {
	const taken = new Set(existing.map((n) => n.trim().toLowerCase()));
	if (!taken.has(name.toLowerCase())) return name;
	for (let n = 2;; n += 1) {
		const candidate = `${name} (${n})`;
		if (!taken.has(candidate.toLowerCase())) return candidate;
	}
}
/** The decklist's own name when the import carried one, else "<Hero> (imported)", else `fallback`; made unique. */
function nameFor(deckName, heroName, fallback, existing) {
	const own = deckName?.trim();
	return uniqueDeckName(own ? own : heroName ? `${heroName} (imported)` : fallback, existing);
}
var warningsOf = (result) => (result.notes ?? []).filter((note) => note.code === "unreadable_line" || note.code === "identity_set_filled" || note.code === "linked_card_dropped").map((note) => note.message);
/** Import-by-paste: works with no network, per PLAN.md Phase 9's "build it first; it is also the easiest to test". */
function importFromPasteText(text, env) {
	const result = parseDecklistText(text, importablePool(env));
	if (!result.ok) return {
		ok: false,
		problems: result.problems
	};
	const now = env.now();
	return {
		ok: true,
		warnings: warningsOf(result),
		deck: {
			id: deckId(env.newId()),
			name: nameFor(result.deckName, result.heroName, "Imported deck", env.existingNames),
			identityCardId: result.contents.identityCardId,
			aspects: result.contents.aspects,
			cards: result.contents.cards,
			poolVersion: env.poolVersion,
			source: {
				kind: "imported",
				site: "marvelcdb",
				marvelcdbDeckId: null,
				url: null,
				importedAt: now
			},
			updatedAt: now
		}
	};
}
/**
* Import from a MarvelCDB deck/decklist JSON response body — fetched by the
* caller (the dev/preview-only same-origin route; see
* `vite-marvelcdb-import.ts`), never by this module, which stays
* network-free like the rest of `@mc/content`'s import layer.
*/
function importFromMarvelCdbResponseText(responseText, ref, sourceUrl, env) {
	const result = parseMarvelCdbDeckJsonText(responseText, importablePool(env));
	if (!result.ok) return {
		ok: false,
		problems: result.problems
	};
	const now = env.now();
	return {
		ok: true,
		warnings: warningsOf(result),
		deck: {
			id: deckId(env.newId()),
			name: nameFor(result.deckName, result.heroName, `MarvelCDB ${ref.kind} #${ref.id}`, env.existingNames),
			identityCardId: result.contents.identityCardId,
			aspects: result.contents.aspects,
			cards: result.contents.cards,
			poolVersion: env.poolVersion,
			source: {
				kind: "imported",
				site: "marvelcdb",
				marvelcdbDeckId: ref.id,
				url: sourceUrl,
				importedAt: now
			},
			updatedAt: now
		}
	};
}
/**
* "Export" (W9, docs/phase4-screen-gaps.md §3): a decklist a player can copy out, paste into another client, or feed
* straight back into `importFromPasteText`. The format and its round-trip guarantee live next to the importer
* (`@mc/content`'s `import/to-text.ts`: a title shared by several cards is written with its code, `1x Cable (44002)`).
*/
function exportDecklistText(deck, pool) {
	return exportDecklistText$1(deck, Array.isArray(pool) ? pool : Object.values(pool));
}
// src/view/community-decks-model.ts
var cardsById = (pool) => {
	if (!Array.isArray(pool)) return (id) => pool[id];
	const map = new Map(pool.map((card) => [card.id, card]));
	return (id) => map.get(id);
};
/** The hero's lock, else the lock of the first card whose wave is still shut. */
function communityDeckLock(entry, pool, gate) {
	const heroLock = gate.heroLock(entry.identityCardId);
	if (heroLock) return heroLock;
	const cardOf = cardsById(pool);
	for (const { cardId } of entry.contents.cards) {
		const card = cardOf(cardId);
		const lock = gate.waveLock(card?.cycleId);
		if (lock) return card ? `${lock} (${card.name})` : lock;
	}
	return null;
}
/** `entry` as a `Deck` for display. `updatedAt` is left unset: "recently changed" is about the player's own edits. */
function communityDeckAsDeck(entry, poolVersion) {
	const known = decksOfEntry.get(entry);
	if (known?.poolVersion === poolVersion) return known;
	const deck = buildCommunityDeck(entry, poolVersion);
	decksOfEntry.set(entry, deck);
	return deck;
}
var decksOfEntry = /* @__PURE__ */ new WeakMap();
function buildCommunityDeck(entry, poolVersion) {
	return {
		id: deckId(communityDeckIdOf(entry.marvelcdbId)),
		name: entry.name,
		identityCardId: entry.contents.identityCardId,
		aspects: entry.contents.aspects,
		cards: entry.contents.cards,
		poolVersion,
		source: {
			kind: "imported",
			site: "marvelcdb",
			marvelcdbDeckId: String(entry.marvelcdbId),
			url: entry.url,
			importedAt: entry.publishedAt ?? ""
		}
	};
}
/** The catalog entry a deck came from: a community offer itself, or a saved copy of one (by its MarvelCDB id). */
function communityEntryOf(deck, catalog) {
	if (deck.source.kind !== "imported" || deck.source.marvelcdbDeckId === null) return null;
	const id = deck.source.marvelcdbDeckId;
	return catalog.find((entry) => String(entry.marvelcdbId) === id) ?? null;
}
/** Every catalog deck as an offer, in catalog order (by hero, then MarvelCDB id). */
function communityOffers(input) {
	const owned = new Set(input.savedDecks.flatMap((deck) => deck.source.kind === "imported" && deck.source.marvelcdbDeckId !== null ? [deck.source.marvelcdbDeckId] : []));
	const optionOf = input.optionOf ?? ((deck) => deckOptionOf(deck, input.pool, input.poolVersion, input.deps));
	return input.catalog.map((entry) => ({
		entry,
		option: optionOf(communityDeckAsDeck(entry, input.poolVersion)),
		lock: communityDeckLock(entry, input.pool, input.gate),
		added: owned.has(String(entry.marvelcdbId))
	}));
}
function communityOfferMatches(offer, filter) {
	const { entry } = offer;
	const fields = [
		entry.name,
		entry.heroName,
		offer.option.identityName,
		entry.author,
		...entry.aspects,
		"community"
	];
	if (!matchesSearch(fields, filter.text)) return false;
	if (filter.aspect && !entry.aspects.includes(filter.aspect)) return false;
	if (filter.availableOnly && (offer.lock !== null || !offer.option.legal)) return false;
	return true;
}
/**
* Every community deck as a seatable option (Take your seats), in catalog order. Pure: no saved decks and no gate, since
* a seat asks the engine for legality (`deckOptionOf`) and the progression gate separately (`testedDeckLockOf`).
*/
function testedDeckOptions(catalog, pool, poolVersion, deps) {
	return catalog.map((entry) => deckOptionOf(communityDeckAsDeck(entry, poolVersion), pool, poolVersion, deps));
}
/** The catalog entry behind a deck that is a community offer itself (its id is `community:<id>`), not a saved copy of one. */
function testedEntryOf(deck, catalog) {
	const id = deck.id;
	if (!isCommunityDeckId(id)) return null;
	return catalog.find((entry) => communityDeckIdOf(entry.marvelcdbId) === id) ?? null;
}
/** What opens a tested deck's hero or card wave, or null when it may sit at a table (or the deck is not a tested one). */
function testedDeckLockOf(deck, catalog, pool, gate) {
	const entry = testedEntryOf(deck, catalog);
	return entry ? communityDeckLock(entry, pool, gate) : null;
}
/** A hero tile's second line for a tested deck: "by andyr · MarvelCDB". Null for any other deck. */
function testedSubtitleOf(deck, catalog) {
	const entry = testedEntryOf(deck, catalog);
	return entry ? `${communityCredit(entry)} · MarvelCDB` : null;
}
/** What the hero search box also looks in for a tested deck: its author, its hero, and the words "tested" and "MarvelCDB". */
function testedSearchFieldsOf(deck, catalog) {
	const entry = testedEntryOf(deck, catalog);
	return entry ? [
		entry.author,
		entry.heroName,
		"tested",
		"marvelcdb"
	] : [];
}
/** "by andyr". */
var communityCredit = (entry) => `by ${entry.author}`;
/**
* "Tested" for a deck that passed this game's import, legality and play checks and is still legal in the pool the
* player is running; the lock or the engine's own problem otherwise.
*/
function communityStatusText(offer) {
	if (offer.lock) return "Locked";
	if (offer.option.checking) return "Checking…";
	return offer.option.legal ? "Tested" : "Not legal";
}
/** `communityMetaLine` from fullest to shortest, for a row that takes the first that fits (see `deckMetaCandidates`). */
function communityMetaCandidates(offer) {
	const { entry } = offer;
	const aspects = entry.aspects.map((aspect) => aspectName(aspect)).join(" + ");
	const who = [entry.heroName, ...aspects ? [aspects] : []].join(" · ");
	if (offer.lock) return [`${communityCredit(entry)} · ${offer.lock}`, offer.lock];
	const status = communityStatusText(offer);
	return [
		`${communityCredit(entry)} · ${status}${offer.added ? " · in your decks" : ""} · ${who}`,
		`${communityCredit(entry)} · ${status}`,
		status
	];
}
/**
* "Published Nov 6, 2019 · v1.0": when the author published this decklist and its MarvelCDB version. MarvelCDB's
* `date_update` is deliberately not shown (it moves without the deck changing). Null when neither is known.
*/
function communityPublishedText(entry) {
	const parts = [];
	if (entry.publishedAt) {
		const date = new Date(entry.publishedAt).toLocaleDateString("en-US", {
			year: "numeric",
			month: "short",
			day: "numeric",
			timeZone: "UTC"
		});
		parts.push(`Published ${date}`);
	}
	if (entry.version) parts.push(`v${entry.version}`);
	return parts.length > 0 ? parts.join(" · ") : null;
}
/**
* The author's MarvelCDB write-up as plain paragraphs: Markdown and HTML marks dropped, links and images reduced to
* their words, card links (`[Nick Fury](/card/01084)`) to the card's name. One string per paragraph or list item;
* empty when the fixture was saved without a write-up.
*/
function communityNotesOf(description) {
	const text = description.replace(/\r\n?/g, "\n").replace(/```[\s\S]*?```/g, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n").replace(/<[^>\n]+>/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\]\([^)\s]*\)/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'");
	const paragraphs = [];
	let current = [];
	const flush = () => {
		const joined = current.join(" ").replace(/\s+/g, " ").trim();
		if (joined.length > 0) paragraphs.push(joined);
		current = [];
	};
	for (const rawLine of text.split("\n")) {
		const line = rawLine.trim();
		if (line.length === 0 || /^([-*_=]\s*){3,}$/.test(line) || /^\|?[\s:|-]+\|?$/.test(line)) {
			flush();
			continue;
		}
		const heading = /^#{1,6}\s*(.*?)\s*#*$/.exec(line);
		const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
		const quote = /^>+\s?(.*)$/.exec(line);
		const body = (heading?.[1] ?? item?.[1] ?? quote?.[1] ?? line).replace(/(\*\*|__)(.*?)\1/g, "$2").replace(/(\*|_)(?=\S)(.*?)(?<=\S)\1/g, "$2").replace(/~~(.*?)~~/g, "$1").replace(/`([^`]*)`/g, "$1").replace(/\|/g, " ");
		if (heading || item) {
			flush();
			current.push(item ? `• ${body}` : body);
			flush();
		} else current.push(body);
	}
	flush();
	return paragraphs;
}
/**
* The player's own editable copy of a community deck: the same cards under the decklist's own name (made unique),
* recorded as an import from that MarvelCDB decklist so the author's credit and link stay with it.
*/
function addCommunityDeck(entry, env) {
	const now = env.now();
	return {
		id: deckId(env.newId()),
		name: uniqueDeckName(entry.name, env.existingNames),
		identityCardId: entry.contents.identityCardId,
		aspects: [...entry.contents.aspects],
		cards: entry.contents.cards.map(({ cardId, quantity }) => ({
			cardId,
			quantity
		})),
		poolVersion: env.poolVersion,
		source: {
			kind: "imported",
			site: "marvelcdb",
			marvelcdbDeckId: String(entry.marvelcdbId),
			url: entry.url,
			importedAt: now
		},
		updatedAt: now
	};
}
// src/view/seatable-decks.ts
/**
* Every deck a seat can take: the precons, the player's saved decks, and the tested community decks
* (`@mc/cards`'s `communityDecks`). The community decks are offers, never stored, so any screen that turns a seated deck
* id back into a deck (Take your seats, Table setup) has to ask for them here or it would drop the seat.
*/
var catalog = null;
/** The catalog, read once: it is fixed data. */
var testedCatalog = () => catalog ??= communityDecks();
var tested = null;
/** Precons, then saved decks, then the tested community decks. The tested options are validated once per pool. */
function seatableDeckOptionsOf(savedDecks, pool, poolVersion, deps) {
	if (tested?.key !== poolVersion || tested.pool !== pool) tested = {
		key: poolVersion,
		pool,
		options: testedDeckOptions(testedCatalog(), pool, poolVersion, deps)
	};
	return [...deckOptionsOf(savedDecks, pool, poolVersion, deps), ...tested.options];
}
/** Every deck a seat can take, as decks: the precons, the saved decks, then the tested community decks (same order as `seatableDeckOptionsOf`). */
function seatableDecksOf(savedDecks, poolVersion) {
	return [
		...preconDecks(poolVersion),
		...savedDecks,
		...testedCatalog().map((entry) => communityDeckAsDeck(entry, poolVersion))
	];
}
/**
* The decks' options with no checking done here: a deck whose status is known (cached, or answered by a worker and
* primed) carries it, any other is the "Checking…" stand-in. A picker draws at once from this and redraws when a
* worker's answers arrive, instead of judging every deck on the main thread before the first paint.
*/
function seatableOptionsNow(decks, pool, poolVersion, deps) {
	return decks.map((deck) => cachedDeckOption(deck, pool, poolVersion, deps) ?? pendingDeckOption(deck, pool));
}
export { parseDecklistText as C, exportDecklistText$1 as S, testedSearchFieldsOf as _, addCommunityDeck as a, importFromMarvelCdbResponseText as b, communityEntryOf as c, communityOfferMatches as d, communityOffers as f, testedEntryOf as g, testedDeckLockOf as h, testedCatalog as i, communityMetaCandidates as l, communityStatusText as m, seatableDecksOf as n, communityCredit as o, communityPublishedText as p, seatableOptionsNow as r, communityDeckAsDeck as s, seatableDeckOptionsOf as t, communityNotesOf as u, testedSubtitleOf as v, importFromPasteText as x, exportDecklistText as y };
