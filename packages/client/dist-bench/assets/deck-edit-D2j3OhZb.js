import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { Bc as deckId } from "./src-CjKF1qqL.js";
import { t as CAMPAIGNS } from "./src-DScCXzM6.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { f as campaignRecordOf } from "./pad-family-D_HkGtTP.js";
import { Bt as frozenNonCampaignCardsOf, jt as campaignDeckContextOf, n as campaignService, zt as deckFreezePolicyOf } from "./session-DZB5jeGQ.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as campaignPool } from "./campaign-pool-Ddw6KGNO.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as viewWithoutAttempt, t as frozenCardsOf } from "./read-only-record-D-68xbWp.js";
import { n as step, t as runTransaction } from "./transaction-_nlySm0b.js";
import { n as statusScreenOf, t as LOADING } from "./status-CRCWrZrg.js";
// src/scenes/campaign/deck-edit/transaction.ts
async function runDeckEditTransaction(plan) {
	const { service, scope, before } = plan;
	let current = before;
	const result = await runTransaction({
		steps: [step({
			name: "begin-deck-edit",
			apply: async () => {
				const begun = await service.beginDeckEdit(before);
				current = begun.record;
				return begun;
			},
			compensate: async (begun) => {
				if (!begun.wrote) return;
				if (!await service.restoreIfUnchanged(before, current)) throw new Error("the run was updated after the deck edit began, so it was not put back");
				service.restoreLegacyDeckFreezeOptIns(before, current);
			}
		})],
		proceed: async () => {
			const target = plan.targetOf(current);
			if (!target) return false;
			return scope.navigate(() => plan.open(target));
		},
		visit: () => !scope.signal.aborted,
		whenLeft: "compensate"
	});
	if (result.status === "committed" || result.status === "cancelled" && !result.compensated) service.clearMigratedLegacyDeckFreezeOptIns(current);
	return {
		result,
		current
	};
}
// src/scenes/campaign/deck-edit/write-gate.ts
/**
* Whether Deck edit is writing the run, as one gate per scene that belongs to a visit: Back and Try again do nothing while it is held. A
* scene object is reused across visits, so the gate is reset when a visit opens (`reset`), and every hold has its own token: a write that
* outlives its visit (a committed hand-over aborts the visit, so its `finally` never ran for the reopened screen) cannot release a hold that
* belongs to a newer visit.
*/
var WriteGate = class {
	#holder = null;
	get busy() {
		return this.#holder !== null;
	}
	/** Holds the gate; the returned token is the only thing that can release this hold. */
	hold() {
		const token = Symbol("deck-edit-write");
		this.#holder = token;
		return token;
	}
	/** Releases the hold `token` made, if it is still the current one. */
	release(token) {
		if (this.#holder === token) this.#holder = null;
	}
	/** A new visit starts with nothing held, whatever an older visit's pending write does later. */
	reset() {
		this.#holder = null;
	}
};
// src/scenes/campaign/deck-edit.ts
/**
* Between-issue deck editing (MC10 p. 3; docs/campaign-mode-design.md §8): a seat's identity is locked for the
* whole campaign, but the player may change aspects and the rest of the deck's contents. There is no dedicated
* design tile for this step — it reuses the in-app deck builder (`../deck-builder.ts`) rather than a second card
* grid, filter rail and pool list, handing it a campaign mode via `DeckBuilderCampaignData`.
*
* This scene's own job is thin, on purpose: load the run, discard a composed-but-unplayed attempt (a deck can't
* change under a composed issue — the Briefing recomposes on return), assemble the `CampaignDeckContext`
* (`campaignDeckContextOf`) and a starting `Deck` from the seat's stored `DeckContents`, then hand off to
* `SCENES.deckBuilder`. It never judges the deck itself — `campaignDeckEditModel`/`validateDeck`, read inside the
* builder, own every verdict.
*
* What it shows while it works is the campaign status page (`status/status.ts`): a wait, or an error with Back (and Try again when
* a storage or engine failure could pass), so it never sticks on a blank screen.
*
* **Once the deck is frozen (MC16 p. 5), this hands off to `SCENES.campaignFrozenDeck` instead** — a read-only
* summary (design tile 20) in place of the builder. The branch reads `frozenNonCampaignCardsOf`'s own result, not
* `current.campaignId`: any future box whose `DECK_FREEZE_POLICY` marks it `"mandatory"` gets this same swap for
* free, the way `isMarketPendingChoice` (`campaign-market-model.ts`) detects its own screen by shape.
*/
var CampaignDeckEditScene = class extends __webpack_exports__default.Scene {
	#data = null;
	/** The run is being written: Back, Try again and the pad take no input until it settles (a write must not race a hand-over). */
	#writing = new WriteGate();
	#screen = statusScreenOf(this, {
		title: () => t("deckEdit.title"),
		back: () => this.#goBack(),
		retry: () => this.#retry()
	});
	constructor() {
		super(SCENES.campaignDeckEdit);
	}
	create(data) {
		this.#data = data;
		this.#writing.reset();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#screen.open();
		this.#screen.show(LOADING);
		fadeScreenIn(this);
		this.#load(data);
	}
	#goBack() {
		const data = this.#data;
		if (!data || this.#writing.busy) return;
		this.#screen.host.navigate(() => requestScreenAsync(this, data.returnTo.key, data.returnTo.data));
	}
	#retry() {
		if (!this.#data || this.#writing.busy) return;
		this.#screen.show(LOADING);
		this.#load(this.#data);
	}
	#fail(message, retry = false) {
		this.#screen.show({
			kind: "error",
			message,
			retry
		});
	}
	async #load(data) {
		const scope = this.#screen.host.scope();
		const outcome = await scope.load("deck-edit", () => this.#decide(data));
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return this.#fail(t("deckEdit.failed"), true);
		const decision = outcome.value;
		if (decision.kind === "failure") return this.#fail(decision.message);
		if (decision.kind === "frozen") return this.#handOver(scope, SCENES.campaignFrozenDeck, {
			runId: data.runId,
			seatNumber: data.seatNumber,
			returnTo: data.returnTo,
			title: decision.title
		});
		return this.#edit(data, decision.record, scope);
	}
	/** Hands over to `key` through the host; a refused or failed hand-over shows an error with Try again, never a stuck Loading. */
	async #handOver(scope, key, data) {
		if (!await scope.navigate(() => requestScreenAsync(this, key, data)) && !scope.signal.aborted) this.#fail(t("deckEdit.failed"), true);
	}
	/**
	* Read-only: which way this goes. A frozen deck, a missing seat and a Back out of here leave the record, its composed attempt and its RNG
	* exactly as they were (`shared/read-only-record.ts`).
	*/
	async #decide(data) {
		const service = campaignService();
		const record = await service.load(data.runId);
		if (!record) return {
			kind: "failure",
			message: t("deckEdit.notFound")
		};
		const view = viewWithoutAttempt(record);
		const seat = view.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
		if (!seat) return {
			kind: "failure",
			message: t("deckEdit.noSeat", { number: data.seatNumber })
		};
		if (!campaignRecordOf(view.campaignId, view)) return {
			kind: "failure",
			message: t("deckEdit.noContent", { box: view.campaignId })
		};
		if (frozenCardsOf(service, view, data.seatNumber)) return {
			kind: "frozen",
			title: identityNameOf(seat.identityCardId)
		};
		return {
			kind: "edit",
			record
		};
	}
	/**
	* The editing path, as one transaction (`deck-edit/transaction.ts`): the discard and the legacy opt-in migration in one write, compensated
	* if the hand-over is refused or the visit ended. The scene takes no input while the write is pending, and reports a compensation that
	* failed as its own error.
	*/
	async #edit(data, before, scope) {
		const hold = this.#writing.hold();
		try {
			const { result } = await runDeckEditTransaction({
				service: campaignService(),
				scope,
				before,
				targetOf: (current) => this.#builderTarget(data, current),
				open: (target) => requestScreenAsync(this, SCENES.deckBuilder, target)
			});
			if (result.status === "committed" || result.status === "cancelled" || scope.signal.aborted) return;
			const lost = result.status !== "skipped" && result.compensationErrors.length > 0;
			this.#writing.release(hold);
			this.#fail(lost ? t("deckEdit.rollbackFailed") : t("deckEdit.failed"), true);
		} finally {
			this.#writing.release(hold);
		}
	}
	/** What the deck builder is opened with, from the record as edited, or null when the seat or the box cannot be read. */
	#builderTarget(data, current) {
		const service = campaignService();
		const seat = current.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
		const content = campaignRecordOf(current.campaignId, current);
		if (!seat || !content) return null;
		const definition = CAMPAIGNS[current.campaignId];
		const policy = deckFreezePolicyOf(current.campaignId);
		const optedIn = policy === "optional" && service.isDeckFreezeOptedIn(current, data.seatNumber);
		const optionalFreezeEligible = policy === "optional" && !optedIn && definition ? frozenNonCampaignCardsOf(definition, current, data.seatNumber, true) !== null : false;
		const identityName = identityNameOf(seat.identityCardId);
		return {
			deck: {
				id: deckId(`campaign-${current.id}-seat-${data.seatNumber}`),
				name: `${current.name} — ${identityName}`,
				identityCardId: seat.deck.identityCardId,
				aspects: seat.deck.aspects,
				cards: seat.deck.cards,
				poolVersion: current.poolVersion,
				source: {
					kind: "userBuilt",
					createdAt: new Date(current.createdAt).toISOString()
				},
				updatedAt: new Date(current.updatedAt).toISOString()
			},
			campaign: {
				runId: data.runId,
				seatNumber: data.seatNumber,
				returnTo: data.returnTo,
				context: campaignDeckContextOf(content, current, data.seatNumber, {}),
				title: t("deckEdit.seatTitle", {
					name: current.name,
					number: data.seatNumber,
					hero: identityName
				}),
				grants: seat.grants,
				...optionalFreezeEligible ? { optionalFreeze: { eligible: true } } : {}
			}
		};
	}
};
var identityNameOf = (identityCardId) => {
	const identity = campaignPool().find((card) => card.id === identityCardId);
	return identity ? cardDisplayName(identity) : identityCardId;
};
export { CampaignDeckEditScene };
