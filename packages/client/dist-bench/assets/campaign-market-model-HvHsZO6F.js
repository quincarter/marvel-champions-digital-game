// src/view/campaign-market-model.ts
/**
* `unitCost` lives on `PlayerCardCommon` only — most of `AnyCard`'s union (every encounter card type) has no such
* field at all, so a plain `card.unitCost` does not typecheck across the union. This is the one safe read.
*/
var unitCostOf = (card) => card?.unitCost;
var numberField = (value) => value?.kind === "number" ? value.value : 0;
/**
* A spend/grant purchase over a currency field: every option this choice offers prices in `unitCost`. `random`
* (a yes/no draw, not a card pick), a `group`/`firstPlayer` chooser (a Market ask is always `eachSeat`), and an
* empty options list (nothing left to show) are never Market-shaped.
*/
function isMarketPendingChoice(pending, cardOf) {
	if (pending.random || pending.chooser !== "eachSeat" || pending.seatNumber === null) return false;
	if (pending.options.length === 0) return false;
	return pending.options.every((id) => unitCostOf(cardOf(id)) !== void 0);
}
/** Every pool card priced in the campaign's currency field, cheapest first (ties broken by id — print order). */
function marketCatalogOf(cards) {
	return cards.filter((card) => unitCostOf(card) !== void 0).slice().sort((a, b) => unitCostOf(a) - unitCostOf(b) || String(a.id).localeCompare(String(b.id)));
}
/** The active seat's cart, summed. */
function cartTotalOf(cart) {
	return cart.reduce((sum, item) => sum + item.price, 0);
}
/** How many of the cart's cards already sit at this price tier — the 4-per-tier cap this checks against. */
function cartTierCountOf(cart, price) {
	return cart.filter((item) => item.price === price).length;
}
/**
* Whether the active seat could add one more `price`-unit card to `cart` right now: the same running-balance
* arithmetic `marketShoppingSetup`'s own `fieldAtLeast` guard applies, plus the 4-per-tier cap no single `choose`
* slot can exceed.
*/
function canAddToCart(price, cart, remainingBalance) {
	return price <= remainingBalance - cartTotalOf(cart) && cartTierCountOf(cart, price) < 4;
}
/** `market-<tier>-<copy>` (`marketShoppingSetup`, `packages/cards/src/campaigns/gmw.ts`) → the tier, or `null`. */
function marketSlotTier(slot) {
	const match = /^market-(\d+)-\d+$/.exec(slot);
	return match ? Number(match[1]) : null;
}
/**
* Turns one of the runner's own tier-by-tier asks into an answer: a cart card of that exact price if the cart still
* holds one (removed from `remainingCart`), or a decline otherwise. This is the whole of checkout — see the file
* header's "The cart, and checkout" — and is deliberately the one function both the scene and this file's own tests
* drive the real runner with, so a test that exercises it is exercising exactly what the scene does.
*/
function answerMarketAsk(pending, cart) {
	const tier = marketSlotTier(pending.slot);
	const index = tier === null ? -1 : cart.findIndex((item) => item.price === tier);
	const picked = index >= 0 ? [cart[index].cardId] : [];
	const remainingCart = index >= 0 ? [...cart.slice(0, index), ...cart.slice(index + 1)] : cart;
	return {
		answer: {
			instructionId: pending.instructionId,
			slot: pending.slot,
			seatNumber: pending.seatNumber,
			picked
		},
		remainingCart
	};
}
/** This visit's own answers so far, decoded back into (seat, card, price) — the running math the log hasn't seen yet. */
function purchasesFromAnswers(answersThisVisit, cardOf) {
	const purchases = [];
	for (const answer of answersThisVisit) {
		if (!answer.slot.startsWith("market-") || answer.picked.length === 0 || answer.seatNumber === null) continue;
		const price = unitCostOf(cardOf(answer.picked[0]));
		if (price === void 0) continue;
		purchases.push({
			seatNumber: answer.seatNumber,
			cardId: answer.picked[0],
			price
		});
	}
	return purchases;
}
/**
* Builds the whole screen's data from the pending choice, the answers submitted so far this visit, and the active
* seat's own uncommitted cart — nothing here re-derives a legality check the engine already made for a *committed*
* purchase (`record.seats[].grants`, `answersThisVisit`); the cart's own affordability is this file's
* `canAddToCart`, applied identically here and by the scene before it ever lets a card be added.
*/
function marketViewOf(seats, pending, answersThisVisit, cart, catalog, cardOf, heroNameOf, pageSize = 5) {
	const activeSeatNumber = pending.seatNumber ?? seats[0]?.seatNumber ?? 1;
	const purchases = purchasesFromAnswers(answersThisVisit, cardOf);
	const cartInIds = new Set(cart.map((item) => item.cardId));
	const cartTotal = cartTotalOf(cart);
	const wallets = seats.map((seat) => {
		const before = numberField(seat.fields.units);
		const spent = purchases.filter((purchase) => purchase.seatNumber === seat.seatNumber).reduce((sum, purchase) => sum + purchase.price, 0);
		const cartSpend = seat.seatNumber === activeSeatNumber ? cartTotal : 0;
		return {
			seatNumber: seat.seatNumber,
			heroName: heroNameOf(seat.seatNumber),
			before,
			after: before - spent - cartSpend,
			active: seat.seatNumber === activeSeatNumber
		};
	});
	const activeSpent = purchases.filter((purchase) => purchase.seatNumber === activeSeatNumber).reduce((sum, purchase) => sum + purchase.price, 0);
	const activeBeforeCart = (wallets.find((wallet) => wallet.active)?.before ?? 0) - activeSpent;
	const ownedBy = /* @__PURE__ */ new Map();
	for (const seat of seats) for (const grant of seat.grants) ownedBy.set(grant.cardId, seat.seatNumber);
	for (const purchase of purchases) ownedBy.set(purchase.cardId, purchase.seatNumber);
	const ordered = catalog.map((card) => card.id);
	const pageIds = ordered.slice(0, pageSize);
	const overflowCount = Math.max(0, ordered.length - pageIds.length);
	return {
		activeSeatNumber,
		wallets,
		shelf: pageIds.map((id) => {
			const card = cardOf(id);
			const price = unitCostOf(card) ?? 0;
			const owner = ownedBy.get(id);
			const state = owner !== void 0 ? {
				kind: "taken",
				heroName: heroNameOf(owner)
			} : cartInIds.has(id) ? { kind: "inCart" } : canAddToCart(price, cart, activeBeforeCart) ? { kind: "live" } : cartTierCountOf(cart, price) >= 4 && price <= activeBeforeCart - cartTotal ? { kind: "capped" } : {
				kind: "unaffordable",
				need: Math.max(1, price - (activeBeforeCart - cartTotal))
			};
			return {
				cardId: id,
				name: card?.name ?? id,
				typeLabel: (card?.type ?? "card").toUpperCase(),
				kindLabel: kindLabelOf(card),
				price,
				detail: detailOf(card),
				state
			};
		}),
		overflowCount,
		receipt: [...purchases.map((purchase) => ({
			heroName: heroNameOf(purchase.seatNumber),
			cardName: cardOf(purchase.cardId)?.name ?? purchase.cardId,
			price: purchase.price,
			inCart: false
		})), ...cart.map((item) => ({
			heroName: heroNameOf(activeSeatNumber),
			cardName: cardOf(item.cardId)?.name ?? item.cardId,
			price: item.price,
			inCart: true
		}))],
		leftoverBySeat: wallets.map((wallet) => ({
			heroName: wallet.heroName,
			units: wallet.after
		})),
		citation: pending.citation,
		promptText: pending.text
	};
}
/** A card's one-line shelf blurb: the printed text, minus its own "Unit Cost N." sentence (that's the price tag). */
function detailOf(card) {
	if (!card || !("text" in card)) return "";
	return (card.text?.current ?? "").replace(/^unit cost \d+\.\s*/i, "").trim();
}
/** "EVENT · THWART": the card's type, plus the trait its first ability names in parentheses, when it names one. */
function kindLabelOf(card) {
	const type = (card?.type ?? "card").toUpperCase();
	const trait = /^Hero (?:Action|Interrupt|Response)\s*\(([a-z]+)\)/i.exec(detailOf(card))?.[1];
	return trait ? `${type} · ${trait.toUpperCase()}` : type;
}
/**
* The shelf grouped by price, cheapest first. With `onlyAffordable` it keeps only what the active seat can act on
* right now (a card it can add, or one already in its cart), and a tier left empty drops out.
*/
function marketTiersOf(shelf, onlyAffordable = false) {
	const byPrice = /* @__PURE__ */ new Map();
	for (const card of shelf) {
		if (onlyAffordable && card.state.kind !== "live" && card.state.kind !== "inCart") continue;
		const tier = byPrice.get(card.price) ?? [];
		tier.push(card);
		byPrice.set(card.price, tier);
	}
	return [...byPrice.entries()].sort(([a], [b]) => a - b).map(([price, cards]) => ({
		price,
		cards
	}));
}
export { marketCatalogOf as a, isMarketPendingChoice as i, canAddToCart as n, marketTiersOf as o, cartTotalOf as r, marketViewOf as s, answerMarketAsk as t };
