import { _ as currentPoolKey, g as currentPool, l as POOL_VERSION, p as currentDeps } from "./pool-H7vPnMc2.js";
import { Fi as validateDeck, Ni as requiredIdentitySet } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { A as browsablePool, B as packFilterChoices, F as foldOutsideAspects, M as deckRuleRefusals, Ot as openRunPacksNow, R as legalityOf, rt as traitFilterChoices, z as outsideAspectMatches } from "./session-DZB5jeGQ.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { p as verdictOf } from "./deck-list-model-JTT_Ej7y.js";
import { t as POOL_STATS_NAMES } from "./player-stats-names-BDSg95Sk.js";
import { c as fromYourGamesOf, r as againstVillainOf } from "./deck-insights-D6XcfBGN.js";
import { n as campaignPool } from "./campaign-pool-Ddw6KGNO.js";
import { c as deckStatsOf } from "./deck-stats-DrA9y1mD.js";
// src/content/pool-spec.ts
/**
* The pool the deck screens build against, as the pool worker takes it (`view/pool-protocol.ts`'s `PoolSpec`) and as the
* main-thread fallback reads it (`PoolSource`). The Decks screen browses `currentPool()`; the deck builder in a
* campaign's deck edit builds against `campaignPool()`, the open run's own pack copies on top.
*/
/** What the worker builds its pool from; the key is `currentPoolKey()` (and the run's packs in a campaign). */
function poolSpecOf(campaign) {
	const loaded = loadedPacks();
	if (!campaign) return {
		key: currentPoolKey(),
		loaded,
		run: null
	};
	const run = openRunPacksNow();
	return {
		key: `${currentPoolKey()}|run:${run.map((pack) => `${pack.id}@${pack.version}`).join(",")}`,
		loaded,
		run
	};
}
/** The same pool as cards, for the synchronous fallback. */
var poolSourceOf = (campaign) => ({
	cards: () => campaign() ? campaignPool() : currentPool(),
	deps: currentDeps
});
// src/view/pool-host.ts
var BY_ID = /* @__PURE__ */ new WeakMap();
var byIdOf = (cards) => {
	let map = BY_ID.get(cards);
	if (!map) BY_ID.set(cards, map = new Map(cards.map((card) => [card.id, card])));
	return map;
};
var count = (deck, cardId) => deck.cards.find((line) => line.cardId === cardId)?.quantity ?? 0;
/** `BuilderState.browsable`'s old body: the cards the pool lists for this state of the builder, and what the deck's verdict is. */
function builder(ctx, a) {
	const identity = ctx.identity(a.identityId);
	const { deck } = a;
	const held = new Set(a.held);
	const ranking = ctx.ranking(a.ranking);
	const listed = browsablePool(ctx.cards, identity, deck.aspects, a.filter, a.sort, a.packs, held, ranking);
	const searched = ranking ? listed.filter((card) => ranking.has(card.id)) : listed;
	const hidden = a.hideSignature ? new Set(requiredIdentitySet(identity, ctx.cards).filter((line) => count(deck, line.cardId) >= line.quantity).map((line) => line.cardId)) : null;
	const legal = hidden ? searched.filter((card) => !hidden.has(card.id)) : searched;
	let cards = legal;
	let outside = /* @__PURE__ */ new Map();
	if (a.searched) {
		const found = [...outsideAspectMatches(ctx.cards, identity, deck.aspects, a.filter, a.sort, a.packs, ranking)].filter(([card]) => !ranking || ranking.has(card.id));
		if (found.length > 0) {
			const folded = foldOutsideAspects(legal, found);
			outside = new Map(folded.aspects);
			cards = folded.cards;
		}
	}
	const removed = a.removed ? new Set(a.removed) : null;
	const prohibited = a.prohibited ? new Set(a.prohibited) : null;
	if (removed || prohibited) cards = cards.filter((card) => {
		const id = card.id;
		if (count(deck, id) > 0) return true;
		return !removed?.has(id) && !prohibited?.has(id);
	});
	return {
		ids: cards.map((card) => card.id),
		outside: [...outside],
		validation: legalityOf(deck, ctx.cards),
		stats: deckStatsOf(deck, ctx.cards)
	};
}
/** The refusal functions built for a deck, kept while the same deck and rules are asked about. */
var refusalCache = null;
function refusals(ctx, a) {
	const key = JSON.stringify([
		a.identityId,
		a.deck.cards,
		a.deck.aspects,
		a.rules,
		ctx.cards.length
	]);
	if (refusalCache?.key !== key) refusalCache = {
		key,
		fn: deckRuleRefusals(a.deck, ctx.identity(a.identityId), ctx.cards, a.rules)
	};
	const fn = refusalCache.fn;
	const out = {};
	for (const id of a.ids) out[id] = [fn(id, 1), fn(id, -1)];
	return out;
}
function choices(ctx, a) {
	const identity = ctx.identity(a.identityId);
	const { packs, cycles } = packFilterChoices(ctx.cards, identity, a.aspects, a.filter, a.packs);
	return {
		traits: traitFilterChoices(ctx.cards, identity, a.aspects, a.filter, a.packs),
		packs,
		cycles
	};
}
/** `decks-pool-model`'s `poolCardsOf`: the selected deck's browsable pool, searched and sorted. */
function decksPool(ctx, a) {
	const browsable = browsablePool(ctx.cards, ctx.identity(a.identityId), a.deck.aspects, a.filter);
	const inDeck = new Set(a.deck.cards.map((entry) => entry.cardId));
	const inScope = a.deckListOnly ? browsable.filter((card) => inDeck.has(card.id)) : browsable;
	const ranking = ctx.ranking(a.ranking);
	const found = ranking ? inScope.filter((card) => ranking.has(card.id)) : inScope;
	const pool = ranking ? [...found].sort((x, y) => (ranking.get(y.id) ?? 0) - (ranking.get(x.id) ?? 0)) : found;
	const costOf = (card) => "cost" in card ? card.cost : Number.POSITIVE_INFINITY;
	return { ids: (a.byCost ? [...pool].sort((x, y) => costOf(x) - costOf(y) || x.name.localeCompare(y.name)) : pool).map((card) => card.id) };
}
function games(ctx, a) {
	const insights = ctx.insights("insights", a.insights);
	const held = a.deck.cards.map((line) => line.cardId);
	const identityCardId = a.deck.identityCardId;
	const view = insights ? fromYourGamesOf(insights, identityCardId, held, a.deck.aspects, POOL_STATS_NAMES) : {
		headline: null,
		insight: null,
		cut: [],
		tryCards: [],
		keep: [],
		note: null,
		note: null
	};
	const source = a.against ? a.against.own ? insights : ctx.insights("againstInsights", a.againstInsights) : null;
	return {
		view,
		against: a.against && source ? againstVillainOf(source, a.against.villain, identityCardId, held, a.deck.aspects, POOL_STATS_NAMES) : null,
		listed: a.listed ? browsablePool(ctx.cards, ctx.identity(a.identityId), a.deck.aspects, {}).map((card) => card.id) : null
	};
}
function campaign(ctx, a) {
	return validateDeck(a.deck, ctx.cards, { campaign: a.context });
}
function verdicts(ctx, a) {
	return a.decks.map((deck) => verdictOf(deck, ctx.cards, POOL_VERSION, ctx.deps));
}
var OPS = {
	builder,
	refusals,
	choices,
	decksPool,
	games,
	campaign,
	verdicts
};
var PoolHost = class {
	#source;
	#blobs = /* @__PURE__ */ new Map();
	#rankingSource = null;
	#rankingMap;
	constructor(source) {
		this.#source = source;
	}
	setBlob(name, value) {
		this.#blobs.set(name, value);
		if (name === "ranking") this.#rankingSource = null;
	}
	/** The cards this host builds against. */
	get cards() {
		return this.#source.cards();
	}
	run(op, args) {
		const cards = this.#source.cards();
		const byId = byIdOf(cards);
		const ctx = {
			cards,
			byId,
			deps: this.#source.deps(),
			identity: (id) => {
				const card = byId.get(id);
				if (card?.type !== "hero_identity") throw new Error(`pool worker: ${id} is not a hero identity`);
				return card;
			},
			ranking: (ref) => {
				if (ref === null) return void 0;
				const entries = this.#blobs.get("ranking");
				if (!entries) return void 0;
				if (this.#rankingSource !== entries) {
					this.#rankingSource = entries;
					this.#rankingMap = new Map(entries);
				}
				return this.#rankingMap;
			},
			insights: (name, ref) => ref === null ? null : this.#blobs.get(name) ?? null
		};
		return OPS[op](ctx, args);
	}
};
// src/view/pool-client.ts
/**
* The main-thread side of the pool worker (issue #1091). A screen reads an answer by asking for it with the state it is
* showing: `read(slot, op, args)` returns the newest answer it has, and the answer for exactly these arguments if it has
* that one (`fresh`). A question the worker has not answered is sent once; while it is out the screen keeps drawing the
* last answer (a list never goes blank or flickers), and the screen is told when the new one lands (`onChange`). Only
* the newest question of a slot is wanted: an older answer that arrives late is dropped.
*
* Where there is no worker (Vitest, a browser that refuses one, a worker that fails) the same `PoolHost` answers here,
* before `read` returns, so `fresh` is always true and nothing is ever stale.
*/
var PoolClient = class {
	#transport;
	#context;
	#onChange;
	#slots = /* @__PURE__ */ new Map();
	#local = null;
	#blobValues = /* @__PURE__ */ new Map();
	#destroyed = false;
	constructor(transport, context, onChange) {
		this.#transport = transport;
		this.#context = context;
		this.#onChange = onChange;
		transport.buildsDocuments();
	}
	/** True while a worker answers (so an answer may arrive after `read`); false where the fallback answers at once. */
	get async() {
		return this.#transport.usesWorker;
	}
	#blob = (name, value) => {
		if (value === null || value === void 0) return null;
		this.#blobValues.set(name, value);
		this.#local?.setBlob(name, value);
		return this.#transport.setBlob(name, value);
	};
	#localHost() {
		if (!this.#local) {
			this.#local = new PoolHost(this.#context.source());
			for (const [name, value] of this.#blobValues) this.#local.setBlob(name, value);
		}
		return this.#local;
	}
	#send(op, args, done) {
		this.#transport.setPoolSpec(this.#context.spec());
		this.#transport.askPool(op, args, () => this.#localHost().run(op, args), (answer) => {
			if (!this.#destroyed) done(answer);
		});
	}
	/** One question, answered to `done` (here, before this returns, if there is no worker). */
	ask(op, make, done) {
		if (!this.#destroyed) this.#send(op, make(this.#blob), done);
	}
	/** The newest answer to `op` in `slot`, asking for the one `make` describes if it is not the one held or on its way. */
	read(slot, op, make) {
		if (this.#destroyed) return {
			value: null,
			fresh: false
		};
		let held = this.#slots.get(slot);
		if (!held) this.#slots.set(slot, held = {
			key: null,
			value: null,
			inflight: null
		});
		const state = held;
		const args = make(this.#blob);
		const key = `${op}:${JSON.stringify(args)}`;
		if (state.key !== key && state.inflight !== key) {
			state.inflight = key;
			let sync = true;
			this.#send(op, args, (answer) => {
				if (state.inflight !== key) return;
				state.key = key;
				state.value = answer;
				state.inflight = null;
				if (!sync) this.#onChange();
			});
			sync = false;
		}
		return {
			value: state.value,
			fresh: state.key === key
		};
	}
	/** The screen is going away: nothing more is asked or delivered. */
	destroy() {
		this.#destroyed = true;
	}
};
var RANKINGS = /* @__PURE__ */ new WeakMap();
/** A search ranking as the blob the worker keeps: the same array for the same map, so it is sent once. */
function rankingBlob(ranking) {
	if (!ranking) return null;
	let entries = RANKINGS.get(ranking);
	if (!entries) RANKINGS.set(ranking, entries = [...ranking]);
	return entries;
}
export { poolSpecOf as i, rankingBlob as n, poolSourceOf as r, PoolClient as t };
