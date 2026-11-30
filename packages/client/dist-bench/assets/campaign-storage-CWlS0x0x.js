/** The token a stored row carries now (revision 0 and no id for a row stored before tokens existed, or no row). */
function tokenOf(row) {
	return {
		revision: row?.revision ?? 0,
		...row?.writeId !== void 0 ? { writeId: row.writeId } : {}
	};
}
/** Whether two tokens name the same write: the same revision AND the same id (both absent counts as the same). */
var sameToken = (a, b) => a.revision === b.revision && a.writeId === b.writeId;
/** A fresh write id, unique across devices. */
function newWriteId() {
	return globalThis.crypto.randomUUID();
}
/** `row` as sync and exports carry it: without this device's token. */
function withoutLocalToken(row) {
	const { revision: _revision, writeId: _writeId, ...rest } = row;
	return rest;
}
/**
* `row` stamped as a new write over `previous` (the row being replaced, or null): its own token, if any, is dropped, then the
* revision advances from `previous` and a fresh id is set. Used by every path that replaces a campaign row.
*/
function stampedWrite(row, previous) {
	return {
		...withoutLocalToken(row),
		revision: (previous?.revision ?? 0) + 1,
		writeId: newWriteId()
	};
}
/** Whether a store of a database is the campaign rows. */
var isCampaignRows = (database, store) => database === "mc-campaigns" && store === "campaigns";
// src/engine/campaign-storage.ts
/**
* Where a campaign is kept between visits.
*
* A **third IndexedDB database, `mc-campaigns`**, separate from `mc-saves` and `mc-decks` for the reason
* `deck-storage.ts` already documents: a campaign write must never be able to break a game resume, and the
* cheapest guarantee is never opening the same database (docs/campaign-mode-design.md §10.1).
*
* Unlike `mc-saves` (whose baseline is ~68 KB and split across three object stores so a listing read touches only
* the summary row), a `CampaignLog` is small — a handful of log fields and a short history, not a full replayable
* game log — so one object store holding the whole record is enough. `create`/`put` write it whole, in one atomic
* transaction: there is no append-log equivalent here, because `resolveBetweenGames`/`applyCampaignResult` already
* hand back a complete `CampaignLog` for every step (design §7.3).
*
* **`CampaignRecord`, not a bare `CampaignLog`.** The design's own sketch (§10.1) types `create`/`put`/`load` over
* `CampaignLog` alone, but the campaign browser needs a box's display name and code (design §10.2's
* `campaign-list-model.ts`: "box name") and `CampaignLog` never carries them — `@mc/engine` holds no box names,
* by the same discipline that keeps it from naming a card. `@mc/content`'s `Campaign` record has both
* (`Campaign.name`, `Campaign.boxCode`), so the caller folds them in once, at creation, alongside the two
* timestamps `SaveMeta` already carries for a game. That is the one place this module's shape differs from the
* design sketch; documented here and in docs/campaign-mode-design.md §10.1.
*
* Two implementations share one contract test, the same shape as `game-storage.test.ts` and
* `deck-storage.test.ts`: `MemoryCampaignStorage` here, for Vitest and the in-app default; `IdbCampaignStorage`
* for the browser.
*/
function packSummaryOf(pack, campaignId) {
	const nodes = pack.packs.flatMap((runtime) => runtime.campaigns ?? []).find((campaign) => campaign.id === campaignId)?.definition.graph.nodes ?? [];
	return {
		id: pack.id,
		version: pack.version,
		name: pack.name,
		nodeCount: nodes.length,
		nodeIds: nodes.map((node) => node.id)
	};
}
/** A custom hero's name from the packs the run carries (`heroPacks`, then the campaign's own), or undefined. */
function customIdentityNameOf(record, identityId) {
	if (!identityId.startsWith("x.")) return void 0;
	for (const pack of [...record.heroPacks ?? [], ...record.pack?.packs ?? []]) {
		const card = pack.cards.find((candidate) => candidate.id === identityId);
		if (card) return card.name;
	}
}
/** Shared so both storages project a `CampaignRecord` down to a `CampaignSummary` identically. */
function summaryOf(record) {
	return {
		id: record.id,
		campaignId: record.campaignId,
		recordSchema: record.recordSchema,
		schema: record.schema,
		definitionVersion: record.definitionVersion,
		name: record.name,
		box: record.box,
		status: record.status,
		modes: record.modes,
		position: record.position,
		seats: record.seats.map((seat) => {
			const name = customIdentityNameOf(record, seat.identityCardId);
			return {
				seatNumber: seat.seatNumber,
				identityCardId: seat.identityCardId,
				...name ? { identityName: name } : {}
			};
		}),
		createdAt: record.createdAt,
		updatedAt: record.updatedAt,
		...record.adjusted === true ? { adjusted: true } : {},
		...record.pack ? { pack: packSummaryOf(record.pack, record.campaignId) } : {}
	};
}
/**
* The in-memory storage. Values are copied in and out with `structuredClone`, exactly as IndexedDB copies them,
* so a test using this can't pass by accident on shared references the real storage would never have.
*/
var MemoryCampaignStorage = class {
	#campaigns = /* @__PURE__ */ new Map();
	async create(record) {
		if (this.#campaigns.has(record.id)) throw new Error(`campaign ${record.id} already exists`);
		const stored = stampedWrite(record, null);
		this.#campaigns.set(record.id, structuredClone(stored));
		return structuredClone(stored);
	}
	async put(record) {
		const stored = stampedWrite(record, this.#campaigns.get(record.id));
		this.#campaigns.set(record.id, structuredClone(stored));
		return structuredClone(stored);
	}
	async putIfRevision(record, expected) {
		const current = this.#campaigns.get(record.id);
		if (!current || !sameToken(tokenOf(current), expected)) return {
			status: "conflict",
			current: current ? structuredClone(current) : null
		};
		const stored = stampedWrite(record, current);
		this.#campaigns.set(record.id, structuredClone(stored));
		return {
			status: "ok",
			record: structuredClone(stored)
		};
	}
	async load(id) {
		const found = this.#campaigns.get(id);
		return found ? structuredClone(found) : null;
	}
	async list() {
		return [...this.#campaigns.values()].sort((a, b) => b.updatedAt - a.updatedAt).map((record) => structuredClone(summaryOf(record)));
	}
	async setStatus(id, status) {
		const record = this.#campaigns.get(id);
		if (record) this.#campaigns.set(id, stampedWrite({
			...record,
			status
		}, record));
	}
};
/** A run an adjusted game was folded into (`CampaignRecord.adjusted`): its completion counts for nothing. */
var isAdjustedCampaign = (run) => run.adjusted === true;
export { sameToken as a, withoutLocalToken as c, isCampaignRows as i, isAdjustedCampaign as n, stampedWrite as o, summaryOf as r, tokenOf as s, MemoryCampaignStorage as t };
