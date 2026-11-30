import { At as poolWithRunPacks, Ot as openRunPacksNow, kt as packsClashingWithRun } from "./session-DZB5jeGQ.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { f as currentCardsById, g as currentPool } from "./pool-H7vPnMc2.js";
// src/content/campaign-pool.ts
var view;
function campaignPoolView() {
	const base = currentPool();
	const run = openRunPacksNow();
	if (view && view.base === base && view.run === run) return view;
	const cards = poolWithRunPacks(base, run, packsClashingWithRun(loadedPacks(), run));
	view = {
		base,
		run,
		cards,
		cardsById: cards === base ? currentCardsById() : new Map(cards.map((card) => [card.id, card]))
	};
	return view;
}
/** Every card a campaign screen may name or offer. The same array until the loaded packs or the open run change. */
var campaignPool = () => campaignPoolView().cards;
/** `campaignPool()` by card id. */
var campaignCardsById = () => campaignPoolView().cardsById;
export { campaignPool as n, campaignCardsById as t };
