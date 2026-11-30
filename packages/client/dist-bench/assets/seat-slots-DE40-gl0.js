import { i as localHeroName, t as deckDisplayName } from "./deck-names-D_XtwO2N.js";
import { i as qualifiedHeroName } from "./hero-names-Ca-JpI-O.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
// src/view/seat-slots.ts
/** "Justice", or "Aggression + Justice" for a deck with more than one chosen aspect (`IdentityDeckbuilding.aspectCount`). */
function aspectLabelOf(aspects, lang = "en") {
	return aspects.map((aspect) => aspectName(aspect, lang)).join(" + ");
}
function identityStatsOf(deck, cardsById) {
	const identity = cardsById.get(deck.identityCardId);
	if (!identity || identity.type !== "hero_identity") return {
		identityName: identity?.name ?? null,
		hp: null,
		handSize: null,
		thw: null,
		atk: null,
		def: null
	};
	return {
		identityName: localHeroName(identity.id, qualifiedHeroName(identity)),
		hp: identity.hp,
		handSize: identity.hero.handSize,
		thw: identity.hero.thw,
		atk: identity.hero.atk,
		def: identity.hero.def
	};
}
/** Up to `maxSeats` slots: the draft's own seated decks first, then empty slots. `activeSeatIndex` is `SetupDraft.activeSeatIndex` (default 0), clamped into range so a stale index from a shrunk table never claims a slot that isn't drawn. */
function seatSlotsOf(seatedDeckIds, deckOptions, cardsById, maxSeats = 4, activeSeatIndex = 0) {
	const byId = new Map(deckOptions.map((option) => [option.deck.id, option]));
	const active = Math.max(0, Math.min(activeSeatIndex, maxSeats - 1));
	return Array.from({ length: maxSeats }, (_, index) => {
		const deckId = seatedDeckIds[index] ?? null;
		const option = deckId ? byId.get(deckId) : void 0;
		if (!deckId || !option) return {
			index,
			deckId: null,
			deckName: null,
			identityName: null,
			aspectLabel: null,
			hp: null,
			handSize: null,
			thw: null,
			atk: null,
			def: null,
			active: index === active
		};
		return {
			index,
			deckId,
			deckName: deckDisplayName(option.deck).split(" — ")[0],
			aspectLabel: aspectLabelOf(option.deck.aspects, artLanguageNow()),
			...identityStatsOf(option.deck, cardsById),
			active: index === active
		};
	});
}
/** The hero detail panel for one roster row (docs/phase4-screen-gaps.md §3 W2: "obligation and nemesis set"). */
function heroCandidateDetailOf(option, cardsById, encounterSets) {
	const stats = identityStatsOf(option.deck, cardsById);
	const identity = cardsById.get(option.deck.identityCardId);
	const obligation = identity?.type === "hero_identity" ? cardsById.get(identity.obligationCardId) : void 0;
	const nemesisSetId = identity?.type === "hero_identity" ? identity.nemesisEncounterSetId : void 0;
	const nemesisSet = nemesisSetId ? encounterSets.find((set) => set.id === nemesisSetId) : void 0;
	return {
		identityName: stats.identityName ?? option.identityName ?? t("seats.unknownIdentity"),
		aspectLabel: aspectLabelOf(option.deck.aspects, artLanguageNow()),
		hp: stats.hp,
		handSize: stats.handSize,
		thw: stats.thw,
		atk: stats.atk,
		def: stats.def,
		obligationName: obligation?.name ?? null,
		nemesisSetName: nemesisSet?.name ?? null
	};
}
/**
* The active-seat model's own view of the roster (docs/phase4-screen-gaps.md §3, "Reopened — W2b" — the owner's
* bug report that only seat 1 could ever be picked): `seatOptions` (`view/seats.ts`) answers "is this deck legal
* to seat *somewhere*", which is never blocked once a deck is seated *anywhere* — right for validating the table,
* wrong for a roster that means "pick this for the seat I just clicked". This reshapes that same verdict for the
* active seat specifically:
*  - seated at the active seat already → `isActiveSeat: true`, never blocked (clicking it again is the caller's
*    own no-op to decide, not this module's);
*  - seated at a *different* seat → blocked, named by that seat's own number, so the roster reads exactly like
*    D03/T-P02's own "ALREADY SEATED · SEAT 2" tag, regardless of what `seatOptions` itself would have said (a
*    deck already on the table is never "blocked" by `seatOptions`, since removing it must stay possible);
*  - not seated anywhere → `seatOptions`'s own verdict (illegal deck, or a duplicate identity already at another
*    seat), unchanged.
*/
function activeSeatRosterOf(options, seats, activeSeatIndex) {
	return options.map((option) => {
		const seatIndex = seats.indexOf(option.deckId);
		const isActiveSeat = seatIndex !== -1 && seatIndex === activeSeatIndex;
		if (seatIndex !== -1 && !isActiveSeat) return {
			deckId: option.deckId,
			seatIndex,
			isActiveSeat,
			blockedBy: t("seats.alreadySeated", { seat: seatIndex + 1 }),
			warning: option.warning
		};
		return {
			deckId: option.deckId,
			seatIndex: seatIndex === -1 ? null : seatIndex,
			isActiveSeat,
			blockedBy: isActiveSeat ? null : option.blockedBy,
			warning: option.warning
		};
	});
}
export { seatSlotsOf as i, aspectLabelOf as n, heroCandidateDetailOf as r, activeSeatRosterOf as t };
