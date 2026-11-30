import { p as AOA_PROTECT_THE_PROFESSOR, u as AOA_MISSIONS } from "./src-DScCXzM6.js";
import { d as createCampaignLog } from "./src-Bd5ah3Vu.js";
import { Na as NO_STATUSES } from "./setup-DwgtlrGq.js";
import { Lc as campaignId, Rc as cardId, Tn as AOS_BOARD_MEMBER_LOG, Uc as scenarioId } from "./src-CjKF1qqL.js";
import { l as POOL_VERSION, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { t as MemoryGameStorage } from "./game-storage-DtGzLCd2.js";
import { t as EngineSessionCore } from "./session-core-nZsStAzY.js";
import { u as preconDecks } from "./deck-list-model-JTT_Ej7y.js";
// src/campaign/dev-fixtures.ts
/** MC10's TECH (p. 5) and "Basic" Condition (p. 7) upgrades, by what the design's heroes took. */
var DESIGN_PICKS = {
	tech: {
		1: ["04157"],
		2: ["04156"]
	},
	basic: {
		1: ["04160a"],
		2: ["04159a"]
	}
};
/** The design's pick where it has one; otherwise decline anything optional and take the first option. */
function autoAnswer(choice) {
	const scripted = DESIGN_PICKS[choice.slot]?.[choice.seatNumber ?? 0];
	const picked = scripted?.every((id) => choice.options.includes(id)) ? scripted : choice.optional ? [] : choice.options.slice(0, choice.count);
	return {
		instructionId: choice.instructionId,
		slot: choice.slot,
		seatNumber: choice.seatNumber,
		picked
	};
}
async function settleWith(step, answerFor) {
	const answers = [];
	for (let guard = 0; guard < 48; guard++) {
		const result = await step(answers);
		if (result.kind === "done") return result.record;
		answers.push(answerFor(result.choice));
	}
	throw new Error("the campaign asked more than 48 questions in one step");
}
var settle = (step) => settleWith(step, autoAnswer);
async function playIssueWith(service, record, outcome, answerFor, transformWon = (state) => state, eventsFor = () => []) {
	const composed = await settleWith((answers) => service.compose(record, answers), answerFor);
	const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
	const started = await core.start(service.launchConfig(composed));
	if (outcome === "loss") {
		const conceded = core.dispatch({
			type: "concede",
			playerId: started.snapshot.state.firstPlayerId
		});
		if (!conceded.ok) throw new Error(conceded.error.message);
		const saved = core.save();
		return settleWith((answers) => service.fold(composed, saved, answers), answerFor);
	}
	const preWin = {
		...started.snapshot.state,
		cardPool: started.cardPool
	};
	const won = transformWon({
		...preWin,
		outcome: {
			result: "win",
			reason: "villainDefeated"
		}
	});
	return settleWith((answers) => service.foldState(composed, won, eventsFor(preWin), answers), answerFor);
}
var playIssue = (service, record, outcome) => playIssueWith(service, record, outcome, autoAnswer);
/**
* The Market's own choices default to "decline" under `autoAnswer` (every `choose` slot in
* `marketShoppingSetup`, `packages/cards/src/campaigns/gmw.ts`, is optional). For a fixture that should show real
* purchases in the Dossier/Deck edit screens, this instead takes the *first* offered card at every affordable
* tier — never a named card (the shape of `THE_MARKET`'s pool is data this file has no business hard-coding).
*/
function gmwAutoAnswer(choice) {
	if (choice.slot.startsWith("market-") && choice.optional && choice.options.length > 0) return {
		instructionId: choice.instructionId,
		slot: choice.slot,
		seatNumber: choice.seatNumber,
		picked: choice.options.slice(0, 1)
	};
	return autoAnswer(choice);
}
/** MC16 p. 8's minion: `headhunterLadder`'s own setup only ever shuffles it into the *encounter deck*, so by the
* time a scenario's fake "win" substitutes a state (before the card is ever drawn, let alone defeated), no real
* instance of it exists to move into the victory display. */
var BADOON_HEADHUNTER_ID = cardId("16183");
/**
* Fabricates a won state where the Badoon Headhunter minion (16183) is in the victory display —
* `headhunterRecordVictory`'s own condition (MC16 p. 8/p. 10/p. 12/p. 14: "If Badoon Headhunter is in the victory
* display, mark the box…") — the same "hand the runner a real `GameState`" substitution `playIssueWith`'s win
* branch already uses for the villain-defeated outcome itself, not a write to `CampaignLog.shared` directly. The
* instance itself is fabricated (a fresh id, no home in the real setup this state never played out) because there
* is no way to *actually* defeat a minion inside a substituted win — `campaignResultOf`'s query only reads the
* card's id and its presence in `state.victoryDisplay`, so a minimal, correctly-shaped instance answers it exactly
* as a real one would.
*/
function withHeadhunterDefeated(state) {
	const instance = {
		instanceId: "fixture-headhunter-defeated",
		cardId: BADOON_HEADHUNTER_ID,
		ownerId: null,
		controllerId: null,
		home: { kind: "activeEncounterDeck" },
		faceup: true,
		exhausted: false,
		damage: 0,
		threat: 0,
		statuses: NO_STATUSES,
		counters: {},
		attachedTo: null,
		attachments: [],
		boostCards: [],
		tucked: [],
		facedownAs: null,
		engagedWith: null,
		flipped: false
	};
	return {
		...state,
		instances: {
			...state.instances,
			[instance.instanceId]: instance
		},
		victoryDisplay: [...state.victoryDisplay, instance.instanceId]
	};
}
/**
* The Galaxy's Most Wanted (MC16), Groot and Rocket Raccoon: `"afterIssue1"` reaches the Market with units unspent
* (issue 1's own victory grants units but nothing has been composed against issue 2 yet — the Market's own
* `choose`/`spend`/`grantCard` loop is issue 2's *setup*, run the next time this record is composed). `"afterIssue2"`
* plays through to issue 2 as well, taking the cheapest affordable Market card each visit
* (`gmwAutoAnswer`), so the Dossier and Deck edit screens have real purchases and campaign cards to show.
* `"afterIssue2HeadhuntersDown"` plays the same two issues but with `withHeadhunterDefeated` applied to both wins,
* so `headhunterDefeated` reaches 2 and the Dossier's Bounty Ladder panel has real ACTIVE/NOT YET rungs to show
* (`"afterIssue2"` alone always shows 0 marks — a substituted win never puts anything in a real victory display).
* `"expertAfterIssue1"` starts the run in expert mode: `packages/client/src/view/campaign-deck-edit-model.ts`'s
* `frozenNonCampaignCardsOf` needs a history entry for scenario 1, which only exists once it has been played.
* `"lostIssue3"` plays issues 1–2 to a win, then loses issue 3 ("escape-the-museum") once — a real, foldable loss
* for Rewind (C09) to read, on an issue whose `comicBeats` point at a real page (`02-museum`) so the screen's
* torn-panel art has something to crop.
* `"afterIssue3"` plays through issue 3 as well, so the next issue composed against this record is #4
* ("nebula") — `seedGmwWonGame`'s own default stop, so its own Aftermath page (`04-knowhere`) is reachable.
* `"finished"` plays through all five issues to a win, the way `seedDesignRun`'s own `"finished"` stop does, so the
* GMW Finale (reached only from a `status: "won"` run) has something to open.
*/
async function seedGmwRun(service, stop = "afterIssue1", options = {}) {
	const decks = preconDecks(POOL_VERSION);
	const deck = (hero) => {
		const found = decks.find((candidate) => candidate.id.includes(hero));
		if (!found) throw new Error(`no precon for ${hero}`);
		return {
			identityCardId: found.identityCardId,
			deck: found
		};
	};
	let record = await service.start({
		campaignId: "gmw",
		seats: [deck("groot"), deck("rocket-raccoon")],
		expertCampaign: options.expertCampaign ?? stop === "expertAfterIssue1",
		...options.balanced ? { balanced: { toggles: [] } } : {},
		poolVersion: POOL_VERSION,
		seed: 1616
	});
	if (stop === "fresh") return record;
	const headhuntersDown = stop === "afterIssue2HeadhuntersDown";
	record = await playIssueWith(service, record, "win", gmwAutoAnswer, headhuntersDown ? withHeadhunterDefeated : void 0);
	if (stop === "afterIssue1" || stop === "expertAfterIssue1") return record;
	record = await playIssueWith(service, record, "win", gmwAutoAnswer, headhuntersDown ? withHeadhunterDefeated : void 0);
	if (stop === "afterIssue2" || stop === "afterIssue2HeadhuntersDown") return record;
	if (stop === "lostIssue3") return playIssueWith(service, record, "loss", gmwAutoAnswer);
	record = await playIssueWith(service, record, "win", gmwAutoAnswer);
	if (stop === "afterIssue3") return record;
	record = await playIssueWith(service, record, "win", gmwAutoAnswer);
	if (stop === "afterIssue4") return record;
	while (record.status === "active") record = await playIssueWith(service, record, "win", gmwAutoAnswer);
	return record;
}
/** Stores a run at `stop` and returns it. Each call makes a new run. */
/** A fresh run of any campaign, signed with two precons, for its first Briefing. */
async function seedFreshRun(service, campaignId) {
	const decks = preconDecks(POOL_VERSION);
	const seats = [decks[0], decks[1]].map((deck) => ({
		identityCardId: deck.identityCardId,
		deck
	}));
	return service.start({
		campaignId,
		seats,
		poolVersion: POOL_VERSION,
		seed: 1616
	});
}
async function seedDesignRun(service, stop = "afterIssue2", options = {}) {
	const decks = preconDecks(POOL_VERSION);
	const deck = (hero) => {
		const found = decks.find((candidate) => candidate.id.includes(hero));
		if (!found) throw new Error(`no precon for ${hero}`);
		return {
			identityCardId: found.identityCardId,
			deck: found
		};
	};
	let record = await service.start({
		campaignId: "trors",
		seats: [deck("hawkeye"), deck("spider-woman")],
		expertCampaign: options.expertCampaign ?? false,
		poolVersion: POOL_VERSION,
		seed: 2026
	});
	if (stop === "fresh") return record;
	if (stop === "issue1Composed") return settle((answers) => service.compose(record, answers));
	record = await playIssue(service, record, "win");
	if (stop === "afterIssue1") return record;
	record = await playIssue(service, record, "loss");
	record = await playIssue(service, record, "win");
	if (stop === "afterIssue2") return record;
	if (stop === "lostIssue3") return playIssue(service, record, "loss");
	record = await playIssue(service, record, "win");
	if (stop === "afterIssue3") return record;
	while (record.status === "active") record = await playIssue(service, record, "win");
	return record;
}
/** Composes `record`'s own next issue for real, then fabricates its win the same way `playIssueWith` does. */
async function composeAndFabricateWin(service, record, answerFor, win = {}) {
	const composed = await settleWith((answers) => service.compose(record, answers), answerFor);
	const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(service.launchConfig(composed));
	const state = started.snapshot.state;
	return {
		record: composed,
		won: {
			...state,
			players: win.heroForm ? state.players.map((player) => ({
				...player,
				identity: {
					...player.identity,
					form: "hero",
					heroFormIndex: 0
				}
			})) : state.players,
			villainArea: win.clearSideSchemes ? state.villainArea.filter((id) => {
				const cardId = state.instances[id]?.cardId;
				return CARDS_BY_ID.get(cardId ?? "")?.type !== "side_scheme";
			}) : state.villainArea,
			cardPool: started.cardPool,
			outcome: {
				result: "win",
				reason: "villainDefeated"
			}
		}
	};
}
/**
* `record`'s own next issue, composed for real (Market/heal offers declined-or-cheapest via `gmwAutoAnswer`, the
* same policy `seedGmwRun`'s own issue-to-issue transitions use) but neither started nor won — the composed record
* alone, for a caller that wants to run `service.launchConfig(composed)` through a real `EngineSessionCore` itself
* (the client-layer `start.encounterSets` regression coverage below needs the actual launched `GameState`, not a
* substituted win).
*/
async function seedGmwComposed(service, record) {
	return settleWith((answers) => service.compose(record, answers), gmwAutoAnswer);
}
/**
* `stop`'s own next issue, composed and won for real but not folded — defaults to `"afterIssue3"`, so the game
* this returns is issue #4 ("nebula"), the Aftermath page (`04-knowhere`) this box's own comic pass added.
*/
async function seedGmwWonGame(service, stop = "afterIssue3", options = {}) {
	return composeAndFabricateWin(service, await seedGmwRun(service, stop, options), gmwAutoAnswer);
}
/** MC10's own equivalent, for proving its plain Aftermath is unchanged through the same live-store path. */
async function seedDesignWonGame(service, stop = "afterIssue2", options = {}) {
	return composeAndFabricateWin(service, await seedDesignRun(service, stop, options), autoAnswer, options);
}
var cardOf = (id) => CARDS_BY_ID.get(id);
/** The first real instance whose card is named `name` — `campaign-pool-model.ts`'s own "a pool field names a card,
* never an id" applies here too: the printed instructions this fixture is standing in for name a card by name. */
function instanceNamed(state, name) {
	for (const [instanceId, instance] of Object.entries(state.instances)) if (cardOf(instance.cardId)?.name === name) return instanceId;
	return null;
}
/**
* Stands in for "the players defeated `name`" (MC21 p. 7's Cosmo/p. 13's Shawarma/p. 21's Norn Stone conditions):
* removes the real side scheme instance this scenario's own setup put into play from `villainArea`, the one place
* `cardsInPlay` (`packages/engine/src/select.ts`) reads a side scheme from. A name this scenario's setup never
* actually put into play (a typo, or the wrong issue) leaves the state untouched rather than throwing — the pool
* field simply won't resolve true, which is the same outcome a real game that failed to defeat it would produce.
*
* Pair with `schemeDefeatedEventFor` (same `name`, called against the *pre-transform* state) — `notDefeated`
* (`@mc/cards`' `campaigns/mts.ts`) reads the defeat off the event log (`cardsDefeated`), not off `villainArea`,
* so removing the instance here is necessary for "not in play" but not sufficient on its own for the pool field.
*/
function withSideSchemeDefeated(state, name) {
	const id = instanceNamed(state, name);
	if (!id) return state;
	return {
		...state,
		villainArea: state.villainArea.filter((candidate) => candidate !== id)
	};
}
/**
* A synthetic `schemeDefeated` event for the real side scheme instance named `name` — the event `notDefeated`
* (`@mc/cards`' `campaigns/mts.ts`) actually reads, since a substituted win produces no defeat resolution of its
* own. Read against the *pre-transform* state (before `withSideSchemeDefeated`/`withSideSchemeFlippedAndDefeated`
* edits it), so the recorded `cardId` is the scheme's face at the moment of defeat — Find the Norn Stones' own id,
* never Retrieve Odin's Armor's, matching `cardsDefeated`'s own "the card it was at the moment of defeat".
*/
function schemeDefeatedEventFor(state, name) {
	const id = instanceNamed(state, name);
	if (!id) return [];
	return [{
		type: "schemeDefeated",
		instanceId: id,
		cardId: state.instances[id].cardId
	}];
}
/**
* Stands in for "the players defeated both sides of `name`, ending on its flip face, in the victory display"
* (MC21 p. 21's own Norn Stone *and* Odin conditions — Find the Norn Stones' own "When Defeated: flip this card
* over" turns it into Retrieve Odin's Armor, and only *that* side's own defeat sends it to the victory display;
* collapsed into one edit here since nothing else in this fixture needs the intermediate flipped-but-still-in-play
* moment). Flips the real instance to its printed other face and moves it from `villainArea` to `victoryDisplay`,
* the same two places `cardsInPlay`/`cardsInVictoryDisplay` read a side scheme from.
*/
function withSideSchemeFlippedAndDefeated(state, name) {
	const id = instanceNamed(state, name);
	if (!id) return state;
	const instance = state.instances[id];
	const otherFaceId = cardOf(instance.cardId)?.otherFaceId;
	if (!otherFaceId) return state;
	return {
		...state,
		instances: {
			...state.instances,
			[id]: {
				...instance,
				cardId: otherFaceId,
				flipped: true
			}
		},
		villainArea: state.villainArea.filter((candidate) => candidate !== id),
		victoryDisplay: [...state.victoryDisplay, id]
	};
}
/**
* Stands in for "Attack on Knowhere 1B was completed" (MC21 p. 7's own Security Breach condition, the one MC21
* pool condition that reads the *event log* — `cardsThatEnteredPlay` — rather than the final state): a synthetic
* `cardEntersPlay` trigger event for the real "The Power Stone" instance this scenario's own setup already set
* aside (the main scheme's own flip side), the same event kind `packages/engine/src/setup-steps.ts`'s own
* `announce` call raises for a card entering play for real. Empty when this scenario has no such instance (the
* wrong issue, or a name that changed) — `foldState` with no matching event is exactly what a game that never
* reached that main scheme stage would report.
*/
function enteredPlayEventsFor(state, name) {
	const id = instanceNamed(state, name);
	if (!id) return [];
	return [{
		type: "triggerEvent",
		phase: "resolved",
		event: {
			kind: "cardEntersPlay",
			instanceId: id,
			playerId: null
		}
	}];
}
var mtsDeck = (hero) => {
	const found = preconDecks(POOL_VERSION).find((candidate) => candidate.id.includes(hero));
	if (!found) throw new Error(`no precon for ${hero}`);
	return {
		identityCardId: found.identityCardId,
		deck: found
	};
};
/**
* Forces `fields` true directly on a *real, already-folded* record — the one remaining exception (narrowed to
* `securityBreachInPool` alone, see `seedMtsRun`'s own doc comment for why): a pool condition this fixture's own
* `transformWon` edits can't reach because the fact it needs only exists once the engine has actually resolved a
* main scheme's stage advance, which never happens in a game whose win is fabricated at the post-setup state.
*/
async function patchPoolFields(service, record, fields) {
	const patched = {
		...record,
		shared: {
			...record.shared,
			...Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, {
				kind: "flag",
				value
			}]))
		},
		updatedAt: Date.now()
	};
	await service.storage.put(patched);
	return await service.load(patched.id);
}
/**
* `"afterIssue2"`: issue #1 (Ebony Maw) and #2 (Tower Defense) played and folded for real, each with the one state
* edit its own victory bullet needs — Cosmo/Security Breach for #1, Shawarma for #2. Black Swan needs no edit at
* all: "If Black Swan is NOT in the victory display" (MC21 p. 13) is already true of any fresh, unplayed victory
* display. `"afterIssue3"` plays on through #3 (Thanos, no edit needed either — System Shock's own "Defensive
* Protocols is NOT in the victory display" is the same free condition Black Swan's was), so the next issue composed
* against this record is #4 ("hela"). `"beforeFinale"` plays #4 as well (Hela, Norn Stone/Odin's shared
* flip-and-defeat edit), so the next issue composed is the finale ("loki"). Almost every pool field these issues
* need is now a real fact off a real played-and-folded game: `campaignLaunchConfig` carries the composed encounter
* sets into the launch path, so each side scheme setup instruction (`putSideSchemeIntoPlay`) finds a real instance,
* and `schemeDefeatedEventFor` hands `foldState` the synthetic defeat event `notDefeated` reads. `patchPoolFields`
* (below) is kept, narrowed to `securityBreachInPool` alone: "Attack on Knowhere 1B was completed" reads a real
* main-scheme *stage advance* (`cardsThatEnteredPlay` for The Power Stone, its flip side), which a substituted win
* fabricated at the post-setup state — before any stage ever advances — cannot produce, encounter-sets fix or not.
*/
async function seedMtsRun(service, stop = "afterIssue2") {
	let record = await service.start({
		campaignId: "mts",
		seats: [mtsDeck("spectrum"), mtsDeck("adam-warlock")],
		poolVersion: POOL_VERSION,
		seed: 2121
	});
	if (stop === "fresh") return record;
	record = await playIssueWith(service, record, "win", autoAnswer, (state) => withSideSchemeDefeated(state, "Secure the Landing Pad"), (state) => [...enteredPlayEventsFor(state, "The Power Stone"), ...schemeDefeatedEventFor(state, "Secure the Landing Pad")]);
	if (!(record.shared.securityBreachInPool?.kind === "flag" && record.shared.securityBreachInPool.value)) record = await patchPoolFields(service, record, { securityBreachInPool: true });
	record = await playIssueWith(service, record, "win", autoAnswer, (state) => withSideSchemeDefeated(state, "Save the Shawarma Place"), (state) => schemeDefeatedEventFor(state, "Save the Shawarma Place"));
	if (stop === "afterIssue2") return record;
	record = await playIssueWith(service, record, "win", autoAnswer);
	if (stop === "afterIssue3") return record;
	record = await playIssueWith(service, record, "win", autoAnswer, (state) => withSideSchemeFlippedAndDefeated(state, "Find the Norn Stones"), (state) => schemeDefeatedEventFor(state, "Find the Norn Stones"));
	return record;
}
/**
* `stop`'s own next issue, composed and won but not folded — the MC21 counterpart of `seedGmwWonGame`, so the
* Aftermath runs a real `fold` against a live game. Defaults to `"fresh"`: the game this returns is issue #1
* ("ebony-maw"). A bare substituted win, so issue #1's own pool facts (Cosmo, Security Breach) stay unset.
*/
async function seedMtsWonGame(service, stop = "fresh") {
	return composeAndFabricateWin(service, await seedMtsRun(service, stop), autoAnswer);
}
/** `stop`'s own next issue, composed for real (`service.compose`). */
async function seedMtsComposed(service, stop = "afterIssue2") {
	const record = await seedMtsRun(service, stop);
	return settle((answers) => service.compose(record, answers));
}
var smDeck = (hero) => {
	const found = preconDecks(POOL_VERSION).find((candidate) => candidate.id.includes(hero));
	if (!found) throw new Error(`no precon for ${hero}`);
	return {
		identityCardId: found.identityCardId,
		deck: found
	};
};
/**
* MC27 p. 22's node 1 reward (`sm.reputation.mark`'s `shieldTech` slot): each seat is dealt 3 S.H.I.E.L.D. Tech
* cards at random and may keep 1, optional under plain `autoAnswer` (which declines every optional choice). This
* instead keeps the first dealt card, the same "never a named card, just the first offered" policy `gmwAutoAnswer`
* already uses for the Market — so a fixture that plays past node 1 has a real campaign card to show on the
* Dossier/Heroes tab, rather than 0 kept every time.
*/
function smAutoAnswer(choice) {
	if (choice.slot === "shieldTech" && choice.optional && choice.options.length > 0) return {
		instructionId: choice.instructionId,
		slot: choice.slot,
		seatNumber: choice.seatNumber,
		picked: choice.options.slice(0, 1)
	};
	return autoAnswer(choice);
}
/**
* `"fresh"`: a signed run, nothing composed. `"afterIssue1"` plays Sandman to a win for real — its own victory
* bullet's reputation "Conditions" (no side schemes/minions in play yet, no identity defeated, fewer than
* 1[per_hero] acceleration tokens in play) are already true of a fresh post-setup state, so reputation crosses
* node 1 on this win alone; `smAutoAnswer` keeps node 1's dealt S.H.I.E.L.D. Tech card rather than declining it.
* `"afterIssue2"`/`"afterIssue3"`/`"afterIssue4"` play on issue by issue, each win's own conditions crossing more
* of the track (node 5, then node 9, by issue #3 — "several reputation nodes marked", `docs/phase7-wave5.md` §2.3),
* so `"afterIssue3"`'s own Dossier/Briefing show real "Setup:" text in force from more than one crossed node.
* `"finished"` plays through all five issues to a win, the way every other box's `"finished"` stop does.
*/
async function seedSmRun(service, stop = "afterIssue2", options = {}) {
	let record = await service.start({
		campaignId: "sm",
		seats: [smDeck("ghost-spider"), smDeck("spider-man-morales")],
		expertCampaign: options.expertCampaign ?? false,
		poolVersion: POOL_VERSION,
		seed: 2727
	});
	if (stop === "fresh") return record;
	record = await playIssueWith(service, record, "win", smAutoAnswer);
	if (stop === "afterIssue1") return record;
	record = await playIssueWith(service, record, "win", smAutoAnswer);
	if (stop === "afterIssue2") return record;
	record = await playIssueWith(service, record, "win", smAutoAnswer);
	if (stop === "afterIssue3") return record;
	record = await playIssueWith(service, record, "win", smAutoAnswer);
	if (stop === "afterIssue4") return record;
	while (record.status === "active") record = await playIssueWith(service, record, "win", smAutoAnswer);
	return record;
}
/**
* `stop`'s own next issue, composed and won but not folded — the MC27 counterpart of `seedMtsWonGame`/
* `seedGmwWonGame`. Defaults to `"fresh"`: the game this returns is issue #1 ("sandman"), unfolded — the demo for
* "issue #1 won, reputation crossing node 1, the S.H.I.E.L.D. Tech choice pending" (`docs/phase7-wave5.md` §2.3):
* `service.fold`/`foldState` against this `won` state resolves `sm.reputation.conditions`/`sm.reputation.mark` for
* real and stops on node 1's own `shieldTech` choice, exactly as `CampaignAftermathScene` does for a live game.
*/
async function seedSmWonGame(service, stop = "fresh") {
	return composeAndFabricateWin(service, await seedSmRun(service, stop), autoAnswer);
}
/** `stop`'s own next issue, composed for real (`service.compose`). */
async function seedSmComposed(service, stop = "afterIssue2") {
	const record = await seedSmRun(service, stop);
	return settle((answers) => service.compose(record, answers));
}
var mojoDeck = (hero) => {
	const found = preconDecks(POOL_VERSION).find((candidate) => candidate.id.includes(hero));
	if (!found) throw new Error(`no precon for ${hero}`);
	return {
		identityCardId: found.identityCardId,
		deck: found
	};
};
/** MojoMania's Longshot ally (39071), the one the campaign carries between issues. */
var MOJO_LONGSHOT_ID = cardId("39071");
/**
* Stands in for "the players ended the game with a cheap support or upgrade in play" (insert pp. 9, 14: the card each
* player may record) and "Longshot in play": the real post-setup state with each player's first support or upgrade of
* printed cost 1-2 moved from hand or deck into their play area, and Longshot (when asked) put under the first
* player's control. Instances are real; only where they sit is edited, the way the MC21 fixtures above edit a real
* side scheme's place.
*/
function withMojoCardsInPlay(state, longshot) {
	const instances = { ...state.instances };
	const players = state.players.map((player) => {
		const pickId = [...player.hand, ...player.deck].find((id) => {
			const card = cardOf(instances[id].cardId);
			return card !== void 0 && (card.type === "support" || card.type === "upgrade") && !("specialCost" in card && card.specialCost !== void 0) && "cost" in card && typeof card.cost === "number" && card.cost >= 1 && card.cost <= 2;
		});
		if (!pickId) return player;
		return {
			...player,
			hand: player.hand.filter((id) => id !== pickId),
			deck: player.deck.filter((id) => id !== pickId),
			playArea: [...player.playArea, pickId]
		};
	});
	let result = {
		...state,
		players,
		instances
	};
	if (!longshot) return result;
	const longshotId = Object.values(instances).find((instance) => instance.cardId === MOJO_LONGSHOT_ID)?.instanceId;
	const first = result.players[0];
	if (!longshotId || !first) return result;
	instances[longshotId] = {
		...instances[longshotId],
		controllerId: first.playerId,
		ownerId: first.playerId
	};
	result = {
		...result,
		instances,
		players: result.players.map((player, index) => index === 0 ? {
			...player,
			playArea: [...player.playArea, longshotId]
		} : player)
	};
	return result;
}
/** The first recorded-card option, so a fixture that plays past a win has a card recorded for the next issue. */
function mojoAutoAnswer(choice) {
	if (choice.slot === "recordedCard" && choice.optional && choice.options.length > 0) return {
		instructionId: choice.instructionId,
		slot: choice.slot,
		seatNumber: choice.seatNumber,
		picked: choice.options.slice(0, 1)
	};
	return autoAnswer(choice);
}
/**
* `"fresh"`: a signed run, nothing composed. `"afterIssue1"`: MaGog won with each hero's first cheap support or upgrade
* in play and Longshot in play, so issue #2's setup has a card to take into play and Longshot to reveal (the first
* genre set of every pick, the first recorded card offered). `"afterIssue2"` plays Spiral the same way, and `"finished"` plays Mojo too, so the Finale has a won run to show.
*/
async function seedMojoRun(service, stop = "afterIssue1") {
	let record = await service.start({
		campaignId: "mojo",
		seats: [mojoDeck("gambit"), mojoDeck("rogue")],
		poolVersion: POOL_VERSION,
		seed: 3939
	});
	if (stop === "fresh") return record;
	const transform = (state) => withMojoCardsInPlay(state, true);
	record = await playIssueWith(service, record, "win", mojoAutoAnswer, transform);
	if (stop === "afterIssue1") return record;
	record = await playIssueWith(service, record, "win", mojoAutoAnswer, transform);
	if (stop === "afterIssue2") return record;
	return playIssueWith(service, record, "win", mojoAutoAnswer, transform);
}
/** `stop`'s own next issue, composed and won but not folded: the Aftermath's "record a card" choice for that issue. */
async function seedMojoWonGame(service, stop = "fresh") {
	const record = await seedMojoRun(service, stop);
	const composed = await settleWith((answers) => service.compose(record, answers), mojoAutoAnswer);
	const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(service.launchConfig(composed));
	return {
		record: composed,
		won: withMojoCardsInPlay({
			...started.snapshot.state,
			cardPool: started.cardPool,
			outcome: {
				result: "win",
				reason: "villainDefeated"
			}
		}, true)
	};
}
var nextEvolDeck = (hero) => {
	const found = preconDecks(POOL_VERSION).find((candidate) => candidate.id.includes(hero));
	if (!found) throw new Error(`no precon for ${hero}`);
	return {
		identityCardId: found.identityCardId,
		deck: found
	};
};
/**
* A signed run of NeXt Evolution: `autoAnswer` takes the first unstruck side scheme at every pick (the pick is a
* `choose` over the strike list), and a substituted win never defeats a scheme, so each win removes that issue's
* scheme from the campaign (the Dossier's struck row). `"lostIssue1"` concedes issue #1 once: the log is back at the
* issue's start, so composing it again repeats the scheme pick with no prompt (`repeatOnRetry`, the Briefing's
* "Same as last time"). `"finished"` plays all five issues to a win.
*/
async function seedNextEvolRun(service, stop = "afterIssue1") {
	let record = await service.start({
		campaignId: "next_evol",
		seats: [nextEvolDeck("cable"), nextEvolDeck("domino")],
		poolVersion: POOL_VERSION,
		seed: 4040
	});
	if (stop === "fresh") return record;
	if (stop === "lostIssue1") return playIssue(service, record, "loss");
	for (const name of [
		"afterIssue1",
		"afterIssue2",
		"afterIssue3",
		"afterIssue4"
	]) {
		record = await playIssue(service, record, "win");
		if (stop === name) return record;
	}
	while (record.status === "active") record = await playIssue(service, record, "win");
	return record;
}
/** `stop`'s own next issue, composed and won but not folded: the live Aftermath's fixture. "afterIssue4" is the last. */
async function seedNextEvolWonGame(service, stop = "afterIssue4") {
	return composeAndFabricateWin(service, await seedNextEvolRun(service, stop), autoAnswer);
}
/**
* The drawn mission as a defeat event: a substituted win defeats nothing on its own, and "was defeated" is read from
* the game's defeat events (`cardsDefeated`), so a fixture that wants the Defeated cells hands the runner one for the
* mission instance the real setup put into the mission area. No event for a scenario with no such card in play.
*/
function missionDefeatedEvents(state) {
	const names = /* @__PURE__ */ new Set([...AOA_MISSIONS.map((row) => row.cardId), AOA_PROTECT_THE_PROFESSOR.cardId]);
	const mission = Object.values(state.instances).find((instance) => names.has(instance.cardId));
	return mission ? [{
		type: "schemeDefeated",
		instanceId: mission.instanceId,
		cardId: mission.cardId
	}] : [];
}
/**
* A signed run of Age of Apocalypse (Bishop and Magik): each win is substituted (nothing here can play a scenario to a
* win) with the drawn mission handed over as defeated unless `missionsDefeated` is false, so the log shows the Defeated
* cells (a reward pick the runner asks for is declined by `autoAnswer`) or the Not Defeated ones. `"lostIssue1"`
* concedes issue #1 once: the log is back at the issue's start, and composing it again draws a new mission and Overseer.
*/
async function seedAoaRun(service, stop = "afterIssue1", options = {}) {
	let record = await service.start({
		campaignId: "aoa",
		seats: [nextEvolDeck("bishop"), nextEvolDeck("magik")],
		poolVersion: POOL_VERSION,
		seed: 4545,
		...options.expertCampaign ? { expertCampaign: true } : {}
	});
	if (stop === "fresh") return record;
	if (stop === "lostIssue1") return playIssue(service, record, "loss");
	const events = options.missionsDefeated === false ? () => [] : missionDefeatedEvents;
	const eliminate = options.defeatedSeat === void 0 ? void 0 : (state) => ({
		...state,
		players: state.players.map((player, seat) => seat === options.defeatedSeat ? {
			...player,
			eliminated: true
		} : player)
	});
	for (const name of [
		"afterIssue1",
		"afterIssue2",
		"afterIssue3",
		"afterIssue4"
	]) {
		record = await playIssueWith(service, record, "win", autoAnswer, eliminate, events);
		if (stop === name) return record;
	}
	return stop === "finished" ? playIssueWith(service, record, "win", autoAnswer, eliminate, events) : record;
}
/** `stop`'s own next issue, composed and won but not folded: the live Aftermath's fixture (`seedWon` in `main.ts`). */
async function seedAoaWonGame(service, stop = "fresh") {
	return composeAndFabricateWin(service, await seedAoaRun(service, stop), autoAnswer);
}
/** The secret counters each Board Member environment holds as scenarios 1 to 4 end (Medical, Surveillance, Tactical). */
var AOS_BOARD_SECRETS = [
	[
		0,
		3,
		2
	],
	[
		1,
		2,
		0
	],
	[
		0,
		2,
		3
	],
	[
		2,
		1,
		3
	]
];
/**
* A signed run of Agents of S.H.I.E.L.D.: each win is substituted, with the Board Member environments' secret counters
* set to `AOS_BOARD_SECRETS` (a real win would have played them there) so the Victory steps really record the board and
* gain evidence from the S.H.I.E.L.D. envelope when a member is clean. An expert campaign also puts 3 damage on the first
* seat's identity so the hit points recorded are not full. `flipped` marks the third member as an attachment in the
* recorded board of scenario 3 (a flip is not something a substituted win can play), to show the Briefing's attachment
* row. `"lostIssue5"` concedes the scenario 5 once.
*/
async function seedAosRun(service, stop = "afterIssue1", options = {}) {
	let record = await service.start({
		campaignId: "aos",
		seats: [nextEvolDeck("maria-hill"), nextEvolDeck("nick-fury")],
		poolVersion: POOL_VERSION,
		seed: 5050,
		...options.expertCampaign ? { expertCampaign: true } : {}
	});
	if (stop === "fresh") return record;
	const fronts = AOS_BOARD_MEMBER_LOG.boardMemberIds.map(String);
	const winWith = (index) => (state) => {
		const secrets = AOS_BOARD_SECRETS[index];
		let next = state;
		for (const id of state.villainArea) {
			const instance = state.instances[id];
			const slot = instance ? fronts.indexOf(instance.cardId) : -1;
			if (!instance || slot < 0 || !secrets) continue;
			next = {
				...next,
				instances: {
					...next.instances,
					[id]: {
						...instance,
						counters: {
							...instance.counters,
							secret: secrets[slot]
						}
					}
				}
			};
		}
		const identity = state.players[0]?.identity.instanceId;
		const hero = identity ? next.instances[identity] : void 0;
		if (options.expertCampaign && hero && identity) next = {
			...next,
			instances: {
				...next.instances,
				[identity]: {
					...hero,
					damage: 3
				}
			}
		};
		if (options.defeatedSeat !== void 0) next = {
			...next,
			players: next.players.map((player, seat) => seat === options.defeatedSeat ? {
				...player,
				eliminated: true
			} : player)
		};
		return next;
	};
	for (const [index, name] of [
		"afterIssue1",
		"afterIssue2",
		"afterIssue3",
		"afterIssue4"
	].entries()) {
		record = await playIssueWith(service, record, "win", autoAnswer, winWith(index));
		if (name === "afterIssue3" && options.flipped) {
			const recorded = record.shared.secrets3;
			if (recorded?.kind === "cardState") {
				const tactical = fronts[2];
				const flipped = {
					...record,
					shared: {
						...record.shared,
						secrets3: {
							...recorded,
							cards: {
								...recorded.cards,
								[tactical]: {
									counters: { secret: 4 },
									face: "50183b"
								}
							}
						}
					}
				};
				await service.storage.put(flipped);
				record = flipped;
			}
		}
		if (stop === name) return record;
	}
	if (stop === "lostIssue5") return playIssue(service, record, "loss");
	return playIssueWith(service, record, "win", autoAnswer);
}
/** `stop`'s own next issue, composed and won but not folded: the live Aftermath's fixture. */
async function seedAosWonGame(service, stop = "fresh") {
	return composeAndFabricateWin(service, await seedAosRun(service, stop), autoAnswer);
}
/**
* A one-node, no-content synthetic box: MC50 (the first real hidden-log box) isn't scripted yet
* (`view/campaign-hidden-evidence-model.ts`'s own doc comment). Exercises the generic contract — a `hidden`
* `cardList` field plus this build's own `<id>Revealed` reveal convention — against a real `CampaignRecord`, the
* way `view/campaign-hidden-evidence-model.test.ts` exercises it against a bare `CampaignLog` slice. Never in
* `@mc/content`'s `CAMPAIGN_RECORDS` or `@mc/cards`' shipped `campaignDefinitionOf`: `session.ts`'s
* `registerDevCampaignDefinition` is the only way `campaignService()` ever learns this id, and that registration is
* itself a no-op outside `__MC_TEST_HOOKS__`.
*/
var HIDDEN_EVIDENCE_FIXTURE_CAMPAIGN_ID = campaignId("dev-hidden-evidence");
var HIDDEN_EVIDENCE_FIELD = {
	id: "sealedEvidence",
	label: "A.I.M.",
	scope: "shared",
	type: { kind: "cardList" },
	hidden: true,
	citation: "dev fixture, not a printed box"
};
var HIDDEN_EVIDENCE_REVEALED_FIELD = {
	id: "sealedEvidenceRevealed",
	label: "A.I.M. unmasked",
	scope: "shared",
	type: { kind: "flag" },
	citation: "dev fixture, not a printed box"
};
/** Three real Core cards standing in for MC50's own "secret" cards — the point is the envelope, not their text. */
var HIDDEN_EVIDENCE_CARD_IDS = [
	cardId("01003"),
	cardId("01004"),
	cardId("01005")
];
var HIDDEN_EVIDENCE_DEFINITION = {
	campaignId: HIDDEN_EVIDENCE_FIXTURE_CAMPAIGN_ID,
	version: "dev-1",
	logFields: [HIDDEN_EVIDENCE_FIELD, HIDDEN_EVIDENCE_REVEALED_FIELD],
	graph: {
		kind: "linear",
		nodes: [{
			id: "dev-issue",
			label: "Dev Fixture Issue",
			scenario: {
				kind: "fixed",
				scenarioId: scenarioId("rhino")
			},
			setup: [],
			victory: []
		}]
	},
	loss: {
		retry: "free",
		retryBaseline: "nodeStart"
	}
};
/**
* A run of the synthetic box above, sealed or revealed (`view/campaign-hidden-evidence-model.ts`'s `<id>Revealed`
* convention) — Dossier's overview and Briefing's top bar both read it straight off `CampaignLog.hidden`/`shared`,
* so a single stored record demos both screens. `service` must already resolve
* `HIDDEN_EVIDENCE_FIXTURE_CAMPAIGN_ID` (`session.ts`'s `registerDevCampaignDefinition`, called once by whichever
* dev entry point seeds this); this function only builds and stores the record, the same `service.storage.create`
* every other seat write in this file already uses.
*/
async function seedHiddenEvidenceFixture(service, revealed) {
	const decks = preconDecks(POOL_VERSION);
	const seat = decks.find((deck) => deck.id.includes("spider-man")) ?? decks[0];
	const log = createCampaignLog(HIDDEN_EVIDENCE_DEFINITION, {
		id: `dev-hidden-evidence-${revealed ? "revealed" : "sealed"}`,
		seats: [{
			seatNumber: 1,
			identityCardId: seat.identityCardId,
			deck: {
				identityCardId: seat.identityCardId,
				aspects: seat.aspects,
				cards: seat.cards
			}
		}],
		modes: {},
		poolVersion: POOL_VERSION,
		seed: 1
	});
	const at = Date.now();
	const record = {
		...log,
		hidden: { sealedEvidence: {
			kind: "cardList",
			cardIds: HIDDEN_EVIDENCE_CARD_IDS
		} },
		...revealed ? { shared: { sealedEvidenceRevealed: {
			kind: "flag",
			value: true
		} } } : {},
		recordSchema: 1,
		name: "Dev Fixture: Hidden Evidence",
		box: "DEV",
		createdAt: at,
		updatedAt: at
	};
	await service.storage.create(record);
	return record;
}
/** Fear No Evil with Daredevil and Echo, nothing composed: the Briefing opens on the first-playthrough question. */
async function seedFneFresh(service) {
	return service.start({
		campaignId: "fne",
		seats: [smDeck("daredevil"), smDeck("echo")],
		expertCampaign: false,
		poolVersion: POOL_VERSION,
		seed: 2026
	});
}
/**
* Shadowland (MC65) with Daredevil and Echo, scenario 1 played to a win the way `seedMojoRun` plays an issue: the
* Briefing composes (the identities are recorded, Daredevil's namesake villain is checked off, a villain is drawn), the
* win is substituted with each seat controlling a support or upgrade of cost 1 or 2 from its own precon
* (`withMojoCardsInPlay`, no Longshot), and the Victory steps fold in: the used villain is checked off, OVERPOWERING and
* the recorded cards are written. `"fresh"` stops before anything is composed. The pack is gated, but a campaign start is
* plain data, so this needs no un-gating. Dev builds only (`?screen=shadowland-dossier`).
*/
async function seedShadowlandRun(service, stop = "afterIssue1", options = {}) {
	const record = await service.start({
		campaignId: "shadowland",
		seats: [smDeck("daredevil"), smDeck("echo")],
		expertCampaign: options.expertCampaign ?? false,
		poolVersion: POOL_VERSION,
		seed: 6565
	});
	if (stop === "fresh") return record;
	return playIssueWith(service, record, "win", mojoAutoAnswer, (state) => withMojoCardsInPlay(state, false));
}
export { HIDDEN_EVIDENCE_DEFINITION, HIDDEN_EVIDENCE_FIXTURE_CAMPAIGN_ID, seedAoaRun, seedAoaWonGame, seedAosRun, seedAosWonGame, seedDesignRun, seedDesignWonGame, seedFneFresh, seedFreshRun, seedGmwComposed, seedGmwRun, seedGmwWonGame, seedHiddenEvidenceFixture, seedMojoRun, seedMojoWonGame, seedMtsComposed, seedMtsRun, seedMtsWonGame, seedNextEvolRun, seedNextEvolWonGame, seedShadowlandRun, seedSmComposed, seedSmRun, seedSmWonGame };
