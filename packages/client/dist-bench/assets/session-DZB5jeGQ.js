const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js"])))=>i.map(i=>d[i]);
import { F as campaignDepsWithPacks, P as withRequiredPacks, T as POOL_CARDS, Y as setCustomContentPrefs, c as POOL_STARTER_DECKS, j as packsUsedBySeats, l as POOL_VERSION, q as CUSTOM_PLACEMENT_VALUES, s as POOL_SCENARIOS } from "./pool-H7vPnMc2.js";
import { c as mojoModularSetPicks, n as campaignDefinitionOf, w as isNotReadyCard } from "./src-DScCXzM6.js";
import { Bc as deckId, ct as SHADOWLAND_SCENARIOS, t as CAMPAIGNS } from "./src-CjKF1qqL.js";
import { _ as campaignResultOf, c as applyCampaignResult, d as createCampaignLog, g as startGameFromLog, h as setCampaignGrantLeftOut, p as resolveBetweenGames, u as campaignModularSetIds } from "./src-Bd5ah3Vu.js";
import { a as sameToken, o as stampedWrite, r as summaryOf, s as tokenOf, t as MemoryCampaignStorage } from "./campaign-storage-CWlS0x0x.js";
import { Ai as cardOfferedToDeck, Bs as withRemovedCardsOutOfDecks, Ci as CHOOSABLE_ASPECTS, Fi as validateDeck, Ni as requiredIdentitySet, Oi as aspectOutsideDeck, Rs as removedCardIdsOf, _a as uniqueLabel, aa as includedGrantsOf, ci as applyCommands, fc as difficultyOf, ia as grantDeckSizesOf, mc as matchesModes, tr as cardsInPlay } from "./setup-DwgtlrGq.js";
import { t as deckFromStarterDeck } from "./decks-BO4Ly5jq.js";
import { _ as packIdOfCardCode } from "./packs-Cx7JSjdH.js";
import { _ as packRefOf, b as rememberRunPack, d as campaignOfPackRecord, g as packCampaignEntryOf, h as loadedPackCampaignDefinition, m as embeddedDefinitionOf, t as PAD_FAMILY_SETTING_VALUES } from "./pad-family-D_HkGtTP.js";
import { H as GMW_BALANCED_TOGGLES, q as gmwBalancedHiddenFields } from "./campaign-BkCTHFs4.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { d as offersEasierStart } from "./setup-DBR9_Mxt.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { n as gameDeps } from "./game-deps-B_0NJ16s.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { D as perPlayerCostOf, T as engineWorkerName, _ as BalancedArtGate, r as emptyLog, w as currentPlayPlatform, y as bringInCardText } from "./log-lines-BpMwm75_.js";
import { _ as setArtLanguage, b as setShownBalancedScans, j as isCardLanguage, s as artLanguageNow, x as setShownHouseRules } from "./art-source-BkYxbMUr.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { r as withLoadedPacks } from "./game-packs-BubFS9oL.js";
import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
import { n as SetupError } from "./session-core-nZsStAzY.js";
import { t as SessionStore } from "./session-store-Br3D6ePJ.js";
import { A as UNDO_PAST_TURN_VALUES, B as cleanOnlineName, C as FRAME_RATE_VALUES, D as RENDER_SCALE_VALUES, E as PLAY_AREA_ORDER_VALUES, G as renderScaleFactorOf, H as defaultSettings, K as resolutionPixelsOf, M as VILLAIN_BEAT_SPEED_VALUES, O as SCHEME_FAN_BACKGROUND_VALUES, R as clampGlyphSize, S as FLIP_ENCOUNTER_SPEED_VALUES, T as INSPECT_CARD_VALUES, _ as COUCH_MODE_VALUES, b as DISPLAY_MODE_VALUES, d as ACHIEVEMENT_POPUP_PLACE_VALUES, f as ACHIEVEMENT_POPUP_SIZE_VALUES, g as CARD_SIZE_VALUES, h as CARD_HOVER_SCALE_VALUES, j as VILLAIN_AUTO_ADVANCE_VALUES, k as THREAT_METER_STYLE_VALUES, m as CAMPAIGN_FADE_COLOR_VALUES, o as GLYPH_SOURCE_VALUES, p as ACHIEVEMENT_POPUP_TIME_VALUES, t as KEYBOARD_HAND_VALUES, v as DECK_LIST_ON_OPEN_VALUES, w as HERO_ART_VALUES, x as FIRST_PLAYER_TOKEN_MOTION_VALUES, y as DECK_SIGNATURE_CARDS_VALUES, z as clampMusicVolume } from "./input-shortcuts-BDd0Axu9.js";
import { n as colorSchemeOf, s as setColorScheme } from "./color-scheme-CdFQ4fsx.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/campaign/unfolded-game.ts
/**
* The saved game the record's composed attempt was played as, when that game has ended and has not been folded:
* the newest save of this box and node made since the record's last fold. Null when there is no attempt, when the
* newest such save is still being played (Continue resumes that one), or when none has an outcome.
*
* "Since the last fold" is read off the log's own history (each entry's `at` is when a game was folded), never off
* `record.updatedAt`, which screens visited after the game may bump. A save made before that point belongs to an
* attempt that is already in the history.
*/
function unfoldedGameOf(record, saves) {
	const newest = newestAttemptGameOf(record, saves);
	if (!newest || newest.outcome === null || newest.status === "incompatible") return null;
	return newest;
}
/**
* The game the record's composed attempt is being played as, still unfinished: the same newest save `unfoldedGameOf`
* reads, with no outcome yet. The Briefing resumes it on Open issue rather than dealing a fresh game, so leaving the
* table (a refresh, Back to title) and coming back through the campaign picks up where the table was (the owner's
* report, 2026-10-20).
*/
function gameInProgressOf(record, saves) {
	return newestAttemptGameOf(record, saves, (save) => save.status === "active" && save.outcome === null);
}
/**
* Every unfinished game still marked active that the record's composed attempt was played as, for retiring when the
* run is started over or the attempt is dropped (several games can be in progress, #276, so a leftover would stay
* in the title's list for a run that no longer exists).
*/
function activeAttemptGamesOf(record, saves) {
	return attemptGamesOf(record, saves).filter((save) => save.status === "active");
}
function newestAttemptGameOf(record, saves, keep = () => true) {
	return attemptGamesOf(record, saves).find(keep) ?? null;
}
/**
* Whether a game was dealt for the record's composed attempt: the same box, the same issue and the same run (issue
* #451). Aftermath folds only such a game; any other one still on the table (an earlier game of the issue being
* retried, say) would otherwise be scored as this issue's result without the issue ever being played.
*/
function isAttemptGame(record, config) {
	const attempt = record.attempt;
	const campaign = config?.campaign;
	if (!attempt || !campaign) return false;
	return campaign.campaignId === record.campaignId && campaign.nodeId === attempt.nodeId && sameSeed(attempt, campaign.seed);
}
/** Whether a campaign save was dealt from this attempt's own input; a save or attempt without a recorded seed matches. */
function sameRun(save, attempt) {
	return sameSeed(attempt, save.config?.campaign?.seed);
}
function sameSeed(attempt, theirs) {
	const mine = attempt.input?.seed;
	return mine === void 0 || theirs === void 0 || mine === theirs;
}
function attemptGamesOf(record, saves) {
	const attempt = record.attempt;
	if (!attempt) return [];
	const lastFold = record.history.reduce((latest, entry) => Math.max(latest, entry.at), record.createdAt);
	const folded = new Set(record.history.map((entry) => entry.gameId).filter((id) => id !== null));
	return saves.filter((save) => save.campaignId === record.campaignId && save.campaignNodeId === attempt.nodeId && sameRun(save, attempt) && save.createdAt >= lastFold && !folded.has(save.id)).sort((a, b) => b.createdAt - a.createdAt);
}
// src/view/campaign-deck-edit-model.ts
/**
* The deck-edit gate (docs/campaign-mode-design.md §10.2, `campaign-deck-edit-model.ts`): a campaign seat's deck,
* as the builder screen shows it — wrapping `validateDeck(deck, pool, { campaign })` rather than re-deriving any
* of its verdicts, and marking which rows are campaign grants and whether editing is frozen at all.
*
* **Assembling `CampaignDeckContext` is this module's other half.** `@mc/engine` holds neither a box name nor a
* campaign log (design §8's own header: the engine "holds neither and never names a box"), so a caller supplies
* the `@mc/content` `Campaign` record and the seat's `CampaignLog` column, and `campaignDeckContextOf` folds them
* into the shape `validateDeck` reads. `frozenNonCampaignCards` (MC16 p. 5 / MC27 p. 6) has no generic source in
* `CampaignLog` — it is a box's own rule about *when* a deck freezes, not campaign state — so it is an explicit,
* optional input here; MC10 never freezes a deck, so its own tests never pass one.
*/
/** Assembles the campaign half of `DeckContext` from a `Campaign` content record and a seat's log column. */
function campaignDeckContextOf(campaign, log, seatNumber, options = {}) {
	const seat = log.seats.find((candidate) => candidate.seatNumber === seatNumber);
	if (!seat) throw new Error(`campaign ${log.campaignId} has no seat ${seatNumber}`);
	return {
		campaignId: log.campaignId,
		campaignSetIds: [...campaign.campaignSetIds, ...campaign.perSeatSetIds ?? []],
		identityCardId: seat.identityCardId,
		...grantFieldsOf(seat.grants),
		removedFromCampaign: log.removedFromCampaign,
		...campaign.prohibited?.cardIds ? { prohibitedCardIds: campaign.prohibited.cardIds } : {},
		...campaign.prohibited?.encounterSetIds ? { prohibitedEncounterSetIds: campaign.prohibited.encounterSetIds } : {},
		...options.frozenNonCampaignCards ? { frozenNonCampaignCards: options.frozenNonCampaignCards } : {}
	};
}
/**
* The context fields that follow from a seat's grants: the copies the deck holds (a reward left out is none of them,
* `includedGrantsOf`), the deck-size rules and the rewards the player may leave out. `campaignDeckContextOf` builds
* them from the log; a builder screen that flips a reward rebuilds them from its own grants.
*/
function grantFieldsOf(grants) {
	const included = includedGrantsOf(grants);
	const optional = included.filter((grant) => grant.optional === true).map((grant) => grant.cardId);
	const sizes = grantDeckSizesOf(grants);
	return {
		grantedCardIds: included.map((grant) => grant.cardId),
		...sizes.length > 0 ? { grantDeckSizes: sizes } : {},
		...optional.length > 0 ? { optionalGrantCardIds: optional } : {}
	};
}
/** `context` again after the seat's grants changed (a reward put in or left out): only the grant-derived fields move. */
function campaignDeckContextWithGrants(context, grants) {
	const { grantedCardIds: _g, grantDeckSizes: _s, optionalGrantCardIds: _o, ...rest } = context;
	return {
		...rest,
		...grantFieldsOf(grants)
	};
}
/**
* Which boxes freeze deck customization at all, and when (`docs/campaign-mode-design.md` §"Changes to the
* existing checks": "MC16 p. 5 (mandatory) / MC27 p. 6 (optional)" — no generic signal in `CampaignLog` says this,
* it is each box's own printed rule, so it stays a short lookup here rather than a per-campaign `if` in a scene.
* `"mandatory"` freezes automatically once an expert-mode run has played its first scenario; a box with no entry
* (MC10, and every box not yet in this table) never freezes. `"optional"` (MC27 p. 6, "(Optional) Once a player
* starts an expert campaign, they cannot add, remove, or change …") only freezes once the seat has opted in
* (`deckFreezeOptedIn`) — the printed rule is a group's own house-rule-shaped choice, not automatic, so a caller
* must supply that choice; see `campaign/deck-freeze-choice.ts` for where the client persists it.
*/
var DECK_FREEZE_POLICY = {
	gmw: "mandatory",
	sm: "optional"
};
/** Whether `log.campaignId` even has a deck-freeze rule (mandatory or optional) to ask about at all. */
function deckFreezePolicyOf(campaignId) {
	return DECK_FREEZE_POLICY[campaignId] ?? null;
}
/**
* MC16 p. 5 (mandatory) / MC27 p. 6 (optional): "Once a player starts an expert campaign, they cannot add, remove,
* or change the aspect and/or basic cards in their deck … for the remainder of the campaign." — snapshotted from
* the stored run itself, never guessed: `history`'s very first entry's `logBefore` is the log exactly as it stood
* before that node's own setup instructions ran (`CampaignHistoryEntry.logBefore`'s own doc comment), i.e. the deck
* the seat started the campaign with, before any between-games edit ever touched it. Null when the box doesn't
* freeze, the run isn't in expert mode, scenario 1 hasn't been attempted yet (nothing to freeze against), or
* (`"optional"` policy only) the seat hasn't opted in.
*/
function frozenNonCampaignCardsOf(definition, log, seatNumber, deckFreezeOptedIn = false) {
	const policy = DECK_FREEZE_POLICY[log.campaignId];
	if (policy === void 0) return null;
	if (policy === "optional" && !deckFreezeOptedIn) return null;
	if (!log.modes.campaign?.expertCampaign) return null;
	const firstNodeId = definition.graph.kind === "linear" ? definition.graph.nodes[0]?.id : void 0;
	if (!firstNodeId) return null;
	const opening = log.history.find((entry) => entry.nodeId === firstNodeId);
	if (!opening) return null;
	const seat = opening.logBefore.seats.find((candidate) => candidate.seatNumber === seatNumber);
	return seat ? seat.deck.cards : null;
}
var GRANT_REASON = "Added by the campaign — does not count toward deck size";
/** MC45 p. 24 and the owner decisions of 2026-10-08: a reward is not one of the 40, is one of the 50, and is optional. */
var REWARD_ROW_NOTE = "Campaign reward. Not one of your 40 cards; one of your 50.";
var REWARD_STATUS_IN = "In your deck";
var REWARD_STATUS_OUT = "Left out of your deck";
var REWARD_LEAVE_OUT_LABEL = "Leave out";
var REWARD_ADD_LABEL = "Add to deck";
var FROZEN_REASON = "Your deck is frozen for the rest of the campaign; only campaign-granted cards can change.";
/**
* Card ids RRG 1.8 p. 29 removed from `context` **by face** (a removal naming the other face of a double-sided
* card leaves the front, and so the deck line, usable — ruling April 30, 2026 (4) answer 2) — the same test
* `validateDeck`'s own `isRemovedFromCampaign` applies, read here so a builder screen can keep a removed card out
* of what it offers to *add*, not only flag it once it's already in the deck.
*/
function removedFromCampaignCardIds(context) {
	return new Set((context.removedFromCampaign ?? []).filter((face) => face.face === void 0).map((face) => face.cardId));
}
/**
* `context.prohibitedCardIds` (MC27 p. 4: Venom the ally 27190, Symbiote Suit 27191), read here for the same reason
* `removedFromCampaignCardIds` is: so a builder screen can keep a prohibited card out of what it offers to *add*,
* not only flag it once it is already in the deck (a stale save from before the campaign prohibited it, or one
* imported from outside the campaign editor).
*/
function prohibitedCampaignCardIds(context) {
	return new Set(context.prohibitedCardIds ?? []);
}
/** `validateDeck` in campaign context, plus the row-level marks a builder screen needs but `DeckValidation` doesn't carry. */
function campaignDeckEditModel(deck, pool, context, grants = [], verdict) {
	const validation = verdict ?? validateDeck(deck, pool, { campaign: context });
	const countOf = (ids, cardId) => (ids ?? []).filter((id) => id === cardId).length;
	/** The copies of a line that are a reward the player may leave out: never more than the line holds. */
	const rewardCopiesOf = (cardId, quantity) => Math.min(quantity, countOf(context.optionalGrantCardIds, cardId));
	/** A line is locked when the campaign granted a copy of it that must stay (MC10 p. 3). */
	const mustKeep = (cardId) => countOf(context.grantedCardIds, cardId) > countOf(context.optionalGrantCardIds, cardId);
	const faceByCardId = new Map(grants.filter((grant) => grant.face !== void 0).map((grant) => [grant.cardId, grant.face]));
	const refusedReasonByCardId = /* @__PURE__ */ new Map();
	if (!validation.ok) for (const problem of validation.problems) {
		if (problem.code !== "campaign_removed_card" && problem.code !== "campaign_prohibited_card") continue;
		for (const cardId of problem.cardIds) refusedReasonByCardId.set(cardId, problem.message);
	}
	const rows = deck.cards.map((line) => {
		const refusedReason = refusedReasonByCardId.get(line.cardId) ?? null;
		const locked = mustKeep(line.cardId);
		const rewardCopies = locked ? 0 : rewardCopiesOf(line.cardId, line.quantity);
		return {
			cardId: line.cardId,
			quantity: line.quantity,
			locked,
			lockedReason: locked ? GRANT_REASON : null,
			rewardCopies,
			rewardNote: rewardCopies > 0 ? REWARD_ROW_NOTE : null,
			refused: refusedReason !== null,
			refusedReason,
			face: faceByCardId.get(line.cardId) ?? null
		};
	});
	const rewards = grants.filter((grant) => grant.optional === true).map((grant) => {
		const included = grant.leftOut !== true;
		return {
			cardId: grant.cardId,
			included,
			status: included ? REWARD_STATUS_IN : REWARD_STATUS_OUT,
			toggleLabel: included ? REWARD_LEAVE_OUT_LABEL : REWARD_ADD_LABEL
		};
	});
	const editingDisabled = context.frozenNonCampaignCards !== void 0;
	return {
		validation,
		rows,
		rewards,
		editingDisabled,
		editingDisabledReason: editingDisabled ? FROZEN_REASON : null
	};
}
/**
* Puts a reward in the deck or leaves it out (MC45 p. 24: "They may include 1 copy of that card in their deck for the
* rest of the campaign"; owner decision, 2026-10-08: choosing the reward is mandatory, including it is not). The
* grant stays in the log either way; `CampaignGrant.leftOut` and the deck line change together, so the list never
* holds a reward the log says is out. Changes one optional grant of `cardId` at a time, and returns its inputs
* unchanged when there is none in the other state.
*/
function setRewardIncluded(deck, grants, cardId, included) {
	const index = grants.findIndex((grant) => grant.cardId === cardId && grant.optional === true && grant.leftOut === true === included);
	if (index < 0) return {
		deck,
		grants
	};
	if (!included && !deck.cards.some((entry) => entry.cardId === cardId)) return {
		deck,
		grants
	};
	const seat = setCampaignGrantLeftOut({
		id: "reward-edit",
		seats: [{
			seatNumber: 0,
			deck,
			grants
		}]
	}, 0, index, !included).seats[0];
	return seat ? {
		deck: seat.deck,
		grants: seat.grants
	} : {
		deck,
		grants
	};
}
/**
* The grants after the player edited the deck list by hand: a reward whose copy is no longer in the list is marked
* left out, so the log agrees with the deck. A line holds its must-keep granted copies first, then its rewards; the
* rewards the line is too short for are the ones left out. Never puts a reward back (`setRewardIncluded` does), and
* returns `grants` itself when nothing changed.
*/
function reconcileRewards(deck, grants) {
	const room = /* @__PURE__ */ new Map();
	for (const line of deck.cards) room.set(line.cardId, (room.get(line.cardId) ?? 0) + line.quantity);
	for (const grant of grants) {
		if (grant.optional === true || grant.leftOut === true) continue;
		room.set(grant.cardId, (room.get(grant.cardId) ?? 0) - 1);
	}
	let changed = false;
	const next = grants.map((grant) => {
		if (grant.optional !== true || grant.leftOut === true) return grant;
		const left = room.get(grant.cardId) ?? 0;
		if (left > 0) {
			room.set(grant.cardId, left - 1);
			return grant;
		}
		changed = true;
		return {
			...grant,
			leftOut: true
		};
	});
	return changed ? next : grants;
}
/**
* `model`'s deck-size split, the same way the Briefing's own "N cards + M pinned" reads it
* (`campaign-briefing-model.ts`'s `deckRowsOf`): a whole line counts as pinned once its card is one the campaign
* granted, never split copy-by-copy — so this screen's count always agrees with the Briefing's for the same seat.
*/
function campaignDeckSizeSplit(model) {
	let counted = 0;
	let pinned = 0;
	let rewards = 0;
	for (const row of model.rows) if (row.locked) pinned += row.quantity;
	else {
		counted += row.quantity - row.rewardCopies;
		rewards += row.rewardCopies;
	}
	return {
		counted,
		pinned,
		rewards
	};
}
/**
* A seat's stored deck split for the Briefing's and the Dossier's "N + M pinned": the cards that count toward the 40,
* and the campaign's copies beside them. A line with a must-keep grant is pinned whole, as it always was; a reward
* (an optional grant, MC45 p. 24) is pinned copy by copy, so the player's own copies of its title still count, and a
* reward left out of the deck pins nothing.
*/
function seatDeckSizeSplit(seat) {
	const included = includedGrantsOf(seat.grants);
	const mustKeep = new Set(included.filter((grant) => grant.optional !== true).map((grant) => grant.cardId));
	let counted = 0;
	let pinned = 0;
	for (const line of seat.deck.cards) {
		const rewards = mustKeep.has(line.cardId) ? line.quantity : Math.min(line.quantity, included.filter((grant) => grant.cardId === line.cardId).length);
		pinned += rewards;
		counted += line.quantity - rewards;
	}
	return {
		counted,
		pinned
	};
}
/** `model`'s verdict for Deck check: the campaign's rules decide, not a loose deck's. */
function campaignDeckVerdictOf(model) {
	const split = campaignDeckSizeSplit(model);
	return {
		count: campaignDeckSizeLabel(split),
		counted: split.counted,
		status: model.validation.ok ? {
			text: "Legal",
			tone: "legal"
		} : {
			text: "Illegal",
			tone: "illegal"
		}
	};
}
/** Whether the campaign refuses adding this line's card, for any way of adding it: the pool's "+", or a suggestion. */
function campaignRefusesAdd(row, frozen) {
	return frozen || (row?.refused ?? false);
}
/** Whether the campaign refuses taking a copy off this line: a must-keep grant, or a frozen deck. */
function campaignRefusesCut(row, frozen) {
	return frozen || (row?.locked ?? false);
}
/** The deck builder's count in words: "40 cards", "40 cards + 2 pinned", "40 cards + 1 reward". */
function campaignDeckSizeLabel(split) {
	const pinned = split.pinned > 0 ? ` + ${split.pinned} pinned` : "";
	const rewards = split.rewards > 0 ? ` + ${split.rewards} ${split.rewards === 1 ? "reward" : "rewards"}` : "";
	return `${split.counted} cards${pinned}${rewards}`;
}
// src/campaign/run-packs.ts
/** Every pack a run carries, the campaign's own first, each id once. Empty for a base-game run of base heroes. */
function runPacksOf(record) {
	const own = record.pack?.packs ?? [];
	const heroes = record.heroPacks ?? [];
	if (heroes.length === 0) return own;
	if (own.length === 0) return heroes;
	const ids = new Set(own.map((pack) => pack.id));
	return [...own, ...heroes.filter((pack) => !ids.has(pack.id))];
}
/**
* The loaded packs a roster's decks draw on (a pack's hero, a pack's precon or any pack card in a built deck), with
* every pack those require: what a new run copies in as `CampaignRecord.heroPacks`. Empty for a roster of base cards
* only.
*/
function heroPacksForSeats(seats, loaded) {
	if (loaded.length === 0) return [];
	const players = seats.map(({ deck }) => ({
		identityCardId: deck.identityCardId,
		aspects: deck.aspects,
		deck: deck.cards.map((entry) => entry.cardId)
	}));
	return withRequiredPacks(packsUsedBySeats(players, loaded), loaded);
}
/**
* `base` with a run's packs swapped in: every card of a pack the run carries comes from the run's own copy, never from
* the installed version, and a card an installed version added after the run was signed is left out. So the campaign's
* screens, choices and deck editor read the same cards the run's games are dealt (`CampaignService.launchConfig`),
* whatever version of the pack is installed now. Base cards, and installed packs the run doesn't carry, stay as they
* are.
*/
function poolWithRunPacks(base, packs, leaveOut = /* @__PURE__ */ new Set()) {
	if (packs.length === 0 && leaveOut.size === 0) return base;
	const carried = /* @__PURE__ */ new Set([...packs.map((pack) => pack.id), ...leaveOut]);
	const seen = /* @__PURE__ */ new Set();
	const runCards = packs.flatMap((pack) => pack.cards).filter((card) => !seen.has(card.id) && seen.add(card.id));
	return [...base.filter((card) => {
		const packId = packIdOfCardCode(card.id);
		return (packId === void 0 || !carried.has(packId)) && !seen.has(card.id);
	}), ...runCards];
}
/** The packs of the run the campaign screens have open: the latest one started, loaded or written. */
var openRunPacks = [];
/** Marks `packs` as the open run's, so the campaign screens read its own copies of their cards (`campaign-pool.ts`). */
function setOpenRunPacks(packs) {
	if (packs.length === openRunPacks.length && packs.every((pack, index) => pack === openRunPacks[index])) return;
	openRunPacks = packs;
}
/** The open run's packs: the same array until another run's are set. */
var openRunPacksNow = () => openRunPacks;
/**
* The installed packs a run must not take cards from (#978): ones it doesn't carry that need, directly or through
* another such pack, a pack the run keeps at a different version than the one installed. The run's copy stays as it
* was signed, so such a pack was never checked against it. The campaign's choices and deck editor leave their cards
* out, so neither a reward nor a deck edit can copy one in.
*/
function packsClashingWithRun(installed, runPacks) {
	const clashing = /* @__PURE__ */ new Set();
	if (runPacks.length === 0) return clashing;
	const carried = new Map(runPacks.map((pack) => [pack.id, pack]));
	const byId = new Map(installed.map((pack) => [pack.id, pack]));
	const clashes = (id) => {
		const kept = carried.get(id);
		const now = byId.get(id);
		return clashing.has(id) || kept !== void 0 && now !== void 0 && kept.version !== now.version;
	};
	for (let changed = true; changed;) {
		changed = false;
		for (const pack of installed) {
			if (carried.has(pack.id) || clashing.has(pack.id) || !pack.requires.some(clashes)) continue;
			clashing.add(pack.id);
			changed = true;
		}
	}
	return clashing;
}
// src/view/campaign-log-model.ts
/**
* The campaign log sheet (docs/campaign-mode-design.md §10.2, `campaign-log-model.ts`): shared boxes and
* per-seat columns, each field with its printed `label`, `citation` and a rendered value — the same shape the
* paper log sheet has, minus the pencil.
*
* **Hidden fields never leak.** `LogFieldDef.hidden` (MC50 p. 5's sealed evidence envelope) still gets a row —
* design §10.2 says a hidden field renders as "not yet known" — but its value is never read out of
* `CampaignLog.hidden` to produce that row. That is the whole design point of `hidden` existing as its own map
* rather than a display flag on an ordinary field (design §5, Q4): a client that never opens the map can't leak it
* by a rendering bug, only by choosing to read `CampaignLog.hidden` directly, which this module does not do.
*
* **Mode-gated fields are filtered, not rendered blank.** A field declared `whenModes: { expertCampaign: true }`
* (MC10 p. 17's persistent damage) is absent from the sheet entirely in a standard campaign, exactly as
* `matchesModes` (`@mc/content`) already gates an in-game instruction — the same predicate, so the sheet can never
* disagree with what the campaign actually tracked.
*/
var HIDDEN_PLACEHOLDER = "not yet known";
/**
* Renders one `LogValue` as a short readable string. Exported so `campaign-step-model.ts` can render a step's own
* `LogWrite`s (`LogWrite.value: LogValue`, the same vocabulary) without a second copy of this switch.
*/
function renderLogValue(value, cardName) {
	if (value === void 0) return "—";
	switch (value.kind) {
		case "number": return String(value.value);
		case "flag": return value.value ? "Yes" : "No";
		case "cardList": return value.cardIds.length === 0 ? "(none)" : value.cardIds.map((id) => cardName(id)).join(", ");
		case "cardRef": return value.face ? `${cardName(value.cardId)} (${value.face})` : cardName(value.cardId);
		case "choice": return value.option;
		case "strikeList": return value.struck.length === 0 ? "(none struck)" : `Struck: ${value.struck.join(", ")}`;
		case "cardState": {
			const entries = Object.entries(value.cards);
			if (entries.length === 0) return "(none)";
			return entries.map(([id, state]) => {
				const counters = Object.entries(state.counters).map(([name, count]) => `${name} ${count}`).join(", ");
				const face = state.face ? ` (${state.face})` : "";
				return `${cardName(id)}${face}${counters ? `: ${counters}` : ""}`;
			}).join("; ");
		}
		case "instructionList": return value.ids.length === 0 ? "(none)" : value.ids.join(", ");
		case "text": return value.value;
	}
}
function rowOf(field, value, cardName) {
	return {
		id: field.id,
		label: field.label,
		citation: field.citation,
		rendered: field.hidden ? HIDDEN_PLACEHOLDER : renderLogValue(value, cardName)
	};
}
/** The printed sheet for one `CampaignLog`, filtered to the fields this campaign's modes actually track. */
function campaignLogSheet(definition, log, cardName = (id) => id) {
	const fields = definition.logFields.filter((field) => !field.working && matchesModes(log.modes, field.whenModes));
	const shared = fields.filter((field) => field.scope === "shared").map((field) => rowOf(field, field.hidden ? void 0 : log.shared[field.id], cardName));
	const perSeatFields = fields.filter((field) => field.scope === "perSeat");
	return {
		shared,
		seats: log.seats.map((seat) => ({
			seatNumber: seat.seatNumber,
			identityCardId: seat.identityCardId,
			fields: perSeatFields.map((field) => rowOf(field, field.hidden ? void 0 : seat.fields[field.id], cardName))
		}))
	};
}
// src/view/campaign-step-model.ts
/**
* The between-scenario step (docs/campaign-mode-design.md §10.2, `campaign-step-model.ts`): rendering what
* `resolveBetweenGames`/`applyCampaignResult` did or are asking about, and carrying a composed log the rest of
* the way to a playable game and back.
*
* Four jobs, none of which reimplements a rule:
*  - `campaignStepRows` renders a resolved `CampaignStepTrace[]` (`CampaignAttempt.steps` mid-composition, or a
*    `CampaignHistoryEntry.steps` once folded) into the between-games step list design §10.2 asks for: each
*    instruction's printed `text` + `citation` + what it actually did.
*  - `campaignChoicePrompt` is a thin, explicitly-named wrapper over `CampaignPendingChoice` — the shape a re-entry
*    loop (`../engine/campaign-storage.ts`'s consumer) hands to a chooser UI, options and all, never computed here.
*  - `campaignLaunchConfig` turns a composed log (`resolveBetweenGames`'s `"done"` result) into the `SessionConfig`
*    the existing host path already knows how to start (design §7's boundary: `startGameFromLog`'s
*    `CampaignGameInput` goes onto `SessionConfig.campaign` unchanged, so a saved campaign game replays without
*    ever consulting the live log again).
*  - `campaignPostGameFold` composes `campaignResultOf` + `applyCampaignResult` — the read-the-finished-game,
*    write-the-log half of the same boundary — so a caller never has to get the two-call order right by hand.
*/
/** The ids of a definition's working fields, for `StepContext.workingFields`. */
var workingFieldsOf = (definition) => new Set((definition?.logFields ?? []).filter((field) => field.working).map((field) => field.id));
/** Renders a resolved step trace list — `CampaignAttempt.steps` or a `CampaignHistoryEntry.steps` — as rows. */
function campaignStepRows(steps, cardName = (id) => id, words, context = {}) {
	return steps.map((step) => ({
		instructionId: step.instructionId,
		text: step.text,
		citation: step.citation,
		kind: step.kind,
		skipped: step.skipped ?? null,
		effects: effectsOf(step, cardName, words, context)
	}));
}
/** "communityService" -> "Community Service": a raw field/slot id read back as printed-sheet-style words, the
* same convention `campaign-aftermath-model.ts`'s `shoutLabel` uses for a log tag's own short label. */
function humanizeId(id) {
	return id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (first) => first.toUpperCase()).trim();
}
/** "Roles Taken" -> "Roles taken". */
var sentenceCase = (text) => text.charAt(0) + text.slice(1).toLowerCase();
/** "brawler" -> "Brawler". */
function titleCase(word) {
	return word.replace(/(^|[\s_-])([a-z])/g, (_m, lead, letter) => lead + letter.toUpperCase());
}
/**
* The scenarios whose drawn villain is set aside facedown and must stay unnamed until a card puts it into play
* (Shadow Labyrinth, `VillainChoiceOffer.chosenVillain` `"setAside"`; docs/phase7-shadowland.md section 7). A campaign
* names its draw in the step trace (`mc65.<node>.compose.villain`), so that step reads without the name.
*/
var SET_ASIDE_VILLAIN_NODES = new Set(SHADOWLAND_SCENARIOS.filter((scenario) => scenario.villainOptions?.chosenVillain === "setAside").map((scenario) => scenario.id));
/** The step that draws the villain (the choice in the `villain` slot) of a scenario that keeps its draw set aside. */
var hidesDrawnVillain = (step, nodeId) => nodeId !== void 0 && SET_ASIDE_VILLAIN_NODES.has(nodeId) && step.choices.some((choice) => choice.slot === "villain");
function effectsOf(step, cardName, words, context) {
	if (step.skipped) return [];
	if (hidesDrawnVillain(step, context.nodeId)) return ["A villain is drawn from the Dark Protégé set and set aside facedown. It stays unnamed until a card puts it into play."];
	const lines = [];
	const chosenText = new Set(step.choices.filter((choice) => choice.picked.length > 0).map((choice) => choice.picked.map((id) => cardName(id)).join(", ")));
	const lastStrike = /* @__PURE__ */ new Map();
	step.writes.forEach((write, index) => {
		if (write.value.kind === "strikeList") lastStrike.set(`${write.field}|${write.seatNumber}`, index);
	});
	step.writes.forEach((write, index) => {
		if (context.workingFields?.has(write.field)) return;
		const isStrike = write.value.kind === "strikeList";
		if (isStrike && lastStrike.get(`${write.field}|${write.seatNumber}`) !== index) return;
		const said = words?.say({
			kind: "write",
			field: write.field,
			mode: write.mode,
			value: write.value,
			options: words.optionsOf(write.field)
		});
		if (said !== void 0) {
			if (said !== "") lines.push(said);
			return;
		}
		const rendered = write.value.kind === "strikeList" ? write.value.struck.length === 0 ? t("step.none") : [...new Set(write.value.struck)].map(titleCase).join(", ") : write.mode === "add" ? t("step.runningTotal", { value: renderLogValue(write.value, cardName) }) : renderLogValue(write.value, cardName);
		if (write.mode === "set" && chosenText.has(rendered)) return;
		if (write.mode === "set" && rendered.length >= 6 && step.text.toLowerCase().includes(rendered.toLowerCase())) return;
		const seat = write.seatNumber === null ? "" : t("step.recordedSeat", { number: write.seatNumber });
		lines.push(isStrike ? `${sentenceCase(humanizeId(write.field))}${seat}: ${rendered}` : t("step.recorded", {
			field: humanizeId(write.field),
			seat,
			value: rendered
		}));
	});
	for (const choice of step.choices) {
		const said = words?.say({
			kind: "choice",
			slot: choice.slot,
			picked: choice.picked,
			random: choice.random === true,
			seatNumber: choice.seatNumber
		});
		if (said !== void 0) {
			if (said !== "") lines.push(said);
			continue;
		}
		const who = choice.seatNumber === null ? t("step.group") : t("briefing.seatFallback", { number: choice.seatNumber });
		const slot = humanizeId(choice.slot);
		const picked = choice.picked.map((id) => cardName(id)).join(", ");
		lines.push(choice.picked.length === 0 ? t("step.declined", {
			who,
			slot
		}) : t(choice.random ? "step.choseRandom" : "step.chose", {
			who,
			picked,
			slot
		}));
	}
	for (const grant of step.grants) lines.push(t(grant.permanence === "campaign" ? "step.grantedCampaign" : "step.grantedGame", { card: cardName(grant.cardId) }));
	for (const face of step.removedFromCampaign) lines.push(face.face ? t("step.removedFace", {
		card: cardName(face.cardId),
		face: face.face
	}) : t("step.removed", { card: cardName(face.cardId) }));
	return lines;
}
/**
* The modular sets the campaign layer picked for this node, as the builder takes them. Only MojoMania's campaign
* owns the picks (insert pp. 9, 13-14, 17: its genre sets are chosen between games and recorded in the log): MaGog
* and Spiral shuffle them in (`modularSetIds`), Mojo sets them aside (`setAsideModularSetIds`). Longshot rides
* `start.encounterSets`, not this.
*/
function modularPicksOf(definition, log, scenarioId) {
	if (definition.campaignId !== "mojo") return {};
	const picks = [...mojoModularSetPicks(log)];
	return scenarioId === "mojo" ? { setAsideModularSetIds: picks } : { modularSetIds: picks };
}
/**
* Protection Racket's "each player chooses a main scheme" (MC60, standard mode) for a campaign issue: seat N takes the
* Nth of the scenario's schemes, all different (quick play's Table setup has a picker, `effectiveMainSchemePicks`; the
* Briefing has none yet). Expert draws them at random in the engine, and every other scenario has one main scheme:
* none are sent.
*/
function campaignMainSchemePicks(scenarioId, difficulty, seats) {
	const choice = POOL_SCENARIOS.find((scenario) => scenario.id === scenarioId)?.mainSchemeChoice;
	if (!choice || difficulty === "expert") return void 0;
	return choice.cardIds.slice(0, seats).map((id) => id);
}
/** Whether the scenario's villain choice is keyed by card (`Scenario.villainOptions.keyedBy`), not by set. */
function villainIsCardKeyed(scenarioId) {
	return POOL_SCENARIOS.find((scenario) => scenario.id === scenarioId)?.villainOptions?.keyedBy === "card";
}
/**
* A composed log (`log.attempt` present — `resolveBetweenGames`'s `"done"` result) as the `SessionConfig` the
* existing host path starts (`session-core.ts`'s `scenarioFor` attaches `config.campaign` to `GameSetupConfig`
* unchanged, and turns `config.campaignEncounterSets` into the composed sets' actual cards the same way). Throws
* for a `composed` node (MC60 p. 9's villain-choice scenarios): no box with that graph shape ships yet (design
* §11 step 7's own MC10-only scope), so there is nothing real to build a `scenarioId` from — flagged rather than
* guessed at.
*/
function campaignLaunchConfig(definition, log) {
	const start = startGameFromLog(definition, log);
	if (start.scenarioId === null) throw new Error(`campaign node "${start.nodeId}" is a composed scenario (MC60 p. 9's chosen-villain shape); this build's launch path only knows a node with a fixed scenario`);
	const picks = modularPicksOf(definition, log, start.scenarioId);
	const modularSetIds = campaignModularSetIds(start, [], picks.modularSetIds);
	const difficulty = difficultyOf(start.modes);
	const mainSchemePicks = campaignMainSchemePicks(start.scenarioId, difficulty, start.input.seats.length);
	return {
		scenarioId: start.scenarioId,
		difficulty,
		modes: start.modes,
		players: start.input.seats.map((seat) => ({
			identityCardId: seat.identityCardId,
			deck: [...seat.deck],
			aspects: seat.aspects
		})),
		seed: start.input.seed,
		campaign: start.input,
		campaignEncounterSets: start.encounterSets,
		...picks,
		...modularSetIds ? { modularSetIds } : {},
		...start.villain ? villainIsCardKeyed(start.scenarioId) ? { villainCardId: start.villain } : { villainSetId: start.villain } : {},
		...mainSchemePicks ? { mainSchemePicks } : {},
		...log.removedFromCampaign.length > 0 ? { campaignRemovedCards: log.removedFromCampaign.map((face) => face.cardId) } : {}
	};
}
/**
* The other half of the boundary: reads the finished game (`campaignResultOf`) and folds the result into the log
* (`applyCampaignResult`), in the one order that's ever correct. `answers` only matters when the victory/defeat
* instructions themselves ask something (MC10 has none that do); a caller re-enters with the same log and an
* enlarged `answers` list on `"pending"`, exactly as `resolveBetweenGames`'s own re-entry works.
*/
function campaignPostGameFold(definition, log, finalState, events, meta, campaignDeps, engineDeps, answers = []) {
	const result = campaignResultOf(definition, log, finalState, events, engineDeps);
	return applyCampaignResult(definition, log, result, meta, campaignDeps, answers);
}
// src/view/campaign-easier-start-model.ts
/**
* The Briefing's "easier start" toggle (owner decision, docs/phase7-wave8.md section 4.1 row 85: "Add it as a Briefing
* toggle in the campaign, defaulting to off so the standard campaign setup remains unchanged"; standalone play already
* has it on Table setup, Q12).
*
* **The client never decides where it applies.** `offersEasierStart` (`@mc/cards`) does: Apocalypse, standard mode. This
* module asks it about the game the composed issue would launch (`campaignLaunchConfig`), so the toggle shows on the
* Apocalypse node (issue #3) only, and only in standard mode.
*
* **Where the choice lives.** Not in the attempt (the engine's, and thrown away by "change my answer"): on the stored
* record as `CampaignRecord.easierStartNodeId`, the node it was switched on for. That survives the deck-edit round trip
* (a discarded attempt is composed again), and `CampaignService` drops it when the game is folded, so a retry of the
* node starts with it off again. `withEasierStart` is the one place it reaches the game.
*/
/** Whether the game `config` launches offers the easier start (the cards package's own answer). */
var offersEasierStartIn = (config) => offersEasierStart(config.scenarioId, config.difficulty === "expert" ? "expert" : "standard");
/** Whether the record's composed issue has the easier start switched on (it is stored for exactly the node it was set on). */
var easierStartIsOn = (record) => record.attempt !== void 0 && record.easierStartNodeId === record.attempt.nodeId;
/** The toggle for the Briefing: null unless the composed issue offers it. */
function easierStartBriefingOf(record, config) {
	if (!record.attempt || !offersEasierStartIn(config)) return null;
	const on = easierStartIsOn(record);
	return {
		on,
		name: "Easier start: begin at Apocalypse (I)",
		meta: on ? "On · begins at stage I" : "Off · begins at stage II"
	};
}
/** `config` with the record's easier start applied: unchanged unless it is on and the game offers it. */
function withEasierStart(config, record) {
	return easierStartIsOn(record) && offersEasierStartIn(config) ? {
		...config,
		easierStart: true
	} : config;
}
/** The source of the fixes, credited on the prompt and linked for more detail. */
var BALANCED_CREDIT = {
	line: "Based on fixes by Gideon's Gaming",
	linkLabel: "Read the full write-up",
	url: "https://gideonsgaming.com/marvel-champions-fixing-galaxys-most-wanted/"
};
/**
* True when starting `campaignId` asks Normal or Rebalance first: Galaxy's Most Wanted, with the GMW Fixes house-rule
* pack installed (`modInstalled`, the owner's decision of 2026-11-13: the mod is what offers the option;
* docs/custom-content-packs.md §11.11). Without it the run starts as printed. A run already signed Balanced keeps its
* `modes.campaign.balanced` flag and its rules whatever is installed: this gate is only asked when a run starts.
*/
var hasBalancedPrompt = (campaignId, modInstalled) => modInstalled && campaignId === "gmw";
/** The default: the cards as printed. */
var NORMAL_CHOICE = {
	balanced: false,
	toggles: []
};
var withBalanced = (choice, balanced) => ({
	...choice,
	balanced
});
var isToggleOn = (choice, id) => choice.toggles.includes(id);
/** Flips one toggle; the order of `toggles` follows the screen's list, so equal choices compare equal. */
function withToggle(choice, id) {
	const on = new Set(choice.toggles);
	if (on.has(id)) on.delete(id);
	else on.add(id);
	return {
		...choice,
		toggles: GMW_BALANCED_TOGGLES.map((toggle) => toggle.id).filter((each) => on.has(each))
	};
}
/** What the Roster is started with and what `StartCampaignInput.balanced` is: undefined for Normal. */
var balancedStartOf = (choice) => choice.balanced ? { toggles: choice.toggles } : void 0;
/** The small marker a run wears where Expert is shown, or null for a run that is not Balanced. */
var balancedTagOf = (modes) => modes?.campaign?.balanced === true ? t("campaign.balancedTag") : null;
/** What Rebalance changes, by scenario: the words are `balanced.change.*`. */
var changes = () => [
	{
		heading: t("balanced.museum"),
		lines: [t("balanced.change.museum1"), t("balanced.change.museum2")]
	},
	{
		heading: t("balanced.nebula"),
		lines: [t("balanced.change.nebula1"), t("balanced.change.nebula2")]
	},
	{
		heading: t("balanced.ronan"),
		lines: [
			t("balanced.change.ronan1"),
			t("balanced.change.ronan2"),
			t("balanced.change.ronan3")
		]
	}
];
/** The hard scenarios as printed, for the pane beside Play as normal. */
var hardSpots = () => [
	{
		heading: t("balanced.museum"),
		lines: [t("balanced.hard.museum")]
	},
	{
		heading: t("balanced.nebula"),
		lines: [t("balanced.hard.nebula")]
	},
	{
		heading: t("balanced.ronan"),
		lines: [t("balanced.hard.ronan")]
	}
];
function balancedPaneOf(choice) {
	if (choice.balanced) return {
		heading: t("balanced.rebalance"),
		intro: t("balanced.pane.rebalanceIntro"),
		groupsHeading: t("balanced.pane.whatChanges"),
		groups: changes(),
		footnote: t("balanced.pane.rebalanceFoot"),
		showToggles: true
	};
	return {
		heading: t("balanced.normal"),
		intro: t("balanced.pane.normalIntro"),
		groupsHeading: t("balanced.pane.threeBite"),
		groups: hardSpots(),
		footnote: t("balanced.pane.normalFoot"),
		showToggles: false
	};
}
/** A toggle's name and its one line, in the current language (the cards package only carries the English). */
var toggleWords = (toggle) => ({
	label: t(`balanced.toggle.${toggle.id}.label`),
	detail: t(`balanced.toggle.${toggle.id}.detail`)
});
function balancedScreenOf(choice, expert) {
	return {
		title: expert ? t("balanced.titleExpert") : t("balanced.title"),
		heading: t("balanced.heading"),
		why: t("balanced.why"),
		unofficial: t("balanced.unofficial"),
		cost: t("balanced.cost"),
		normal: {
			title: t("balanced.normal"),
			detail: t("balanced.normalDetail"),
			selected: !choice.balanced
		},
		rebalance: {
			title: t("balanced.rebalance"),
			detail: t("balanced.rebalanceDetail"),
			selected: choice.balanced
		},
		togglesHeading: t("balanced.togglesHeading"),
		togglesNote: t("balanced.togglesNote"),
		toggles: GMW_BALANCED_TOGGLES.map((toggle) => ({
			id: toggle.id,
			...toggleWords(toggle),
			on: isToggleOn(choice, toggle.id)
		})),
		credit: BALANCED_CREDIT,
		cta: expert ? t("balanced.ctaExpert") : t("balanced.cta")
	};
}
/** Focus order for the screen: Back, the two modes, the credit, each toggle (Rebalance only), then Continue. */
function balancedStopOrder(choice) {
	return [
		"back",
		"mode-normal",
		"mode-rebalance",
		"credit",
		...choice.balanced ? GMW_BALANCED_TOGGLES.map((toggle) => `toggle-${toggle.id}`) : [],
		"cta"
	];
}
// src/campaign/deck-freeze-choice.ts
/**
* MC27 p. 6's optional deck-customization freeze: "(Optional) Once a player starts an expert campaign, they
* cannot add, remove, or change the aspect and/or basic cards in their deck …" — unlike MC16's mandatory freeze
* (`campaign-deck-edit-model.ts`'s `DECK_FREEZE_POLICY`), this is a group's own house-rule-shaped choice, made once
* per seat, not a fact the printed campaign log has anywhere to record (MC27's log sheet, `docs/campaign-modes/
* log-sheets/mc27_sinister_motives_campaignlog.pdf`, has no box for it).
*
* **Lives in `CampaignRecord.deckFreezeOptIns` now** (`campaign-service.ts`'s `isDeckFreezeOptedIn`/
* `optIntoDeckFreeze`), so it travels with the run's own storage/sync like every other seat choice, rather than
* being stranded on the device it was made on. This module is the one-time bridge for a save made before that
* move: `legacyDeckFreezeOptIn` reads the old per-run/per-seat `localStorage` key a pre-migration build wrote,
* and `clearLegacyDeckFreezeOptIn` removes it once `campaign-service.ts`'s `migrateLegacyDeckFreezeOptIn` has
* folded it into the record — so a second load never re-reads (and re-migrates) the same stale key.
*
* `localStorage` where it exists, keyed by run + seat; a module-level `Map` is the fallback everywhere
* `localStorage` is unavailable or throws (Safari private mode, some webviews, this module's own Vitest run,
* which has no DOM).
*/
var KEY_PREFIX = "mc-deck-freeze-optin:";
var fallback = /* @__PURE__ */ new Map();
function keyFor(runId, seatNumber) {
	return `${KEY_PREFIX}${runId}:${seatNumber}`;
}
function storage() {
	try {
		return typeof localStorage !== "undefined" ? localStorage : null;
	} catch {
		return null;
	}
}
/** Whether a pre-migration build recorded this seat's opt-in to `localStorage`, for `migrateLegacyDeckFreezeOptIn` to fold in once. */
function legacyDeckFreezeOptIn(runId, seatNumber) {
	const key = keyFor(runId, seatNumber);
	const store = storage();
	return (store ? store.getItem(key) : fallback.get(key)) === "1";
}
/** Removes the legacy key once its choice has been folded into the record, so it is never re-migrated. */
function clearLegacyDeckFreezeOptIn(runId, seatNumber) {
	const key = keyFor(runId, seatNumber);
	const store = storage();
	if (store) store.removeItem(key);
	else fallback.delete(key);
}
/** Writes the legacy key: puts back a preference a rolled-back deck edit had folded into the run (and exercises the migration in tests). */
function writeLegacyDeckFreezeOptIn(runId, seatNumber) {
	const key = keyFor(runId, seatNumber);
	const store = storage();
	if (store) store.setItem(key, "1");
	else fallback.set(key, "1");
}
// src/campaign/campaign-service.ts
/**
* The campaign loop as the client drives it: one object that owns "where is this campaign kept" and "which runner
* call comes next", so no scene has to get the order of `resolveBetweenGames` → `startGameFromLog` → play →
* `campaignResultOf` → `applyCampaignResult` right by hand (docs/campaign-mode-design.md §7).
*
* Plain TypeScript over a `CampaignStorage` and the engine's own runner — no Phaser — so the whole loop is tested
* with Vitest against the real MC10 definition.
*
* **Nothing half-answered is ever written.** The runner asks one choice at a time and re-runs from the top on every
* answer (runner.ts's "re-entry is re-running"), so a pending result is returned to the caller with the record
* untouched, and only a `done` result is persisted. Reloading the page mid-choice therefore asks the same
* question again with the same options, and a `random` op cannot be rerolled by refreshing.
*/
/**
* Setup's own events are not stored with a save, so a card that entered play during setup (an Experimental attachment
* revealed at setup, MC10 p. 5) is read off the stored baseline instead: every card in play there entered play during
* setup (issue #1012). One `cardEntersPlay` for each, ahead of the commands' events.
*/
function enteredPlayAtSetup(initialState) {
	return cardsInPlay(initialState).map((instanceId) => ({
		type: "triggerEvent",
		phase: "resolved",
		event: {
			kind: "cardEntersPlay",
			instanceId,
			playerId: initialState.instances[instanceId]?.controllerId ?? null
		}
	}));
}
/** The `heroPacks` a log the runner returned still carries (it spreads the whole record), or undefined. */
var heroPacksCarriedBy = (log) => log.heroPacks;
/**
* Every campaign box's `@mc/content` record this client knows, by `Campaign.id`. A box is playable only when
* `@mc/cards` also ships its `CampaignDefinition` (`campaignDefinitionOf`); a record without one is listed as
* sealed rather than hidden.
*/
var CAMPAIGN_RECORDS = Object.fromEntries(CAMPAIGNS.map((campaign) => [campaign.id, campaign]));
/**
* `record` as it stood before its composed-but-unplayed attempt: the snapshot the attempt was composed from (seats, shared and hidden records,
* position, RNG), minus the attempt. Pure. `discardAttempt` writes exactly this, and every screen that only wants to *look* past an attempt
* (the Cover, the Frozen deck, Deck edit's decision) reads it through `viewWithoutAttempt`, so the two can never drift apart.
*/
function rolledBackRecord(record) {
	const { attempt, ...rest } = record;
	const before = attempt.logBefore;
	return {
		...rest,
		seats: withRemovedCardsOutOfDecks({
			seats: before.seats,
			removedFromCampaign: record.removedFromCampaign
		}).seats,
		shared: before.shared,
		hidden: before.hidden,
		removedFromCampaign: record.removedFromCampaign,
		position: before.position,
		rng: before.rng
	};
}
var CampaignService = class {
	storage;
	#campaignDeps;
	#contentOf;
	#packOf;
	#heroPacksOf;
	#installedPacks;
	#engineDeps;
	#now;
	#newId;
	#definitionOf;
	#games;
	/**
	* The finished game's replay, once per save (issue #448): Aftermath folds again for every answer it sends, and
	* replaying a whole game from its first command each time left a phone on a black screen for seconds. A
	* `SavedGame` here is a snapshot of a finished game: a caller that dispatches more commands takes a new `save()`.
	*/
	#replays = /* @__PURE__ */ new WeakMap();
	constructor(options) {
		this.storage = options.storage;
		const campaignDeps = options.campaignDeps;
		this.#campaignDeps = typeof campaignDeps === "function" ? campaignDeps : () => campaignDeps;
		this.#contentOf = (campaignId) => CAMPAIGN_RECORDS[campaignId] ?? options.contentOf?.(campaignId);
		this.#packOf = options.packOf ?? (() => void 0);
		this.#heroPacksOf = options.heroPacksOf ?? (() => []);
		this.#installedPacks = options.installedPacks ?? (() => []);
		const deps = options.engineDeps;
		this.#engineDeps = typeof deps === "function" ? deps : () => deps;
		this.#now = options.now ?? Date.now;
		this.#newId = options.newId ?? (() => `campaign-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
		this.#definitionOf = options.definitionOf ?? campaignDefinitionOf;
		this.#games = options.games;
	}
	/** Marks the record's in-progress attempt game(s) abandoned. A storage failure leaves them active (harmless). */
	async #retireAttemptGames(record) {
		const games = this.#games;
		if (!games || !record.attempt) return true;
		try {
			for (const save of activeAttemptGamesOf(record, await games.list())) await games.retire(save.id);
			return true;
		} catch {
			return false;
		}
	}
	/**
	* The definition a run plays by: the one in the pack content a pack campaign's run carries (`CampaignRecord.pack`)
	* before anything installed, so updating or removing the pack never changes a run in progress; otherwise the build's own.
	*/
	definitionFor(record) {
		const definition = (record.pack ? embeddedDefinitionOf(record.pack, record.campaignId) : void 0) ?? this.#definitionOf(record.campaignId);
		if (!definition) throw new Error(`this build has no campaign definition for "${record.campaignId}"`);
		return definition;
	}
	/** Signs the roster: a fresh log positioned on the first issue, stored. Nothing is composed yet. */
	async start(input) {
		const content = this.#contentOf(input.campaignId);
		const definition = this.#definitionOf(input.campaignId);
		const pack = CAMPAIGN_RECORDS[input.campaignId] ? void 0 : this.#packOf(input.campaignId);
		if (!content || !definition) throw new Error(`campaign "${input.campaignId}" is not playable in this build`);
		const ownIds = new Set((pack?.packs ?? []).map((runtime) => runtime.id));
		const heroPacks = this.#heroPacksOf(input.seats).filter((runtime) => !ownIds.has(runtime.id));
		const balanced = input.campaignId === "gmw" ? input.balanced : void 0;
		const modes = { campaign: {
			campaignId: definition.campaignId,
			...input.expertCampaign ? { expertCampaign: true } : {},
			...balanced ? { balanced: true } : {}
		} };
		const log = createCampaignLog(definition, {
			id: this.#newId(),
			seats: input.seats.map((seat, index) => ({
				seatNumber: index + 1,
				identityCardId: seat.identityCardId,
				deck: {
					identityCardId: seat.deck.identityCardId,
					aspects: seat.deck.aspects,
					cards: seat.deck.cards
				}
			})),
			modes,
			...balanced ? { hiddenFields: gmwBalancedHiddenFields({
				enabled: true,
				toggles: balanced.toggles
			}) } : {},
			poolVersion: input.poolVersion,
			seed: input.seed
		});
		const at = this.#now();
		const record = {
			...log,
			recordSchema: 1,
			name: content.name,
			box: content.boxCode,
			createdAt: at,
			updatedAt: at,
			...input.tableRules ? { tableRules: input.tableRules } : {},
			...pack ? { pack } : {},
			...heroPacks.length > 0 ? { heroPacks } : {}
		};
		const stored = await this.storage.create(record);
		if (pack) rememberRunPack(pack, input.campaignId);
		setOpenRunPacks(runPacksOf(stored));
		return stored;
	}
	/**
	* The stored run, with any card RRG 1.8 p. 29 removed already out of its seats' decks. The runner drops removed
	* cards itself after every game; this covers a run saved before it did, so the deck screen never asks a player
	* to take one out by hand. It is written back the next time the record is.
	*/
	async load(id) {
		const record = await this.storage.load(id);
		if (record?.pack) rememberRunPack(record.pack, record.campaignId);
		if (record) setOpenRunPacks(runPacksOf(record));
		return record ? withRemovedCardsOutOfDecks(record) : null;
	}
	/**
	* The card pool a run's choices draw from: the build's, with the pack content the run carries (its campaign's and its
	* heroes', `runPacksOf`) swapped in (`poolWithRunPacks`): the run's own copies win over an installed version, and a
	* removed pack's cards are still there for a run that needs them.
	*/
	#depsFor(record) {
		const base = this.#campaignDeps();
		const packs = runPacksOf(record);
		if (packs.length === 0) return base;
		const pool = Array.isArray(base.pool) ? base.pool : Object.values(base.pool);
		return {
			...base,
			pool: poolWithRunPacks(pool, packs, packsClashingWithRun(this.#installedPacks(), packs))
		};
	}
	/**
	* Composes the next issue (its between-games setup instructions), answering choices from `answers`. Returns the
	* next unanswered choice without writing anything, or stores the composed record (`record.attempt` set). A record
	* that already holds a composed attempt is returned as-is: composing is idempotent from the caller's side.
	*/
	async compose(record, answers = []) {
		if (record.attempt) return {
			kind: "done",
			record
		};
		const definition = this.definitionFor(record);
		const modes = {
			...record.modes,
			...record.issueModes
		};
		const result = resolveBetweenGames(definition, record, this.#depsFor(record), modes, answers);
		if (result.kind === "pending") return result;
		return {
			kind: "done",
			record: await this.#put(record, result.value)
		};
	}
	/**
	* The conditional forward write: stores `next` only if the run is still the revision `base` was read at, in one storage
	* transaction (`CampaignStorage.putIfRevision`). A write derived from an earlier read (a deck edit's first write) uses this so
	* it can never overwrite a newer one, an abandon included. `ok` carries the record as stored (its revision advanced); a
	* `conflict` carries the run as it is now (null: gone), and nothing was written.
	*/
	async putIfUnchanged(base, next) {
		return this.storage.putIfRevision({
			...next,
			updatedAt: this.#now()
		}, tokenOf(base));
	}
	/**
	* Puts `before` back only if the stored run is still exactly what `applied` wrote: a compare-and-set on the REVISION (the
	* storage advances it on every write, status changes and rollbacks included), so a superseded operation's compensation can
	* never overwrite a newer update, a status-only update, or a write sharing its timestamp. The comparison and the write are one
	* storage transaction. Answers whether it restored; `false` is a conflict (the newer record is left as it is) that the caller
	* reports as a compensation error. `applied` is the record the step's write returned (its revision is what is compared).
	*/
	async restoreIfUnchanged(before, applied) {
		return (await this.storage.putIfRevision(before, tokenOf(applied))).status === "ok";
	}
	/**
	* Throws away a composed-but-unplayed attempt so the issue can be composed again — the Briefing's "change my
	* answer" and the deck-edit round trip. Restores the snapshot the attempt was composed from, so a `random` draw
	* re-runs from the same RNG state and reproduces itself.
	*/
	async discardAttempt(record) {
		if (!record.attempt) return record;
		return this.#put(record, this.#rolledBack(record), { composedAgain: true });
	}
	/** The log of `record` as it stood before its composed attempt (the snapshot the attempt was composed from); pure. */
	#rolledBack(record) {
		return rolledBackRecord(record);
	}
	/**
	* What composing the next issue would ask, read-only: the next unanswered choice, or null when the issue composes without
	* one. Nothing is written and `record` is not touched: a composed attempt is looked past in memory (as `discardAttempt`
	* would roll it back), and the answers and RNG the stored record holds stay as they are. A screen that only wants to know
	* what the next question is (the Cover's Market button) uses this, never `compose` / `discardAttempt`.
	*/
	async previewNextChoice(record) {
		const base = record.attempt ? this.#rolledBack(record) : record;
		const definition = this.definitionFor(base);
		const modes = {
			...base.modes,
			...base.issueModes
		};
		const result = resolveBetweenGames(definition, base, this.#depsFor(base), modes, []);
		return result.kind === "pending" ? result.choice : null;
	}
	/**
	* Throws away a composed-but-unplayed issue that still deals a card removed from the campaign (RRG 1.8 p. 29) — one
	* composed before removals left decks on their own, which would otherwise put a spent Setup card back into play —
	* so the Briefing composes it again from the cleaned decks. Any other record comes back as it is.
	*/
	async discardStaleAttempt(record) {
		const seats = record.attempt?.input.seats;
		if (!seats) return record;
		const gone = removedCardIdsOf(record.removedFromCampaign);
		return seats.some((seat) => [...seat.deck, ...seat.grantedCardIds].some((cardId) => gone.has(cardId))) ? this.discardAttempt(record) : record;
	}
	/** The `SessionConfig` that starts the composed issue through the ordinary host path. */
	launchConfig(record) {
		const config = withEasierStart(campaignLaunchConfig(this.definitionFor(record), record), record);
		const packs = runPacksOf(record);
		const withPacks = packs.length > 0 ? {
			...config,
			packs
		} : config;
		return record.tableRules ? {
			...withPacks,
			tableRules: record.tableRules
		} : withPacks;
	}
	/**
	* Switches Apocalypse's easier start on or off for the composed issue (the Briefing's toggle; off by default). Refused
	* unless the composed issue offers it (Apocalypse, standard mode), so a stale tap changes nothing. Stored on the
	* record for this node only, kept through a deck edit and dropped when the game is folded.
	*/
	async setEasierStart(record, on) {
		const attempt = record.attempt;
		if (!attempt) throw new Error("compose the issue before choosing its start");
		if (!easierStartBriefingOf(record, campaignLaunchConfig(this.definitionFor(record), record))) throw new Error(`issue "${attempt.nodeId}" does not offer an easier start`);
		if (easierStartIsOn(record) === on) return record;
		const { easierStartNodeId: _off, ...rest } = record;
		const next = {
			...rest,
			...on ? { easierStartNodeId: attempt.nodeId } : {},
			updatedAt: this.#now()
		};
		return this.storage.put(next);
	}
	/**
	* Sets the modes the composed issue is played under (the Briefing's choice) and throws the attempt away, so the Briefing
	* composes it again under them: a mode can change what the issue's setup instructions do.
	*/
	async setIssueModes(record, modes) {
		const { issueModes: _old, ...rest } = await this.discardAttempt(record);
		const next = {
			...rest,
			...Object.keys(modes).length > 0 ? { issueModes: modes } : {},
			updatedAt: this.#now()
		};
		return this.storage.put(next);
	}
	/**
	* Folds a finished game back into the campaign. The events are replayed from the save's own baseline and command
	* log (`EngineHost.save()`), never from what the Board happened to animate, so a game resumed after a refresh
	* folds exactly like one played start to finish.
	*/
	async fold(record, saved, answers = [], gameId = null, adjusted = false) {
		let replayed = this.#replays.get(saved);
		if (!replayed) {
			const result = applyCommands(saved.initialState, saved.commands, this.#engineDeps());
			if (!result.ok) throw new Error(`the finished game no longer replays: ${result.error.message}`);
			replayed = {
				state: result.state,
				events: [...enteredPlayAtSetup(saved.initialState), ...result.events]
			};
			this.#replays.set(saved, replayed);
		}
		return this.foldState(record, replayed.state, replayed.events, answers, gameId, adjusted);
	}
	/** `fold` for a caller that already has the final state and the whole event stream. */
	async foldState(record, finalState, events, answers = [], gameId = null, adjusted = false) {
		const result = campaignPostGameFold(this.definitionFor(record), record, finalState, events, {
			at: this.#now(),
			gameId
		}, this.#depsFor(record), this.#engineDeps(), answers);
		if (result.kind === "pending") return result;
		return {
			kind: "done",
			record: await this.#put(record, result.value, { adjusted })
		};
	}
	/**
	* The stored campaign a campaign game belongs to: the most recently played active record of that box whose
	* composed attempt is that node. `CampaignGameInput` carries the box's id and the node, not the log's own id,
	* so this is how Game over (or a resumed game) finds its way back.
	*/
	async recordForGame(input) {
		for (const summary of await this.storage.list()) {
			if (summary.status !== "active" || summary.campaignId !== input.campaignId) continue;
			const record = await this.storage.load(summary.id);
			if (record?.attempt?.nodeId === input.nodeId) return record;
		}
		return null;
	}
	/**
	* Between issues a seat may change aspects and deck contents, never the identity (MC10 p. 3). The caller has
	* already validated `deck` with `campaign-deck-edit-model.ts`; this refuses only what would corrupt the log — an
	* identity change, or editing while an issue is composed (discard the attempt first, so its snapshot is not stale).
	* A reward the edit took out of the list is marked left out (`reconcileRewards`; MC45 p. 24, "They may include"), so
	* the log never names a granted copy the deck does not hold.
	*/
	async setSeatDeck(record, seatNumber, deck) {
		if (record.attempt) throw new Error("discard the composed issue before editing a deck");
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		if (!seat) throw new Error(`campaign ${record.id} has no seat ${seatNumber}`);
		if (deck.identityCardId !== seat.identityCardId) throw new Error("a campaign identity is locked (MC10 p. 3)");
		const clash = this.#packVersionClash(record, deck);
		if (clash) throw new Error(t("campaign.deck.packVersionClash", clash));
		return this.#put(record, {
			...record,
			seats: record.seats.map((candidate) => candidate.seatNumber === seatNumber ? {
				...candidate,
				deck: {
					identityCardId: deck.identityCardId,
					aspects: deck.aspects,
					cards: deck.cards
				},
				grants: reconcileRewards(deck, candidate.grants)
			} : candidate)
		});
	}
	/**
	* Puts a reward the seat chose into its deck, or leaves it out, for the games to come (MC45 p. 24: "They may
	* include 1 copy of that card in their deck for the rest of the campaign"; owner decision, 2026-10-08). The grant
	* stays in the log either way. Refused while an issue is composed, as `setSeatDeck` is.
	*/
	async setSeatRewardIncluded(record, seatNumber, cardId, included) {
		if (record.attempt) throw new Error("discard the composed issue before editing a deck");
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		if (!seat) throw new Error(`campaign ${record.id} has no seat ${seatNumber}`);
		const edit = setRewardIncluded(seat.deck, seat.grants, cardId, included);
		if (edit.grants === seat.grants) return record;
		return this.#put(record, {
			...record,
			seats: record.seats.map((candidate) => candidate.seatNumber === seatNumber ? {
				...candidate,
				deck: edit.deck,
				grants: edit.grants
			} : candidate)
		});
	}
	/**
	* "Start over": the run is kept on the shelf as abandoned, never deleted; its game in progress is retired too. The status is
	* written FIRST (one atomic storage write), and only then are the games retired, best effort: a failure of the status write
	* retires nothing, and a failure of the retire leaves an abandoned run whose stray game can be retired by
	* `retireAbandonedGames`, never an active run with a retired game. Answers whether every game was retired.
	*/
	async abandon(id) {
		const record = await this.storage.load(id);
		await this.storage.setStatus(id, "abandoned");
		return { gamesRetired: record ? await this.retireAbandonedGames(record) : true };
	}
	/** Retires the in-progress attempt games of an abandoned run: idempotent, and the retry of an `abandon` whose retire failed. */
	async retireAbandonedGames(record) {
		return this.#retireAttemptGames(record);
	}
	/** Whether this seat has opted into MC27 p. 6's optional Expert Campaign deck freeze. */
	isDeckFreezeOptedIn(record, seatNumber) {
		return (record.deckFreezeOptIns ?? []).includes(seatNumber);
	}
	/** Records the seat's one-way choice to freeze (MC27 p. 6 never describes an "un-freeze"). Idempotent. */
	async optIntoDeckFreeze(record, seatNumber) {
		if (this.isDeckFreezeOptedIn(record, seatNumber)) return record;
		const next = {
			...record,
			deckFreezeOptIns: [...record.deckFreezeOptIns ?? [], seatNumber],
			updatedAt: this.#now()
		};
		return this.storage.put(next);
	}
	/**
	* One-shot migration for a run saved before the freeze opt-in moved off `localStorage`
	* (`deck-freeze-choice.ts`'s file header): folds in any seat's legacy key this record's own storage doesn't
	* already have recorded, then clears each migrated key so it is never re-read. A record with nothing to migrate
	* (a fresh run, or one already migrated) is returned unchanged and writes nothing.
	*/
	async migrateLegacyDeckFreezeOptIn(record, options = {}) {
		const toMigrate = record.seats.map((seat) => seat.seatNumber).filter((seatNumber) => !this.isDeckFreezeOptedIn(record, seatNumber) && legacyDeckFreezeOptIn(record.id, seatNumber));
		if (toMigrate.length === 0) return record;
		const next = {
			...record,
			deckFreezeOptIns: [...record.deckFreezeOptIns ?? [], ...toMigrate],
			updatedAt: this.#now()
		};
		await this.storage.put(next);
		if (!options.keepLegacy) for (const seatNumber of toMigrate) clearLegacyDeckFreezeOptIn(record.id, seatNumber);
		return next;
	}
	/**
	* What opening a deck edit changes in the run, as ONE write (so it is atomic: it happens whole or not at all): a composed attempt is thrown
	* away (`discardAttempt`) and any seat's legacy freeze opt-in is folded into the record (`migrateLegacyDeckFreezeOptIn`), both in the same
	* `storage.put`. The legacy keys are left for the caller to clear once its hand-over is committed (`clearMigratedLegacyDeckFreezeOptIns`).
	* A run with nothing to discard or migrate comes back as it is and writes nothing.
	*/
	async beginDeckEdit(record) {
		const toMigrate = record.seats.map((seat) => seat.seatNumber).filter((seatNumber) => !this.isDeckFreezeOptedIn(record, seatNumber) && legacyDeckFreezeOptIn(record.id, seatNumber));
		if (!record.attempt && toMigrate.length === 0) {
			const stored = await this.load(record.id);
			if (!stored || !sameToken(tokenOf(stored), tokenOf(record))) throw new Error("the run changed before the deck edit began; nothing was written");
			return {
				record,
				wrote: false
			};
		}
		const withOptIns = toMigrate.length > 0 ? {
			...record,
			deckFreezeOptIns: [...record.deckFreezeOptIns ?? [], ...toMigrate]
		} : record;
		const next = record.attempt ? this.#nextRecord(withOptIns, this.#rolledBack(withOptIns), { composedAgain: true }) : {
			...withOptIns,
			updatedAt: this.#now()
		};
		const outcome = await this.putIfUnchanged(record, next);
		if (outcome.status === "conflict") throw new Error("the run changed while the deck edit was beginning; nothing was written");
		return {
			record: outcome.record,
			wrote: true
		};
	}
	/**
	* Puts back the legacy key of every seat that `after` records as opted in but `before` did not (a `beginDeckEdit` undone): the compensation
	* of the migration, so a preference that lived only in the legacy key is never lost to a rollback. Idempotent.
	*/
	restoreLegacyDeckFreezeOptIns(before, after) {
		for (const seatNumber of after.deckFreezeOptIns ?? []) if (!(before.deckFreezeOptIns ?? []).includes(seatNumber)) writeLegacyDeckFreezeOptIn(before.id, seatNumber);
	}
	/** Clears the legacy keys of every seat the run itself now records as opted in (idempotent): the second half of a `keepLegacy` migration. */
	clearMigratedLegacyDeckFreezeOptIns(record) {
		for (const seatNumber of record.deckFreezeOptIns ?? []) clearLegacyDeckFreezeOptIn(record.id, seatNumber);
	}
	/**
	* A pack this deck would copy into the run that needs a pack the run already keeps at another version (#978): the
	* run's copy stays as it was signed, so the two were never checked together and a game could break. Returns the
	* names and versions for the refusal, or null when the deck adds nothing or everything it adds fits the run's copies.
	*/
	#packVersionClash(record, deckOrPack, wantedNow, runPacks = runPacksOf(record)) {
		const carried = new Map(runPacks.map((pack) => [pack.id, pack]));
		const wanted = wantedNow ?? ("identityCardId" in deckOrPack ? this.#heroPacksOf([{ deck: deckOrPack }]) : []);
		const byId = new Map(wanted.map((pack) => [pack.id, pack]));
		const clashing = packsClashingWithRun(wanted, runPacks);
		const candidates = "identityCardId" in deckOrPack ? wanted : [deckOrPack];
		for (const pack of candidates) {
			if (carried.has(pack.id) || !clashing.has(pack.id)) continue;
			for (const queue = [pack], seen = /* @__PURE__ */ new Set(); queue.length > 0;) {
				const next = queue.shift();
				for (const id of next.requires) {
					const kept = carried.get(id);
					const now = byId.get(id);
					if (kept && now && kept.version !== now.version) return {
						pack: pack.name,
						needs: kept.name,
						kept: kept.version,
						wanted: now.version
					};
					if (now && !seen.has(id)) {
						seen.add(id);
						queue.push(now);
					}
				}
			}
		}
		return null;
	}
	/**
	* The packs a run carries for its seats after a write (#978): the ones it had, plus the installed pack of any custom
	* card a seat's deck now holds that the run doesn't carry yet (a deck edit or a reward with a card from a pack
	* installed after signing). Copied in once, as at signing, so the next game has it and a later update or removal of
	* that pack never changes the run.
	*/
	#heroPacksAfter(previous, log) {
		const had = heroPacksCarriedBy(log) ?? previous.heroPacks ?? [];
		const carried = new Set(runPacksOf({
			...previous.pack ? { pack: previous.pack } : {},
			heroPacks: had
		}).map((p) => p.id));
		const wanted = this.#heroPacksOf(log.seats.map((seat) => ({ deck: {
			...seat.deck,
			cards: [...seat.deck.cards, ...(seat.grants ?? []).map((grant) => ({
				cardId: grant.cardId,
				quantity: 1
			}))]
		} })));
		const added = wanted.filter((pack) => !carried.has(pack.id));
		if (added.length === 0) return had;
		const runPacks = runPacksOf({
			...previous.pack ? { pack: previous.pack } : {},
			heroPacks: had
		});
		const clashing = packsClashingWithRun(wanted, runPacks);
		const bad = added.find((pack) => clashing.has(pack.id));
		if (bad) {
			const clash = this.#packVersionClash(previous, bad, wanted, runPacks);
			throw new Error(clash ? t("campaign.deck.packVersionClash", clash) : `pack "${bad.id}" clashes with this run`);
		}
		const heroPacks = [...had, ...added];
		setOpenRunPacks(runPacksOf({
			...previous.pack ? { pack: previous.pack } : {},
			heroPacks
		}));
		return heroPacks;
	}
	/**
	* `composedAgain`: the easier start rides along when the new log still holds that node's composed issue, or when no
	* issue was composed on either side (a deck edit); a fold (an attempt before, none after) drops it, so a retry of the
	* node starts with it off. A discarded attempt is composed again, so it passes the flag to keep it.
	*/
	async #put(previous, log, options = {}) {
		return this.storage.put(this.#nextRecord(previous, log, options));
	}
	/** The record `#put` writes for `log` over `previous`, built and not written (a conditional write builds it the same way). */
	#nextRecord(previous, log, options = {}) {
		const keepEasierStart = previous.easierStartNodeId !== void 0 && (options.composedAgain === true || log.attempt?.nodeId === previous.easierStartNodeId || !log.attempt && !previous.attempt);
		const keepIssueModes = options.composedAgain === true || log.attempt !== void 0 || !previous.attempt;
		const { easierStartNodeId: _stale, issueModes: _staleModes, ...bare } = log;
		const heroPacks = this.#heroPacksAfter(previous, bare);
		return {
			...bare,
			recordSchema: previous.recordSchema,
			name: previous.name,
			box: previous.box,
			createdAt: previous.createdAt,
			updatedAt: this.#now(),
			...previous.deckFreezeOptIns ? { deckFreezeOptIns: previous.deckFreezeOptIns } : {},
			...previous.tableRules ? { tableRules: previous.tableRules } : {},
			...previous.pack ? { pack: previous.pack } : {},
			...heroPacks.length > 0 ? { heroPacks } : {},
			...keepEasierStart ? { easierStartNodeId: previous.easierStartNodeId } : {},
			...previous.adjusted === true || options.adjusted === true ? { adjusted: true } : {},
			...keepIssueModes && previous.issueModes ? { issueModes: previous.issueModes } : {}
		};
	}
};
// src/engine/precon-edit-repair.ts
var RepairingDeckStorage = class {
	#inner;
	#repair;
	#repaired = null;
	constructor(inner, repair) {
		this.#inner = inner;
		this.#repair = repair;
	}
	put(deck) {
		return this.#inner.put(deck);
	}
	get(id) {
		return this.#inner.get(id);
	}
	remove(id) {
		return this.#inner.remove(id);
	}
	async list() {
		this.#repaired ??= this.#repairAll().catch((error) => {
			this.#repaired = null;
			throw error;
		});
		await this.#repaired;
		return this.#inner.list();
	}
	async #repairAll() {
		for (const deck of await this.#inner.list()) {
			const repaired = this.#repair(deck);
			if (repaired === deck) continue;
			if (repaired) await this.#inner.put(repaired);
			await this.#inner.remove(deck.id);
		}
	}
};
// src/view/not-ready-cards.ts
/**
* Cards of a not-ready pack (`NOT_READY_PACK_CODES`) kept out of the deck builder's card pool and out of deck import.
* Option A (hide every card). To go back to option B (the cards show in the builder and import, only their heroes
* are gated: `identityOptions` and `verdictOf`), set `HIDE_NOT_READY_CARDS` to false; nothing else changes.
*/
/** True when `card` should not be offered to a player building or importing a deck. */
var hiddenNotReadyCard = (card) => isNotReadyCard(card);
// src/view/pool-query.ts
var FIELD_ALIASES = {
	o: "cost",
	cost: "cost",
	t: "type",
	type: "type",
	rp: "physical",
	physical: "physical",
	rm: "mental",
	mental: "mental",
	re: "energy",
	energy: "energy",
	rw: "wild",
	wild: "wild",
	k: "trait",
	trait: "trait",
	traits: "trait",
	kw: "keyword",
	keyword: "keyword",
	x: "text",
	text: "text",
	v: "flavor",
	flavor: "flavor",
	f: "aspect",
	aspect: "aspect",
	e: "pack",
	pack: "pack",
	y: "cycle",
	cycle: "cycle",
	wave: "cycle",
	u: "unique",
	unique: "unique",
	atk: "atk",
	thw: "thw",
	h: "hp",
	hp: "hp"
};
/** Fields whose values are numbers: these compare, the rest match words. */
var NUMERIC = /* @__PURE__ */ new Set([
	"cost",
	"physical",
	"mental",
	"energy",
	"wild",
	"atk",
	"thw",
	"hp"
]);
var TERM = /^([a-z]+)(>=|<=|:|=|!|>|<)(.*)$/i;
/** Splits on spaces outside double quotes; a quote pair is dropped and keeps its spaces. */
function tokensOf(text) {
	const out = [];
	let current = "";
	let quoted = false;
	for (const ch of text) if (ch === "\"") quoted = !quoted;
	else if (/\s/.test(ch) && !quoted) {
		if (current) out.push(current);
		current = "";
	} else current += ch;
	if (current) out.push(current);
	return out;
}
function parsePoolQuery(text) {
	const free = [];
	const clauses = [];
	for (const token of tokensOf(text)) {
		const term = TERM.exec(token);
		const field = term ? FIELD_ALIASES[term[1].toLowerCase()] : void 0;
		const raw = term?.[3]?.trim() ?? "";
		if (!term || !field || raw === "") {
			free.push(token);
			continue;
		}
		const op = term[2] === "=" ? ":" : term[2];
		const values = raw.toLowerCase().split("|").map((v) => v.trim()).filter(Boolean);
		if ((op === ">" || op === "<" || op === ">=" || op === "<=") && (!NUMERIC.has(field) || values.length !== 1)) {
			free.push(token);
			continue;
		}
		clauses.push({
			field,
			op,
			values
		});
	}
	return {
		text: free.join(" "),
		clauses
	};
}
/** Lowercase, accents and periods dropped, "_" and "-" read as spaces: "S.H.I.E.L.D." is "shield". */
var norm = (text) => text.replace(/\./g, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[_-]/g, " ").toLowerCase();
var iconsOf = (card) => "producesIcons" in card && card.producesIcons ? card.producesIcons : "resourceIcons" in card && card.resourceIcons ? card.resourceIcons : {};
var numberOf = (value) => typeof value === "number" ? value : null;
/** A card's number for `field`, or null when it prints none (a resource's cost, an event's attack, an "X"). */
function numericOf(card, field) {
	switch (field) {
		case "cost": return "cost" in card && !("specialCost" in card && card.specialCost) ? numberOf(card.cost) : null;
		case "physical":
		case "mental":
		case "energy":
		case "wild": return iconsOf(card)[field] ?? 0;
		case "atk": return "atk" in card ? numberOf(card.atk) : null;
		case "thw": return "thw" in card ? numberOf(card.thw) : null;
		case "hp": return "hp" in card ? numberOf(card.hp) : null;
		default: return null;
	}
}
/** A card's words for `field`; a value matches when one of them contains it. */
function wordsOf(card, field, packs) {
	switch (field) {
		case "type": return [card.type.replace(/_/g, " ")];
		case "trait": return "traits" in card ? card.traits : [];
		case "keyword": return "keywords" in card ? card.keywords.map((k) => k.name === "teamUp" ? "team up" : k.name) : [];
		case "text": {
			const text = "text" in card ? card.text : void 0;
			return [typeof text === "string" ? text : text?.current ?? ""];
		}
		case "flavor": return "flavor" in card && typeof card.flavor === "string" ? [card.flavor] : [];
		case "aspect": {
			const aspect = "aspect" in card && typeof card.aspect === "string" ? card.aspect : "";
			return [aspect.startsWith("hero:") ? "hero" : aspect];
		}
		case "pack": {
			const pack = packs.find((p) => p.code === card.setCode);
			return [card.setCode, ...pack ? [pack.name] : []];
		}
		case "cycle": {
			const pack = packs.find((p) => p.code === card.setCode);
			return [card.cycleId, ...pack ? [pack.cycleName] : []];
		}
		default: return [];
	}
}
function valueHolds(card, clause, value, packs) {
	const { field, op } = clause;
	if (field === "unique") {
		const wanted = ![
			"0",
			"false",
			"no",
			"n"
		].includes(value);
		return card.unique === wanted;
	}
	if (NUMERIC.has(field)) {
		const target = Number(value);
		if (!Number.isFinite(target)) return false;
		const have = numericOf(card, field);
		if (have === null) return false;
		if (op === ">") return have > target;
		if (op === "<") return have < target;
		if (op === ">=") return have >= target;
		if (op === "<=") return have <= target;
		return have === target;
	}
	const wanted = norm(value);
	return wordsOf(card, field, packs).some((word) => norm(word).includes(wanted));
}
/** Whether `card` meets every clause. */
function matchesClauses(card, clauses, packs) {
	return clauses.every((clause) => {
		const any = clause.values.some((value) => valueHolds(card, clause, value, packs));
		return clause.op === "!" ? !any : any;
	});
}
/** A card's resource icons: what it gives when spent (a resource card's own icons count). */
var resourceIconsOf = (card) => "producesIcons" in card && card.producesIcons ? card.producesIcons : "resourceIcons" in card && card.resourceIcons ? card.resourceIcons : {};
/** Best search match first, so a typed name lands on top; with no search typed that is alphabetical by name. */
var DEFAULT_POOL_SORT = {
	primary: "match",
	secondary: null
};
var cardsOf = (pool) => Array.isArray(pool) ? pool : Object.values(pool);
/**
* Every hero identity in the pool, for the "pick an identity" step, sorted by name. A progressing identity (Ironheart's
* three cards) is one hero: only the version a deck names, the first, is listed (issue #260). A hero from a not-ready
* pack (`NOT_READY_PACK_CODES`) is left out.
*/
function identityOptions(pool) {
	return cardsOf(pool).filter((card) => card.type === "hero_identity").filter((card) => !isNotReadyCard(card)).filter((card) => !card.progressingIdentity || card.progressingIdentity.versions[0] === card.id).slice().sort((a, b) => a.name.localeCompare(b.name));
}
/** How many aspects `identity` requires the deck to choose (RRG default 1; `IdentityDeckbuilding.aspectCount` overrides it). */
function aspectCountFor(identity) {
	const n = identity.deckbuilding?.aspectCount;
	return Number.isInteger(n) && n >= 1 ? n : 1;
}
/**
* A new deck for `identity`, starting from its identity set (the engine's `requiredIdentitySet`).
*
* Every deck for that hero must hold those cards at their exact quantities, so the builder
* puts them in rather than making the player add each signature card by hand; it used to start
* empty, opening on a wall of "is missing" problems. No aspect is chosen yet, so the deck stays
* illegal until the player picks one and fills out the rest.
*/
function newDeck(identity, pool, id, poolVersion, now) {
	return {
		id: deckId(id),
		name: `${identity.name} (new deck)`,
		identityCardId: identity.id,
		aspects: [],
		cards: requiredIdentitySet(identity, pool),
		poolVersion,
		source: {
			kind: "userBuilt",
			createdAt: now
		},
		updatedAt: now
	};
}
/**
* Stamps `deck.updatedAt` (W9, docs/phase4-screen-gaps.md §3 "Recently changed") — called at every point a deck is
* actually persisted (the builder's Save, an import, a duplicate), never on every in-progress edit: `BuilderState`
* holds a `Deck` the player is still shaping, and stamping it on every keystroke would make "recently changed" mean
* "currently open in the builder" rather than "saved". `now` is supplied by the caller for the same testability
* reason `newDeck` already takes it, rather than this module reading a clock.
*/
function touch(deck, now) {
	return {
		...deck,
		updatedAt: now
	};
}
/** "Deck (copy)", "Deck (copy 2)", "Deck (copy 3)": the next copy's name, never "Deck (copy) (copy)". */
function copyNameOf(name, existingNames = []) {
	const parsed = /^(.*?)\s*\(copy(?: (\d+))?\)\s*$/.exec(name);
	const base = parsed ? parsed[1] : name;
	const taken = new Set(existingNames.map((existing) => existing.trim().toLowerCase()));
	let n = parsed ? Number(parsed[2] ?? 1) + 1 : 1;
	for (;;) {
		const candidate = n === 1 ? `${base} (copy)` : `${base} (copy ${n})`;
		if (!taken.has(candidate.toLowerCase())) return candidate;
		n += 1;
	}
}
/**
* "Duplicate" (W9): a new, independently-editable copy of `deck` — same identity, aspects and cards, a fresh id and
* a name that says so. Always comes back `userBuilt`: duplicating a precon (never itself stored — `preconDecks`
* derives it fresh every time) or an imported deck both produce a deck the player now owns and edits directly, not
* a second copy still claiming to be that precon or that MarvelCDB import.
*/
function duplicateDeck(deck, id, now, existingNames = []) {
	return {
		id: deckId(id),
		name: copyNameOf(deck.name, existingNames),
		identityCardId: deck.identityCardId,
		aspects: deck.aspects,
		cards: deck.cards,
		poolVersion: deck.poolVersion,
		source: {
			kind: "userBuilt",
			createdAt: now
		},
		updatedAt: now
	};
}
/** What a text search reads on a card besides its name: subtitle, traits, type ("event") and rules text. */
var searchWordsOf = (card) => [
	..."subtitle" in card && card.subtitle ? [card.subtitle] : [],
	..."traits" in card ? card.traits : [],
	card.type.replace(/_/g, " "),
	..."text" in card && card.text ? [rulesTextOf(card.text)] : []
];
/** A card's current rules text, as plain words: "[thwart]" reads "thwart", "S.H.I.E.L.D._Agent" reads "S.H.I.E.L.D. Agent". */
function rulesTextOf(text) {
	return (typeof text === "string" ? text : text?.current ?? "").replace(/[[\]]/g, " ").replace(/_/g, " ");
}
/** The search's words: whitespace-separated, lowercased; a card must match every one of them. */
function searchTermsOf(text) {
	return (text ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
}
var textMatch = (card, text) => queryScoreOf(text, {
	primary: [card.name],
	secondary: searchWordsOf(card)
}) !== null;
var matchesFilter = (card, filter, packs) => {
	if (filter.type && card.type !== filter.type) return false;
	if (filter.text && !textMatch(card, filter.text)) return false;
	if (filter.clauses?.length && !matchesClauses(card, filter.clauses, packs)) return false;
	if (typeof filter.cost === "number") {
		const cost = "specialCost" in card && card.specialCost ? Infinity : costOf(card);
		if (filter.cost >= 5 ? !(cost >= 5 && cost !== Infinity) : cost !== filter.cost) return false;
	}
	if (filter.resource && !((resourceIconsOf(card)[filter.resource] ?? 0) > 0)) return false;
	if (filter.trait && !("traits" in card && card.traits.includes(filter.trait))) return false;
	if ("cost" in card && typeof filter.maxCost === "number" && card.cost > filter.maxCost) return false;
	if (filter.packCodes?.length && !filter.packCodes.includes(card.setCode)) return false;
	if (filter.cycleIds?.length && !filter.cycleIds.includes(card.cycleId)) return false;
	if (filter.aspect) {
		const aspect = "aspect" in card ? card.aspect : null;
		if (filter.aspect === "identity" ? !aspect?.startsWith("hero:") : aspect !== filter.aspect) return false;
	}
	if (filter.hideHero || filter.hideBasic) {
		const aspect = "aspect" in card ? card.aspect : null;
		if (filter.hideHero && aspect?.startsWith("hero:")) return false;
		if (filter.hideBasic && aspect === "basic") return false;
	}
	return true;
};
/**
* Cards a player could add to a deck for `identity`, narrowed further by `filter`: the engine's per-card reading of
* the deck rules (`cardOfferedToDeck`, the same predicates `validateDeck` uses), so an identity's own off-aspect rule
* (Cable's player side schemes, Gamora's events) and every "never a deck card" case (Linked, separate-deck, campaign
* and scenario cards, other heroes' Team-Up) follow it with no client-side copy of the rule. `validateDeck` is still
* what judges the deck that results.
*/
function browsablePool(pool, identity, chosenAspects, filter = {}, sort = DEFAULT_POOL_SORT, packs = [], held = /* @__PURE__ */ new Set(), relevance) {
	return listedPool(pool, (card) => held.has(card.id) || !hiddenNotReadyCard(card) && cardOfferedToDeck(card, identity, chosenAspects).offered, filter, sort, packs, held, relevance);
}
/**
* What a search turns up that the deck cannot hold: player aspect cards of an aspect the deck did not choose (a Justice
* deck's search for an Aggression card), so the card is never taken for missing. Listed after the legal matches, marked,
* and not addable. The caller asks only while the search has text.
*/
function outsideAspectMatches(pool, identity, chosenAspects, filter, sort = DEFAULT_POOL_SORT, packs = [], relevance) {
	const outside = /* @__PURE__ */ new Map();
	const listed = listedPool(pool, (card) => {
		if (hiddenNotReadyCard(card)) return false;
		const aspect = aspectOutsideDeck(card, identity, chosenAspects);
		if (aspect) outside.set(card.id, aspect);
		return aspect !== null;
	}, filter, sort, packs, /* @__PURE__ */ new Set(), relevance);
	return new Map(listed.map((card) => [card, outside.get(card.id)]));
}
/** The pool narrowed to what `keep` lets in and `filter` matches, one row per reprint, sorted. */
function listedPool(pool, keep, filter, sort, packs, held, relevance) {
	if (filter.text) {
		const query = parsePoolQuery(filter.text);
		filter = {
			...filter,
			text: query.text,
			clauses: [...filter.clauses ?? [], ...query.clauses]
		};
	}
	const filtered = cardsOf(pool).filter(keep).filter((card) => matchesFilter(card, filter, packs));
	const seen = /* @__PURE__ */ new Map();
	for (const card of filtered) {
		const key = reprintKeyOf(card);
		const have = seen.get(key);
		if (!have || held.has(card.id) && !held.has(have.id)) seen.set(key, card);
	}
	return sortPool([...seen.values()], sort, packs, relevance ?? nameMatchRelevance([...seen.values()], filter.text));
}
/** The subtitle `fitText` dropped from a pool title drawn as `shownTitle`, for the line below; null when it still shows. */
function subtitleCutFrom(card, shownTitle) {
	return "subtitle" in card && card.subtitle && !shownTitle.includes(card.subtitle) ? card.subtitle : null;
}
/**
* The legal list followed by the other aspects' matches, one row per card: an outside match whose id, or whose reprint (same
* title, type, aspect and cost), is already in `legal` is not appended again. `browsablePool` keeps a card the deck holds
* even after a change of aspect made it illegal, so the same card can come up in both lists; it stays once, as the legal
* list's (the held printing, whose "-" removes what is in the deck), and is marked as outside so adding more is refused.
*/
function foldOutsideAspects(legal, outside) {
	const byKey = new Map(legal.map((card) => [reprintKeyOf(card), card]));
	const ids = new Set(legal.map((card) => card.id));
	const aspects = /* @__PURE__ */ new Map();
	const extra = [];
	for (const [card, aspect] of outside) {
		const id = card.id;
		const twin = ids.has(id) ? legal.find((c) => c.id === card.id) : byKey.get(reprintKeyOf(card));
		if (twin) {
			aspects.set(twin.id, aspect);
			continue;
		}
		if (aspects.has(id)) continue;
		ids.add(id);
		byKey.set(reprintKeyOf(card), card);
		aspects.set(id, aspect);
		extra.push(card);
	}
	return {
		cards: extra.length === 0 ? legal : [...legal, ...extra],
		aspects
	};
}
/** Printings of one card share this: the title and subtitle, and what would make a player choose between them. */
function reprintKeyOf(card) {
	const aspect = "aspect" in card ? card.aspect : null;
	return [
		uniqueLabel(card),
		card.type,
		aspect,
		costOf(card)
	].join("|");
}
/** With no ranked search to go by, a text search's relevance is whether a card's name matches every word (1) or not (0). */
function nameMatchRelevance(cards, text) {
	if (searchTermsOf(text).length === 0) return /* @__PURE__ */ new Map();
	const nameMatches = (card) => queryScoreOf(text ?? "", { primary: [card.name] }) !== null;
	return new Map(cards.map((card) => [card.id, nameMatches(card) ? 1 : 0]));
}
var costOf = (card) => "cost" in card && typeof card.cost === "number" ? card.cost : Infinity;
/** A hero's own cards ("hero:<id>") first, then the four aspects, then pool, then basic. */
var ASPECT_ORDER = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool",
	"basic"
];
function aspectRank(card) {
	const aspect = "aspect" in card && typeof card.aspect === "string" ? card.aspect : null;
	if (aspect?.startsWith("hero:")) return 0;
	const at = aspect === null ? -1 : ASPECT_ORDER.indexOf(aspect);
	return at === -1 ? ASPECT_ORDER.length + 1 : at + 1;
}
var typeLabelOf = (card) => card.type.replace(/_/g, " ");
/** `a - b`, but 0 when they are equal: two costless cards (Infinity each) tie rather than compare NaN. */
var byNumber = (a, b) => a === b ? 0 : a - b;
/** How two cards compare on one key, 0 for a tie. */
function compareBy(key, packOrder, relevance) {
	switch (key) {
		case "match": return (a, b) => (relevance.get(b.id) ?? 0) - (relevance.get(a.id) ?? 0);
		case "name": return (a, b) => uniqueLabel(a).localeCompare(uniqueLabel(b));
		case "cost": return (a, b) => byNumber(costOf(a), costOf(b));
		case "type": return (a, b) => typeLabelOf(a).localeCompare(typeLabelOf(b));
		case "aspect": return (a, b) => byNumber(aspectRank(a), aspectRank(b));
		case "pack": {
			const rank = (card) => packOrder.get(card.setCode) ?? Infinity;
			return (a, b) => byNumber(rank(a), rank(b)) || a.setCode.localeCompare(b.setCode) || a.collectorNumber.localeCompare(b.collectorNumber, void 0, { numeric: true });
		}
	}
}
/**
* `cards` in `sort` order: the primary key, then the secondary, always ending ties by name. `cost` puts a card with no
* printed cost last; `type` is alphabetical by type; `aspect` is the hero's own cards, then aggression, justice,
* leadership, protection, pool and basic; `pack` is release order (`packs`' own order; a pack it doesn't list sorts
* after every listed one), then collector number compared numerically ("2" before "10", "12a" after "12"); `match` is
* `relevance` by card id, highest first. A bare key is that key alone.
*/
function sortPool(cards, sort, packs, relevance = /* @__PURE__ */ new Map()) {
	const { primary, secondary } = typeof sort === "string" ? {
		primary: sort,
		secondary: null
	} : sort;
	const packOrder = new Map(packs.map((p, i) => [p.code, i]));
	const comparers = [
		primary,
		...secondary && secondary !== primary ? [secondary] : [],
		"name"
	].map((key) => compareBy(key, packOrder, relevance));
	return cards.slice().sort((a, b) => {
		for (const compare of comparers) {
			const order = compare(a, b);
			if (order !== 0) return order;
		}
		return 0;
	});
}
/**
* The cycles and packs the filter steppers can land on: only those with at least one browsable card under the
* *other* filters (so stepping never lands on an empty list), packs narrowed to the chosen cycle, both in release order.
*/
function packFilterChoices(pool, identity, chosenAspects, filter, packs) {
	const { packCodes: _p, cycleIds: _c, ...rest } = filter;
	const present = new Set(browsablePool(pool, identity, chosenAspects, rest, DEFAULT_POOL_SORT, packs).map((c) => c.setCode));
	const have = packs.filter((p) => present.has(p.code));
	const cycles = [];
	for (const p of have) if (!cycles.some((c) => c.id === p.cycleId)) cycles.push({
		id: p.cycleId,
		name: p.cycleName
	});
	return {
		cycles,
		packs: have.filter((p) => !filter.cycleIds?.length || filter.cycleIds.includes(p.cycleId)).map((p) => ({
			id: p.code,
			name: p.name,
			group: p.cycleName
		}))
	};
}
/** What a pool row's few words say about why a card is listed, or null when it is an ordinary choice. */
function poolRowNote(card, identity, chosenAspects) {
	const offered = cardOfferedToDeck(card, identity, chosenAspects);
	if (!offered.offered) return "not allowed in this deck";
	if (offered.via === "allowance") {
		const bySlot = identity.deckbuilding?.offAspectAllowance?.anyTrait === void 0;
		return `${identity.name}: ${bySlot ? "any aspect" : "other aspect"}`;
	}
	if (offered.via === "package") return `${identity.name}: other aspect`;
	return null;
}
/** A card type as a word in `lang` ("ally" / "aliado"), lower case as the pool's type lines write it. */
function typeWordOf(type, lang) {
	const key = type === "ally" || type === "event" || type === "upgrade" || type === "support" || type === "resource" ? `cardType.${type}` : type === "player_side_scheme" ? "cardType.sideScheme" : null;
	return key ? t(key, void 0, lang).toLocaleLowerCase(lang) : type.replace(/_/g, " ");
}
/** "event · cost 3", or "event · 3 per player" for a per player cost, in the card language ("evento · coste 3"). */
function poolTypeLine(card, lang = artLanguageNow()) {
	const type = typeWordOf(card.type, lang);
	const perPlayer = perPlayerCostOf(null, card);
	if (perPlayer) return t("deckBuilder.typeLinePerPlayer", {
		type,
		rate: perPlayer.rate
	}, lang);
	const cost = "cost" in card && typeof card.cost === "number" ? String(card.cost) : "—";
	return t("deckBuilder.typeLineCost", {
		type,
		cost
	}, lang);
}
/** Steps `current` through [null (= all), ...choices] by `dir`, wrapping; an unknown `current` counts as all. */
function stepChoice(choices, current, dir) {
	const ids = [null, ...choices.map((c) => c.id)];
	return ids[(Math.max(0, ids.indexOf(current ?? null)) + dir + ids.length) % ids.length] ?? null;
}
/**
* The traits the quick Trait stepper can land on: every trait some browsable card has under the *other* filters (so
* stepping never lands on an empty list), alphabetical.
*/
function traitFilterChoices(pool, identity, chosenAspects, filter, packs) {
	const { trait: _t, ...rest } = filter;
	const traits = /* @__PURE__ */ new Set();
	for (const card of browsablePool(pool, identity, chosenAspects, rest, DEFAULT_POOL_SORT, packs)) if ("traits" in card) for (const trait of card.traits) traits.add(trait);
	return [...traits].sort((a, b) => a.localeCompare(b)).map((trait) => ({
		id: trait,
		name: traitLabelOf(trait)
	}));
}
/** A trait as a player reads it: "S.H.I.E.L.D._Agent" is "S.H.I.E.L.D. Agent". */
var traitLabelOf = (trait) => trait.replace(/_/g, " ");
/**
* `filter` with new waves. Empty `cycleIds` is every wave. Picked packs are kept even when no chosen wave holds them
* (PR #980 review): the two narrow together, so the pool may come up empty, but nothing the player picked is dropped
* behind their back, and the pack picker still lists those packs ticked so they can be unticked.
*/
function withCycles(filter, cycleIds) {
	return {
		...filter,
		cycleIds: cycleIds.length ? cycleIds : null
	};
}
/** The one pack or wave a ◂ ▸ stepper steps from: the single one chosen, else none (= all). */
var singleChoiceOf = (ids) => ids?.length === 1 ? ids[0] : null;
/**
* The pack or wave button's words (issue #977): `all` with nothing chosen, the name of a single choice, else
* `several` (given the count). A choice the pool no longer lists still counts, so an empty pool says why.
*/
function pickSummaryOf(chosen, names, all, several) {
	if (!chosen?.length) return all;
	if (chosen.length === 1) return names.get(chosen[0]) ?? chosen[0];
	return several(chosen.length);
}
/** `chosen` with `id` switched: added at the end when off, removed when on. */
function togglePick(chosen, id) {
	const now = chosen ?? [];
	return now.includes(id) ? now.filter((other) => other !== id) : [...now, id];
}
function withQuantity(cards, cardId, delta) {
	const existing = cards.find((c) => c.cardId === cardId);
	const next = Math.max(0, (existing?.quantity ?? 0) + delta);
	const withoutIt = cards.filter((c) => c.cardId !== cardId);
	return next > 0 ? [...withoutIt, {
		cardId,
		quantity: next
	}] : withoutIt;
}
/** Adds one copy of `cardId` to the deck (a fresh line at quantity 1 if it isn't in the deck yet). */
function addCard(deck, cardId) {
	return {
		...deck,
		cards: withQuantity(deck.cards, cardId, 1)
	};
}
/** Removes one copy; the line disappears once its quantity reaches 0. */
function removeCard(deck, cardId) {
	return {
		...deck,
		cards: withQuantity(deck.cards, cardId, -1)
	};
}
function setAspects(deck, aspects) {
	return {
		...deck,
		aspects
	};
}
function setName(deck, name) {
	return {
		...deck,
		name
	};
}
/** Live legality, exactly as the Decks screen and `createGame` see it — never a client-side approximation. */
function legalityOf(deck, pool) {
	return validateDeck(deck, pool);
}
/**
* "Clear" (W1, docs/phase4-screen-gaps.md §3): drops every added card, back to just the identity's own signature
* set — the same starting point `newDeck` gives a brand new deck. Keeps everything else about the deck (id, name,
* chosen aspects, source) untouched; only `cards` resets, so a player who cleared by mistake hasn't also lost their
* aspect pick or had the deck treated as a different one.
*/
function resetToIdentitySet(deck, identity, pool) {
	return {
		...deck,
		cards: requiredIdentitySet(identity, pool)
	};
}
/**
* "Preconstructed" (W1): resets `aspects` and `cards` to this identity's own precon, when one exists in `starterDecks`
* — null otherwise (an identity with no published precon, so the button has nothing to reset to and a caller should
* disable it with that reason rather than call this). Keeps the deck's own id/name/source: this replaces what the
* deck holds, it doesn't hand back a different deck.
*/
function resetToPrecon(deck, identity, starterDecks) {
	const starter = starterDecks.find((s) => s.identityCardId === identity.id);
	if (!starter) return null;
	return {
		...deck,
		aspects: [...starter.aspects],
		cards: starter.cards.map(({ cardId: id, quantity }) => ({
			cardId: id,
			quantity
		}))
	};
}
/** Every published precon for `identity`, in `starterDecks` order: Captain Marvel has two (Leadership, Aggression). */
function preconsFor(identity, starterDecks) {
	return starterDecks.filter((s) => s.identityCardId === identity.id);
}
/**
* New deck's "Start from" step: `starter` null is an empty deck (the identity's own signature set, `newDeck`), else
* the player's own copy of that precon — its aspects and cards under a fresh id and the precon's name, `userBuilt`,
* so saving it never touches the precon (issue #217).
*/
function startingDeckOf(identity, starter, pool, id, poolVersion, now) {
	const deck = newDeck(identity, pool, id, poolVersion, now);
	if (!starter) return deck;
	return {
		...deck,
		name: copyNameOf(starter.name),
		aspects: [...starter.aspects],
		cards: starter.cards.map(({ cardId, quantity }) => ({
			cardId,
			quantity
		}))
	};
}
/**
* What the builder edits when it is handed `deck` (issue #217). A precon is never edited in place: it is derived
* fresh from its `StarterDeck` every load, keyed and seated by its starter id, so a saved "edit" kept the precon's id
* and source, and seats, Decks and the seat list all went on reading the published list under it. The builder
* instead edits the player's own copy (`duplicateDeck`: a fresh id, `userBuilt`, "(copy)" in its name). Any other
* deck is edited as it is.
*/
function editableDeckOf(deck, id, now) {
	return deck.source.kind === "precon" ? duplicateDeck(deck, id, now) : deck;
}
/** Two card lists hold the same cards, whatever their order. */
function sameCards(a, b) {
	const count = (cards) => {
		const counts = /* @__PURE__ */ new Map();
		for (const { cardId, quantity } of cards) counts.set(cardId, (counts.get(cardId) ?? 0) + quantity);
		return counts;
	};
	const left = count(a);
	const right = count(b);
	return left.size === right.size && [...left].every(([cardId, quantity]) => right.get(cardId) === quantity);
}
/** True when the deck the builder holds differs from `saved` in anything a Save would write (name, aspects, cards). */
function hasUnsavedChanges(deck, saved) {
	if (!saved) return true;
	return deck.name !== saved.name || deck.aspects.length !== saved.aspects.length || deck.aspects.some((aspect, at) => saved.aspects[at] !== aspect) || !sameCards(deck.cards, saved.cards);
}
/**
* Repairs a deck stored by the builder before issue #217's fix: a precon "edit" saved under the precon's own id and
* `precon` source. One identical to its precon (same name, aspects and cards) was never really edited and is dropped
* (`null`); any other becomes the player's own deck under `id`, `userBuilt`, keeping the cards it was saved with
* (seats read the published precon instead, so those edits were never played). A deck with any other source comes
* back unchanged.
*/
function repairedStoredDeck(deck, precon, id, now) {
	if (deck.source.kind !== "precon") return deck;
	if (precon && !hasUnsavedChanges(deck, precon)) return null;
	const createdAt = deck.updatedAt ?? now;
	return {
		...deck,
		id: deckId(id),
		name: precon && deck.name === precon.name ? copyNameOf(deck.name) : deck.name,
		source: {
			kind: "userBuilt",
			createdAt
		},
		updatedAt: createdAt
	};
}
/** The aspects selectable in the picker, in a stable order. */
var SELECTABLE_ASPECTS = CHOOSABLE_ASPECTS;
/**
* Why `rules` refuse adding (`+1`) or removing (`-1`) one copy of a card, or null when they allow it: a function built
* once per deck, since a draw asks it for every visible + and −. The identity set is read once; a copy-limit verdict
* runs `validateDeck` once per card asked about, then is kept.
*/
function deckRuleRefusals(deck, identity, pool, rules) {
	const setCounts = rules.signature === "free" ? /* @__PURE__ */ new Map() : new Map(requiredIdentitySet(identity, pool).map((line) => [line.cardId, line.quantity]));
	const held = (cardId) => deck.cards.find((line) => line.cardId === cardId)?.quantity ?? 0;
	const limitBroken = (validation, cardId) => validation.ok ? [] : validation.problems.filter((p) => (p.code === "copy_limit" || p.code === "unique_match") && p.cardIds.includes(cardId)).map((p) => p.message);
	let before = null;
	const addRefusals = /* @__PURE__ */ new Map();
	return (cardId, step) => {
		const setCount = setCounts.get(cardId);
		if (setCount !== void 0 && (step === 1 ? held(cardId) >= setCount : held(cardId) <= setCount)) return "Signature cards stay at their set's count (Settings › Gameplay › Signature cards).";
		if (step === -1 || !rules.copyLimits) return null;
		if (!addRefusals.has(cardId)) {
			before ??= validateDeck(deck, pool);
			const was = limitBroken(before, cardId);
			const fresh = limitBroken(validateDeck(addCard(deck, cardId), pool), cardId).find((m) => !was.includes(m));
			addRefusals.set(cardId, fresh ?? null);
		}
		return addRefusals.get(cardId) ?? null;
	};
}
/** One step's refusal (`deckRuleRefusals` for a single question). */
function deckRuleRefusal(deck, identity, pool, cardId, step, rules) {
	return deckRuleRefusals(deck, identity, pool, rules)(cardId, step);
}
// src/engine/worker-host.ts
/**
* The `EngineHost` the game uses: the engine on its own thread.
*
* Why a worker at all (PLAN.md Phase 4): `legalActions` took 184 ms at the 95th
* percentile in the 4-player Ultron game, about 11 frames at 60 fps. Copying
* the state across costs about 0.4 ms without the card pool, which travels once.
* The main thread stays free, so tweens keep running while a command is applied.
*/
var WorkerEngineHost = class {
	#worker;
	#listeners = /* @__PURE__ */ new Set();
	#pending = /* @__PURE__ */ new Map();
	#nextId = 1;
	#cardPool = null;
	/** The newest version published. A late reply for an older one is dropped. */
	#version = -1;
	#gameBegun = null;
	constructor(factory) {
		this.#worker = factory();
		this.#worker.addEventListener("message", this.#onMessage);
		this.#worker.addEventListener("error", this.#onError);
	}
	start(config) {
		return this.#begin({
			kind: "start",
			id: this.#id(),
			config: withLoadedPacks(config)
		});
	}
	resume(gameId) {
		return this.#begin({
			kind: "resume",
			id: this.#id(),
			gameId
		});
	}
	async dispatch(command) {
		const response = await this.#request({
			kind: "dispatch",
			id: this.#id(),
			command
		});
		if (response.kind !== "dispatched") throw new Error(`unexpected reply ${response.kind}`);
		if (!response.result.ok) return {
			ok: false,
			error: response.result.error
		};
		const update = this.#hydrate(response.result.snapshot);
		this.#publish(update);
		return {
			ok: true,
			update
		};
	}
	async rewindTo(commandCount, options) {
		const response = await this.#request({
			kind: "rewindTo",
			id: this.#id(),
			commandCount,
			...options ? { options } : {}
		});
		if (response.kind !== "rewound") throw new Error(`unexpected reply ${response.kind}`);
		const update = this.#hydrate(response.snapshot);
		this.#version = update.version - 1;
		this.#publish(update);
		return update;
	}
	async legalActions(playerId) {
		const response = await this.#request({
			kind: "legalActions",
			id: this.#id(),
			playerId
		});
		if (response.kind !== "legalActions") throw new Error(`unexpected reply ${response.kind}`);
		return response.actions;
	}
	async judgePayment(playerId, payment) {
		const response = await this.#request({
			kind: "judgePayment",
			id: this.#id(),
			playerId,
			payment
		});
		if (response.kind !== "paymentJudged") throw new Error(`unexpected reply ${response.kind}`);
		return response.judged;
	}
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	async save() {
		const response = await this.#request({
			kind: "save",
			id: this.#id()
		});
		if (response.kind !== "save") throw new Error(`unexpected reply ${response.kind}`);
		if (!this.#cardPool) throw new Error("the engine session has not been started");
		return {
			initialState: {
				...response.save.initialState,
				cardPool: this.#cardPool
			},
			commands: response.save.commands
		};
	}
	async latestSave() {
		const response = await this.#request({
			kind: "latestSave",
			id: this.#id()
		});
		if (response.kind !== "latestSave") throw new Error(`unexpected reply ${response.kind}`);
		return response.meta;
	}
	async activeSaves() {
		const response = await this.#request({
			kind: "activeSaves",
			id: this.#id()
		});
		if (response.kind !== "activeSaves") throw new Error(`unexpected reply ${response.kind}`);
		return response.saves;
	}
	async retireSave(gameId) {
		const response = await this.#request({
			kind: "retireSave",
			id: this.#id(),
			gameId
		});
		if (response.kind !== "retired") throw new Error(`unexpected reply ${response.kind}`);
	}
	async recordRoomPlay(gameId, roomPlay) {
		const response = await this.#request({
			kind: "recordRoomPlay",
			id: this.#id(),
			gameId,
			roomPlay
		});
		if (response.kind !== "roomPlayRecorded") throw new Error(`unexpected reply ${response.kind}`);
	}
	async listSaves() {
		const response = await this.#request({
			kind: "listSaves",
			id: this.#id()
		});
		if (response.kind !== "listSaves") throw new Error(`unexpected reply ${response.kind}`);
		return response.saves;
	}
	async backfillSummaries(ids) {
		const response = await this.#request({
			kind: "backfillSummaries",
			id: this.#id(),
			...ids ? { ids } : {}
		});
		if (response.kind !== "backfilled") throw new Error(`unexpected reply ${response.kind}`);
		return response.written;
	}
	/** Hands the worker a port to post the Discord presence summary to (it computes it where the state already is). */
	attachPresencePort(port) {
		this.#worker.postMessage({
			kind: "presencePort",
			id: 0,
			port
		}, [port]);
	}
	/** Hands the worker a port to stream the game to the live-room worker over (`live/live-room-protocol.ts`). */
	attachLivePort(port) {
		this.#worker.postMessage({
			kind: "livePort",
			id: 0,
			port
		}, [port]);
	}
	/** Called with the setup of each game this host starts or resumes (the live stream spawns its worker for a watchable one). */
	onGameBegun(listener) {
		this.#gameBegun = listener;
	}
	dispose() {
		this.#worker.removeEventListener("message", this.#onMessage);
		this.#worker.removeEventListener("error", this.#onError);
		for (const { reject } of this.#pending.values()) reject(/* @__PURE__ */ new Error("the engine host was disposed"));
		this.#pending.clear();
		this.#listeners.clear();
		this.#worker.terminate();
	}
	/** Starting and resuming both answer `started`: a new card pool and a game from version 0 or N. */
	async #begin(request) {
		const response = await this.#request(request);
		if (response.kind !== "started") throw new Error(`unexpected reply ${response.kind}`);
		this.#cardPool = response.cardPool;
		this.#gameBegun?.(response.snapshot.config);
		this.#version = -1;
		const update = this.#hydrate(response.snapshot);
		this.#publish(update);
		return update;
	}
	#id() {
		return this.#nextId++;
	}
	#request(request) {
		return new Promise((resolve, reject) => {
			this.#pending.set(request.id, {
				resolve,
				reject
			});
			this.#worker.postMessage(request);
		});
	}
	#onMessage = (event) => {
		const response = event.data;
		if (response.kind === "saved") {
			notifySaveDataChanged(response.reason);
			return;
		}
		if (response.kind === "remoteDispatched") {
			if (this.#cardPool) this.#publish({
				...this.#hydrate(response.snapshot),
				remote: response.command
			});
			return;
		}
		const pending = this.#pending.get(response.id);
		if (!pending) return;
		this.#pending.delete(response.id);
		if (response.kind === "failed") pending.reject(response.code ? new SetupError({
			code: response.code,
			message: response.message,
			command: null,
			...response.illegalDecks ? { illegalDecks: response.illegalDecks } : {}
		}) : new Error(response.message));
		else pending.resolve(response);
	};
	#onError = (event) => {
		const error = new Error(event.message || "the engine worker failed");
		for (const { reject } of this.#pending.values()) reject(error);
		this.#pending.clear();
	};
	#hydrate(snapshot) {
		if (!this.#cardPool) throw new Error("the engine session has not been started");
		const pool = this.#cardPool;
		return {
			version: snapshot.version,
			state: {
				...snapshot.state,
				cardPool: this.#cardPool
			},
			events: snapshot.events,
			legal: snapshot.legal,
			record: snapshot.record,
			saveError: snapshot.saveError,
			config: snapshot.config,
			...snapshot.gameId !== void 0 ? { gameId: snapshot.gameId } : {},
			...snapshot.adjusted ? { adjusted: snapshot.adjusted } : {},
			...snapshot.history ? { history: snapshot.history } : {},
			...snapshot.trail ? { trail: snapshot.trail } : {},
			...snapshot.villainPhase ? { villainPhase: {
				startCommand: snapshot.villainPhase.startCommand,
				before: {
					...snapshot.villainPhase.before,
					cardPool: pool
				},
				commands: snapshot.villainPhase.commands.map((command) => ({
					events: command.events,
					states: command.states.map(({ at, state }) => ({
						at,
						state: {
							...state,
							cardPool: pool
						}
					})),
					after: {
						...command.after,
						cardPool: pool
					}
				}))
			} } : {},
			...snapshot.states ? { states: snapshot.states.map(({ at, state }) => ({
				at,
				state: {
					...state,
					cardPool: pool
				}
			})) } : {}
		};
	}
	/** Drops an update the store has already moved past (an out-of-order reply). */
	#publish(update) {
		if (update.version < this.#version) return;
		this.#version = update.version;
		for (const listener of [...this.#listeners]) listener(update);
	}
};
// src/engine/create-host.ts
function createEngineHost() {
	const name = engineWorkerName(currentPlayPlatform(detectPlatform()));
	return new WorkerEngineHost(() => new Worker(new URL(
		/* @vite-ignore */
		"/assets/engine.worker-B_j0vU9l.js",
		"" + import.meta.url
	), {
		type: "module",
		name
	}));
}
// src/engine/idb-campaign-storage.ts
var DB_NAME$1 = "mc-campaigns";
var DB_VERSION$1 = 1;
var STORE$1 = "campaigns";
function settle$1(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function committed$1(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		transaction.onabort = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
var IdbCampaignStorage = class {
	#factory;
	#db = null;
	/** `factory` is injectable so a test can hand in a fresh fake database per case, as the other storages do. */
	constructor(factory = indexedDB) {
		this.#factory = factory;
	}
	async create(record) {
		const transaction = (await this.#open()).transaction(STORE$1, "readwrite");
		const done = committed$1(transaction);
		const stored = stampedWrite(record, null);
		transaction.objectStore(STORE$1).add(stored);
		await done;
		notifySaveDataChanged("campaign");
		return stored;
	}
	async put(record) {
		const transaction = (await this.#open()).transaction(STORE$1, "readwrite");
		const done = committed$1(transaction);
		const store = transaction.objectStore(STORE$1);
		const current = await settle$1(store.get(record.id));
		const stored = stampedWrite(record, current);
		store.put(stored);
		await done;
		notifySaveDataChanged("campaign");
		return stored;
	}
	async putIfRevision(record, expected) {
		const transaction = (await this.#open()).transaction(STORE$1, "readwrite");
		const done = committed$1(transaction);
		const store = transaction.objectStore(STORE$1);
		const current = await settle$1(store.get(record.id));
		if (!current || !sameToken(tokenOf(current), expected)) {
			await done;
			return {
				status: "conflict",
				current: current ?? null
			};
		}
		const stored = stampedWrite(record, current);
		store.put(stored);
		await done;
		notifySaveDataChanged("campaign");
		return {
			status: "ok",
			record: stored
		};
	}
	async load(id) {
		const transaction = (await this.#open()).transaction(STORE$1, "readonly");
		const done = committed$1(transaction);
		const found = await settle$1(transaction.objectStore(STORE$1).get(id));
		await done;
		return found ?? null;
	}
	async list() {
		const transaction = (await this.#open()).transaction(STORE$1, "readonly");
		const done = committed$1(transaction);
		const all = await settle$1(transaction.objectStore(STORE$1).getAll());
		await done;
		return all.sort((a, b) => b.updatedAt - a.updatedAt).map(summaryOf);
	}
	async setStatus(id, status) {
		const transaction = (await this.#open()).transaction(STORE$1, "readwrite");
		const done = committed$1(transaction);
		const store = transaction.objectStore(STORE$1);
		const record = await settle$1(store.get(id));
		if (record) store.put(stampedWrite({
			...record,
			status
		}, record));
		await done;
		notifySaveDataChanged("campaign");
	}
	#open() {
		this.#db ??= new Promise((resolve, reject) => {
			const request = this.#factory.open(DB_NAME$1, DB_VERSION$1);
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains(STORE$1)) db.createObjectStore(STORE$1, { keyPath: "id" });
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("could not open the campaigns database"));
		});
		return this.#db;
	}
};
// src/engine/deck-storage.ts
/**
* The in-memory store. Values pass through `structuredClone` on the way in
* and out, exactly as IndexedDB does, so a test can't pass by accident on a
* shared reference the real storage would never hand back.
*/
var MemoryDeckStorage = class {
	#decks = /* @__PURE__ */ new Map();
	async put(deck) {
		this.#decks.set(deck.id, structuredClone(deck));
	}
	async get(id) {
		const found = this.#decks.get(id);
		return found ? structuredClone(found) : null;
	}
	async list() {
		return structuredClone([...this.#decks.values()]);
	}
	async remove(id) {
		this.#decks.delete(id);
	}
};
// src/engine/idb-deck-storage.ts
var DB_NAME = "mc-decks";
var DB_VERSION = 1;
var STORE = "decks";
function settle(request) {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("IndexedDB request failed"));
	});
}
function committed(transaction) {
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		transaction.onabort = () => reject(transaction.error ?? /* @__PURE__ */ new Error("IndexedDB transaction aborted"));
	});
}
var IdbDeckStorage = class {
	#factory;
	#db = null;
	/** `factory` is injectable so a test can hand in a fresh fake database per case, as `IdbGameStorage` does. */
	constructor(factory = indexedDB) {
		this.#factory = factory;
	}
	async put(deck) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		transaction.objectStore(STORE).put(deck);
		await done;
		notifySaveDataChanged("deck");
	}
	async get(id) {
		const transaction = (await this.#open()).transaction(STORE, "readonly");
		const done = committed(transaction);
		const found = await settle(transaction.objectStore(STORE).get(id));
		await done;
		return found ?? null;
	}
	async list() {
		const transaction = (await this.#open()).transaction(STORE, "readonly");
		const done = committed(transaction);
		const all = await settle(transaction.objectStore(STORE).getAll());
		await done;
		return all;
	}
	async remove(id) {
		const transaction = (await this.#open()).transaction(STORE, "readwrite");
		const done = committed(transaction);
		transaction.objectStore(STORE).delete(id);
		await done;
		notifySaveDataChanged("deck");
	}
	#open() {
		this.#db ??= new Promise((resolve, reject) => {
			const request = this.#factory.open(DB_NAME, DB_VERSION);
			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error ?? /* @__PURE__ */ new Error("could not open the decks database"));
		});
		return this.#db;
	}
};
// src/art/house-rule-art.ts
/**
* The trait house rules a game carries (`SessionConfig.packs`), by pack id and embedded version: the rules it was set
* up with. Only an installed pack at exactly this version shows its faces (`art-source.ts`), since the traits the game
* plays with are this version's; another version's picture could print other traits.
*/
function houseRuleFacesOf(config) {
	return (config?.packs ?? []).filter((pack) => (pack.houseRule?.traitAdditions?.length ?? 0) > 0).map((pack) => ({
		id: pack.id,
		version: pack.version ?? ""
	}));
}
/**
* Decides when a game's house-rule faces show: only while a game screen is up (a setup deal or the Board; a hand-off
* overlaps two, so it counts them), for the current game's config. `apply` is called only when the answer changes.
*/
var HouseRuleArtGate = class {
	apply;
	#screens = 0;
	#config = null;
	#key = "";
	constructor(apply) {
		this.apply = apply;
	}
	/** The current game's config (null with no game): call it on every store update. */
	setConfig(config) {
		this.#config = config;
		this.#refresh();
	}
	enter() {
		this.#screens += 1;
		this.#refresh();
	}
	leave() {
		this.#screens = Math.max(0, this.#screens - 1);
		this.#refresh();
	}
	#refresh() {
		const rules = this.#screens > 0 ? houseRuleFacesOf(this.#config) : [];
		const key = rules.map((rule) => `${rule.id}@${rule.version}`).join(",");
		if (key === this.#key) return;
		this.#key = key;
		this.apply(rules);
	}
};
// src/settings-store.ts
/**
* The persisted form of `Settings`: one `mc-settings` record in `localStorage`, so the save-data export/import
* (`save-data/`, which carries every `mc-*` entry) moves it with no per-feature code.
*
* The record holds only what the player explicitly changed. `reducedMotion` and `textResolution` default from the
* device (`defaultSettings`), so a field the player never touched is left out and keeps following whatever device
* reads the record; storing the first device's default would freeze it. Parsing is tolerant in the same way as
* `guide/guide-prefs.ts`: unknown fields are ignored, a missing or wrong-typed field falls back to its default, a
* corrupt record is no record, and a newer `version` is read best-effort.
*/
var SETTINGS_KEY = "mc-settings";
var BOOLEAN_FIELDS = [
	"reducedMotion",
	"largeCardText",
	"darkMode",
	"customUnlocked",
	"sound",
	"musicShuffle",
	"confirmBeforeEndTurn",
	"deckCopyLimits",
	"showPreconDecks",
	"allowExtraModularSets",
	"allowManualAdjust",
	"notOfferedNotices",
	"deckCountsHero",
	"deckCountsEncounter",
	"deckBoostAverage",
	"sameNameHeroAllyConflict",
	"holdEncounterCards",
	"flipEncounterCards",
	"villainDockTable",
	"hoverHeroCard",
	"hoverVillainCard",
	"largeSchemes",
	"schemeStack",
	"ultronDroneArt",
	"fadedCampaignArt",
	"promoArtOn",
	"powerSavingAdjust",
	"nintendoLayout",
	"inputGlyphs",
	"discordPresence",
	"liveWatch"
];
function parseSettingsOverrides(raw) {
	if (raw === null) return {};
	let record;
	try {
		record = JSON.parse(raw);
	} catch {
		return {};
	}
	if (typeof record !== "object" || record === null || Array.isArray(record)) return {};
	const source = record;
	const out = {};
	for (const field of BOOLEAN_FIELDS) {
		const value = source[field];
		if (typeof value === "boolean") out[field] = value;
	}
	const placement = CUSTOM_PLACEMENT_VALUES.find((value) => value === source["customPlacement"]);
	if (placement !== void 0) out.customPlacement = placement;
	const heroArtValue = HERO_ART_VALUES.find((value) => value === source["heroArt"]);
	if (heroArtValue !== void 0) out.heroArt = heroArtValue;
	const promoArt = source["promoArt"];
	if (Array.isArray(promoArt)) out.promoArt = promoArt.filter((id) => typeof id === "string");
	const autoAdvance = source["villainAutoAdvance"];
	const autoAdvanceValue = VILLAIN_AUTO_ADVANCE_VALUES.find((value) => value === autoAdvance);
	if (autoAdvanceValue !== void 0) out.villainAutoAdvance = autoAdvanceValue;
	const beatSpeed = source["villainBeatSpeed"];
	const beatSpeedValue = VILLAIN_BEAT_SPEED_VALUES.find((value) => value === beatSpeed);
	if (beatSpeedValue !== void 0) out.villainBeatSpeed = beatSpeedValue;
	const flipSpeedValue = FLIP_ENCOUNTER_SPEED_VALUES.find((value) => value === source["flipEncounterSpeed"]);
	if (flipSpeedValue !== void 0) out.flipEncounterSpeed = flipSpeedValue;
	const hoverScaleValue = CARD_HOVER_SCALE_VALUES.find((value) => value === source["cardHoverScale"]);
	if (hoverScaleValue !== void 0) out.cardHoverScale = hoverScaleValue;
	const fanBackground = SCHEME_FAN_BACKGROUND_VALUES.find((value) => value === source["schemeFanBackground"]);
	if (fanBackground !== void 0) out.schemeFanBackground = fanBackground;
	const meterStyle = THREAT_METER_STYLE_VALUES.find((value) => value === source["threatMeterStyle"]);
	if (meterStyle !== void 0) out.threatMeterStyle = meterStyle;
	const playAreaOrderValue = PLAY_AREA_ORDER_VALUES.find((value) => value === source["playAreaOrder"]);
	if (playAreaOrderValue !== void 0) out.playAreaOrder = playAreaOrderValue;
	const cardSizeValue = CARD_SIZE_VALUES.find((value) => value === source["cardSize"]);
	if (cardSizeValue !== void 0) out.cardSize = cardSizeValue;
	const inspectCardValue = INSPECT_CARD_VALUES.find((value) => value === source["inspectCard"]);
	if (inspectCardValue !== void 0) out.inspectCard = inspectCardValue;
	const fadeColorValue = CAMPAIGN_FADE_COLOR_VALUES.find((value) => value === source["campaignFadeColor"]);
	if (fadeColorValue !== void 0) out.campaignFadeColor = fadeColorValue;
	const tokenMotionValue = FIRST_PLAYER_TOKEN_MOTION_VALUES.find((value) => value === source["firstPlayerTokenMotion"]);
	if (tokenMotionValue !== void 0) out.firstPlayerTokenMotion = tokenMotionValue;
	const popupTimeValue = ACHIEVEMENT_POPUP_TIME_VALUES.find((value) => value === source["achievementPopupTime"]);
	if (popupTimeValue !== void 0) out.achievementPopupTime = popupTimeValue;
	const popupPlaceValue = ACHIEVEMENT_POPUP_PLACE_VALUES.find((value) => value === source["achievementPopupPlace"]);
	if (popupPlaceValue !== void 0) out.achievementPopupPlace = popupPlaceValue;
	const popupSizeValue = ACHIEVEMENT_POPUP_SIZE_VALUES.find((value) => value === source["achievementPopupSize"]);
	if (popupSizeValue !== void 0) out.achievementPopupSize = popupSizeValue;
	const renderScaleValue = RENDER_SCALE_VALUES.find((value) => value === source["renderScale"]);
	if (renderScaleValue !== void 0) out.renderScale = renderScaleValue;
	const couchModeValue = COUCH_MODE_VALUES.find((value) => value === source["couchMode"]);
	if (couchModeValue !== void 0) out.couchMode = couchModeValue;
	const frameRateValue = FRAME_RATE_VALUES.find((value) => value === source["frameRate"]);
	if (frameRateValue !== void 0) out.frameRate = frameRateValue;
	const displayModeValue = DISPLAY_MODE_VALUES.find((value) => value === source["displayMode"]);
	if (displayModeValue !== void 0) out.displayMode = displayModeValue;
	const padFamilyValue = PAD_FAMILY_SETTING_VALUES.find((value) => value === source["padGlyphFamily"]);
	if (padFamilyValue !== void 0) out.padGlyphFamily = padFamilyValue;
	const glyphSourceValue = GLYPH_SOURCE_VALUES.find((value) => value === source["glyphSource"]);
	if (glyphSourceValue !== void 0) out.glyphSource = glyphSourceValue;
	const keyboardHandValue = KEYBOARD_HAND_VALUES.find((value) => value === source["keyboardHand"]);
	if (keyboardHandValue !== void 0) out.keyboardHand = keyboardHandValue;
	const drawResolution = source["resolution"];
	if (drawResolution === "native" || typeof drawResolution === "string" && resolutionPixelsOf(drawResolution) !== null) out.resolution = drawResolution;
	const musicVolume = source["musicVolume"];
	if (typeof musicVolume === "number" && Number.isFinite(musicVolume)) out.musicVolume = clampMusicVolume(musicVolume);
	const glyphSize = source["glyphSize"];
	if (typeof glyphSize === "number" && Number.isFinite(glyphSize)) out.glyphSize = clampGlyphSize(glyphSize);
	const effectsVolume = source["effectsVolume"];
	if (typeof effectsVolume === "number" && Number.isFinite(effectsVolume)) out.effectsVolume = clampMusicVolume(effectsVolume);
	const signatureValue = DECK_SIGNATURE_CARDS_VALUES.find((value) => value === source["deckSignatureCards"]);
	if (signatureValue !== void 0) out.deckSignatureCards = signatureValue;
	const undoValue = UNDO_PAST_TURN_VALUES.find((value) => value === source["undoPastTurn"]);
	if (undoValue !== void 0) out.undoPastTurn = undoValue;
	const deckListValue = DECK_LIST_ON_OPEN_VALUES.find((value) => value === source["deckListOnOpen"]);
	if (deckListValue !== void 0) out.deckListOnOpen = deckListValue;
	const cardLanguage = source["cardLanguage"];
	if (typeof cardLanguage === "string" && isCardLanguage(cardLanguage)) out.cardLanguage = cardLanguage;
	const onlineName = source["onlineName"];
	if (typeof onlineName === "string") out.onlineName = cleanOnlineName(onlineName);
	const resolution = source["textResolution"];
	if (typeof resolution === "number" && Number.isFinite(resolution)) out.textResolution = Math.min(2, Math.max(1, resolution));
	return out;
}
function serializeSettingsOverrides(overrides) {
	return JSON.stringify({
		version: 1,
		...overrides
	});
}
/** The device's defaults with the player's explicit choices laid over them. */
function resolveSettings(overrides, defaults = defaultSettings()) {
	return {
		...defaults,
		...overrides
	};
}
function browserStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
/**
* The one write path: `set` is how every settings change reaches the session, and it saves. A field counts as
* explicitly set once a `set` changes it.
*/
var SettingsStore = class {
	storage;
	defaults;
	#overrides;
	#current;
	constructor(storage = browserStorage(), defaults = () => defaultSettings()) {
		this.storage = storage;
		this.defaults = defaults;
		let raw = null;
		try {
			raw = this.storage?.getItem("mc-settings") ?? null;
		} catch {
			raw = null;
		}
		this.#overrides = parseSettingsOverrides(raw);
		this.#current = resolveSettings(this.#overrides, this.defaults(this.#overrides));
	}
	get current() {
		return this.#current;
	}
	/**
	* Re-reads the device's defaults (power saving mode changed, `platform/power-saving.ts`): every field the player
	* never set follows them, and every field they did set stays as they set it. Saves nothing.
	*/
	refreshDefaults() {
		this.#current = resolveSettings(this.#overrides, this.defaults(this.#overrides));
		return this.#current;
	}
	set(next) {
		const overrides = { ...this.#overrides };
		for (const key of Object.keys(next)) if (next[key] !== this.#current[key]) overrides[key] = next[key];
		this.#overrides = overrides;
		this.#current = resolveSettings(overrides, this.defaults(overrides));
		try {
			this.storage?.setItem(SETTINGS_KEY, serializeSettingsOverrides(overrides));
		} catch {}
	}
};
/** What the player has explicitly set, read straight from storage (the desktop app's launch checks, `main.ts`). */
function storedSettingsOverrides(storage = browserStorage()) {
	try {
		return parseSettingsOverrides(storage?.getItem("mc-settings") ?? null);
	} catch {
		return {};
	}
}
// src/platform/power-saving.ts
/**
* Whether the device is in power saving mode, and what the game does about it.
*
* Android's Battery Saver (and a maker's own mode that sets the same flag, such as Samsung's Power saving) slows the
* CPU and GPU, so the game's animation stutters. While it is on the game turns reduced motion on, draws text at 1x
* and caps the frame rate (`POWER_SAVING_FPS`), unless the player has set those settings themselves
* (`defaultSettings`), and says so on screen (`scenes/power-saving-notice.ts`, the Title footer, Settings). A player
* who would rather play as usual turns Settings' "Lighter play in power saving" off (`Settings.powerSavingAdjust`):
* the mode is still detected and shown, but nothing changes for it.
*
* Only the Android app can read the mode: the app's `PowerSaving` plugin (`android/.../PowerSavingPlugin.java`)
* answers from the OS and pushes a `powerSaveModeChange` event when it flips, so nothing here polls. A browser has no
* such signal (the Battery Status API reports charge, not the mode), so the web and the other shells never see it on.
* `?powersave=1` forces it on anywhere, for a screenshot or a test, and `?powersave=0` forces it off.
*/
var detected = false;
var ignored = false;
var listeners$1 = /* @__PURE__ */ new Set();
function powerSavingState() {
	return {
		detected,
		applied: detected && !ignored
	};
}
/** True while the game lightens itself: the device is in power saving mode and the player has not opted out. */
function powerSavingOn() {
	return detected && !ignored;
}
/** Calls `listener` each time the mode or the player's opt-out changes; returns the unsubscribe. */
function onPowerSavingChange(listener) {
	listeners$1.add(listener);
	return () => listeners$1.delete(listener);
}
function notify(change) {
	const state = powerSavingState();
	for (const listener of [...listeners$1]) listener(state, change);
}
/** Records the device's mode, telling every listener when it changed. Exported for tests. */
function setPowerSaving(on) {
	if (on === detected) return;
	detected = on;
	notify("detected");
}
/** The player's opt-out (`Settings.powerSavingAdjust` off), set by the session at launch and on every change. */
function setPowerSavingIgnored(on) {
	if (on === ignored) return;
	ignored = on;
	notify("ignored");
}
/** `?powersave=1` or `?powersave=0` from a query string, or null when it says neither. */
function forcedPowerSaving(search) {
	const value = new URLSearchParams(search).get("powersave");
	if (value === "1" || value === "on") return true;
	if (value === "0" || value === "off") return false;
	return null;
}
/** Only the Android app can ask the OS. */
function canReadPowerSaving(platform, userAgent) {
	return platform === "capacitor" && /android/i.test(userAgent);
}
/**
* Whether this app build has the `PowerSaving` plugin: the native bridge lists its plugins (`Capacitor.PluginHeaders`)
* before any page script runs. An older APK has none, and then `@capacitor/core` is not loaded at launch for it.
*/
function hasPowerSavingPlugin(global = globalThis) {
	const headers = global.Capacitor?.PluginHeaders;
	return Array.isArray(headers) && headers.some((header) => header?.name === "PowerSaving");
}
/**
* Starts following the device's mode: once, at launch. The first answer arrives a moment after the game starts, so
* the settings it changes take effect then (`appSession` refreshes its defaults on every change).
*/
function watchPowerSaving(search = globalThis.location?.search ?? "", platform = detectPlatform(), userAgent = globalThis.navigator?.userAgent ?? "") {
	const forced = forcedPowerSaving(search);
	if (forced !== null) {
		setPowerSaving(forced);
		return;
	}
	if (!canReadPowerSaving(platform, userAgent) || !hasPowerSavingPlugin()) return;
	__vitePreload(async () => {
		const { registerPlugin } = await import("./dist-BlgxlieR.js");
		return { registerPlugin };
	}, __vite__mapDeps([0,1])).then(({ registerPlugin }) => ({ plugin: registerPlugin("PowerSaving") })).then(async ({ plugin }) => {
		await plugin.addListener("powerSaveModeChange", (state) => setPowerSaving(state.powerSaveMode === true));
		setPowerSaving((await plugin.isPowerSaveMode()).powerSaveMode === true);
	}).catch(() => {});
}
/**
* From a query string: `?renderscale=2` or `?renderscale=native` forces that scale; `?renderscale=off` draws at 1x as
* every build did before #320 (to compare, or to rule the layer out of a bug); `?renderscale=on` is the default, the
* Render resolution setting. Null without one.
*/
function forcedRenderScale(search) {
	const value = new URLSearchParams(search).get("renderscale");
	if (value === null) return null;
	if (value === "native" || value === "on" || value === "off") return value;
	const number = Number(value);
	return Number.isFinite(number) && number >= 1 ? number : null;
}
/**
* Every build draws at the screen's density (#320): the Android app, iOS, the web and the desktop app, where Windows
* display scaling, a 4K monitor or a Retina screen all left a 1x picture stretched. `?renderscale=off` turns it off.
*/
function drawsAtScreenDensity(search = "") {
	return forcedRenderScale(search) !== "off";
}
function screenEnvironment() {
	return {
		platform: detectPlatform(),
		userAgent: globalThis.navigator?.userAgent ?? "",
		search: globalThis.location?.search ?? "",
		devicePixelRatio: globalThis.devicePixelRatio || 1
	};
}
/** The device pixels per CSS pixel the game draws at under `settings` here: 1 wherever screen density is off. */
function renderScaleFor(settings, env = screenEnvironment(), couch = 1) {
	if (!drawsAtScreenDensity(env.search)) return couch;
	const forced = forcedRenderScale(env.search);
	if (forced === "native") return renderScaleFactorOf("native", env.devicePixelRatio) * couch;
	if (typeof forced === "number") return forced * couch;
	return renderScaleFactorOf(settings.renderScale, env.devicePixelRatio) * couch;
}
/**
* The resolution new text draws at. Where the game draws at the screen's density, sharp text follows the buffer (up to
* `MAX_TEXT_RESOLUTION`): text at 2x in a 3x buffer was the one soft thing left on screen. Elsewhere it is the setting.
*/
function textResolutionFor(settings, renderScale, densityOn) {
	if (!densityOn || settings.textResolution <= 1) return settings.textResolution;
	return Math.max(settings.textResolution, Math.min(3, renderScale));
}
// src/platform/device-hardware.ts
var HARDWARE_CACHE_KEY = "device-hardware";
var listeners = /* @__PURE__ */ new Set();
function pageHardware() {
	const nav = globalThis.navigator;
	return {
		...typeof nav?.deviceMemory === "number" ? { deviceMemoryGb: nav.deviceMemory } : {},
		...typeof nav?.hardwareConcurrency === "number" ? { cores: nav.hardwareConcurrency } : {}
	};
}
function cachedHardware() {
	try {
		const raw = globalThis.localStorage?.getItem(HARDWARE_CACHE_KEY);
		const parsed = raw ? JSON.parse(raw) : null;
		return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed : {};
	} catch {
		return {};
	}
}
var known = null;
/** The best reading so far: the page's own, with the last full reading laid over it. */
function knownHardware() {
	known ??= {
		...pageHardware(),
		...cachedHardware()
	};
	return known;
}
/** Calls `listener` when a fuller reading arrives; returns the unsubscribe. */
function onHardwareChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** Whether this app build has the `DeviceHardware` plugin, read as `hasPowerSavingPlugin` does. */
function hasDeviceHardwarePlugin(global = globalThis) {
	const headers = global.Capacitor?.PluginHeaders;
	return Array.isArray(headers) && headers.some((header) => header?.name === "DeviceHardware");
}
async function appHardware() {
	if (detectPlatform() !== "capacitor" || !hasDeviceHardwarePlugin()) return {};
	try {
		const { registerPlugin } = await __vitePreload(async () => {
			const { registerPlugin } = await import("./dist-BlgxlieR.js");
			return { registerPlugin };
		}, __vite__mapDeps([0,1]));
		return await { plugin: registerPlugin("DeviceHardware") }.plugin.getHardware();
	} catch {
		return {};
	}
}
/**
* Completes the reading once: `gpu` is the game's own WebGL renderer name. Saves it and tells every listener when it
* differs from what the game started with.
*/
async function readHardware(gpu) {
	const app = await appHardware();
	const next = {
		...pageHardware(),
		...app,
		...gpu ? { gpu } : {}
	};
	const before = JSON.stringify(knownHardware());
	known = {
		...knownHardware(),
		...next
	};
	if (JSON.stringify(known) !== before) {
		try {
			globalThis.localStorage?.setItem(HARDWARE_CACHE_KEY, JSON.stringify(known));
		} catch {}
		for (const listener of [...listeners]) listener(known);
	}
	return known;
}
// src/platform/device-tier.ts
/** A GPU by its WebGL renderer name. */
function gpuClassOf(renderer) {
	if (!renderer) return "unknown";
	const adreno = /Adreno \(TM\) (\d{3})/i.exec(renderer);
	if (adreno) {
		const model = Number(adreno[1]);
		return model >= 640 ? "fast" : model >= 600 ? "unknown" : "slow";
	}
	if (/Immortalis|Xclipse|Apple/i.test(renderer)) return "fast";
	const maliG = /Mali-G(\d+)/i.exec(renderer);
	if (maliG) {
		const series = Number(maliG[1]);
		if (series >= 71 && series <= 99 || series >= 610) return "fast";
		return series < 57 ? "slow" : "unknown";
	}
	if (/Mali-T|PowerVR|SwiftShader|llvmpipe/i.test(renderer)) return "slow";
	return "unknown";
}
/** The phone's memory in GB, as best known. */
function memoryGbOf(info) {
	if (info.ramMb !== void 0 && info.ramMb > 0) return info.ramMb / 1024;
	return info.deviceMemoryGb !== void 0 && info.deviceMemoryGb > 0 ? info.deviceMemoryGb : void 0;
}
function deviceTierOf(info) {
	const memory = memoryGbOf(info);
	const gpu = gpuClassOf(info.gpu);
	if (info.lowRam === true || memory !== void 0 && memory < 3.5 || gpu === "slow") return "low";
	if ((info.performanceClass ?? 0) >= 33) return "high";
	if (memory !== void 0 && memory >= 7.5) return "high";
	if (gpu === "fast" && memory !== void 0 && memory >= 5.5) return "high";
	return "mid";
}
function recommendedScreenOf(info) {
	const tier = deviceTierOf(info);
	switch (tier) {
		case "high": return {
			tier,
			renderScale: "native",
			frameRate: "screen"
		};
		case "mid": return {
			tier,
			renderScale: "2x",
			frameRate: "60"
		};
		case "low": return {
			tier,
			renderScale: "1.5x",
			frameRate: "60"
		};
	}
}
/** "8 GB, Adreno 740": what the recommendation went on, for the Settings row and the debug log. */
function hardwareSummaryOf(info) {
	const parts = [];
	const memory = memoryGbOf(info);
	if (memory !== void 0) {
		const rounded = Math.round(memory);
		parts.push(info.ramMb === void 0 && rounded >= 8 ? "8+ GB" : `${rounded} GB`);
	}
	if (info.gpu) parts.push(gpuShortName(info.gpu));
	return parts.join(", ");
}
/**
* "Adreno 740" from "Adreno (TM) 740", or from the ANGLE wrapper a WebView may add: "ANGLE (Qualcomm, Adreno (TM) 740,
* OpenGL ES 3.2)". Driver and API details are dropped.
*/
function gpuShortName(renderer) {
	const angle = /^ANGLE \([^,]+, (.+?)(?:, [^,()]+)?\)$/.exec(renderer.trim());
	const name = (angle ? angle[1] : renderer).replace(/\(TM\)/gi, " ").replace(/\(0x[0-9a-f]+\)/gi, " ").replace(/\s(Direct3D|OpenGL|Vulkan|Metal).*$/i, "").replace(/\s+/g, " ").trim();
	return name.length > 32 ? `${name.slice(0, 31)}…` : name;
}
var TIER_LABEL = {
	high: "high-end",
	mid: "mid-range",
	low: "entry-level"
};
function tierLabelOf(tier) {
	return TIER_LABEL[tier];
}
// src/session.ts
/**
* The app's one session: the engine host, the store, and the settings.
*
* Scenes reach for this rather than constructing a host of their own, so there
* is exactly one engine and exactly one store in the app — the "one store, one
* dispatch" rule from PLAN.md Phase 4.
*/
var session = null;
/** The store the game screens' art follows; replaced when a replay swaps the session's store (`swapSessionHost`). */
var unfollowArt = null;
/** Balanced and house-rule scans follow `store`'s game config (issue #609), whichever store the session holds. */
function followArtOf(store) {
	unfollowArt?.();
	unfollowArt = store.subscribe((state) => {
		balancedArt.setConfig(state.config);
		houseRuleArt.setConfig(state.config);
	});
}
/** Which Balanced scans show, and when (`art/balanced-art.ts`): while a game screen is up, for that game's config. */
var balancedArt = new BalancedArtGate(setShownBalancedScans);
/** Which house rules' rebuilt faces show (`art/house-rule-art.ts`): the same lifetime, for the game's own rules. */
var houseRuleArt = new HouseRuleArtGate(setShownHouseRules);
/**
* A game screen calls this as it opens: the game's Balanced scans (issue #609) show until it closes. A resume and a
* rematch enter the same way, so each reads its own game's config; leaving (Save & quit included) puts the normal
* scans back for every screen that follows.
*/
function holdGameArt(scene) {
	appSession();
	balancedArt.enter();
	houseRuleArt.enter();
	scene.events.once("shutdown", () => {
		balancedArt.leave();
		houseRuleArt.leave();
	});
}
function appSession() {
	if (!session) {
		const host = createEngineHost();
		setPowerSavingIgnored(storedSettingsOverrides().powerSavingAdjust === false);
		const density = drawsAtScreenDensity(screenEnvironment().search);
		const settingsStore = new SettingsStore(void 0, (overrides) => defaultSettings({
			powerSaving: powerSavingOn(),
			...overrides.couchMode === void 0 ? {} : { couchMode: overrides.couchMode },
			...density ? { screen: recommendedScreenOf(knownHardware()) } : {}
		}));
		setArtLanguage(settingsStore.current.cardLanguage);
		bringInCardText(settingsStore.current.cardLanguage);
		setColorScheme(colorSchemeOf(settingsStore.current.darkMode));
		setCustomContentPrefs(customContentPrefsOf(settingsStore.current));
		onPowerSavingChange(() => settingsStore.refreshDefaults());
		onHardwareChange(() => settingsStore.refreshDefaults());
		session = {
			host,
			store: new SessionStore(host),
			get settings() {
				return settingsStore.current;
			},
			set settings(next) {
				settingsStore.set(next);
				setPowerSavingIgnored(!next.powerSavingAdjust);
				setArtLanguage(next.cardLanguage);
				bringInCardText(next.cardLanguage);
				setColorScheme(colorSchemeOf(next.darkMode));
				setCustomContentPrefs(customContentPrefsOf(next));
			},
			gameLog: emptyLog(),
			villainReview: null,
			guidedRun: false,
			guidedRunAlreadyDone: void 0,
			guidedRunKind: void 0
		};
		const current = session;
		onLanguageChange(() => current.store.republish());
		followArtOf(current.store);
	}
	return session;
}
/**
* Dev jumps only (`scenes/boot.ts`, `?screen=board&fixture=mission`): swaps the engine host and its store for ones that
* play a state the app's own `SessionConfig` route cannot build. Never called outside `__MC_TEST_HOOKS__`.
*/
function useDevHost(host) {
	const current = appSession();
	current.host = host;
	current.store = new SessionStore(host);
}
/**
* Watching a replay (`replay/replay-mode.ts`, issue #693): puts the replay's host and store on the session and hands
* back what was there, which the same call puts back on leaving. Only the replay mode calls this.
*/
function swapSessionHost(host, store) {
	const current = appSession();
	const previous = {
		host: current.host,
		store: current.store
	};
	current.host = host;
	current.store = store;
	followArtOf(store);
	return previous;
}
/**
* Where imported and user-built decks live (PLAN.md Phase 9). A separate
* concern from `appSession`'s engine host on purpose: decks aren't game
* state, are read and written from the main thread (Title, Decks, the
* builder), and live in their own `mc-decks` database
* (`engine/deck-storage.ts`) rather than riding along with a game session.
*
* `IndexedDB` only exists in a real browser (or a test that opts in with
* `fake-indexeddb/auto`); everywhere else — plain Vitest, SSR-less tooling —
* falls back to the in-memory store, the same guard `LocalEngineHost` uses
* for game storage.
*/
var decks = null;
function deckStorage() {
	decks ??= new RepairingDeckStorage(typeof indexedDB !== "undefined" ? new IdbDeckStorage() : new MemoryDeckStorage(), (deck) => {
		if (deck.source.kind !== "precon") return deck;
		const starterDeckId = deck.source.starterDeckId;
		const starter = POOL_STARTER_DECKS.find((s) => s.id === starterDeckId);
		return repairedStoredDeck(deck, starter ? deckFromStarterDeck(starter, POOL_VERSION) : null, `deck-${crypto.randomUUID()}`, (/* @__PURE__ */ new Date()).toISOString());
	});
	return decks;
}
/**
* The campaign loop (`campaign/campaign-service.ts`) over its own `mc-campaigns` database — a third store, so a
* campaign write can never break a game resume (docs/campaign-mode-design.md §10.1). Same IndexedDB-or-memory guard
* as `deckStorage`. Built on first use, so
* a player who never opens Campaign never opens the database.
*/
var campaigns = null;
/**
* Definitions the shipped registry (`@mc/cards`' `campaignDefinitionOf`) doesn't know — a dev/test fixture's own
* synthetic box (`campaign/dev-fixtures.ts`'s `HIDDEN_EVIDENCE_DEFINITION`), never a real one. Empty in a normal
* session: nothing calls `registerDevCampaignDefinition` outside a dev jump or a test, and this map itself carries
* no box data of its own — the fixture's `CampaignDefinition` lives in `campaign/dev-fixtures.ts`, dev/test code
* only. `campaignService()`'s own `definitionOf` checks the real registry first, so a real box can never be
* shadowed by a same-named dev entry.
*/
var devDefinitions = /* @__PURE__ */ new Map();
/**
* Registers a synthetic `CampaignDefinition` the shipped `@mc/cards` registry doesn't carry, so `campaignService()`
* can load a dev/test fixture's own run through the same `definitionFor`/`compose` path a real box uses. Gated on
* `__MC_TEST_HOOKS__` (a no-op call in a production build, same guard `main.ts`'s `__mcCampaign` console helper
* already uses) rather than trusting a caller to only ever reach this from dev code.
*/
function registerDevCampaignDefinition(definition) {
	devDefinitions.set(definition.campaignId, definition);
}
var BASE_CAMPAIGN_POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id, card]));
var packCampaignPool;
/** The card pool a campaign choice draws from: the base game's, plus every loaded pack's cards (built once per loaded set). */
function campaignDeps() {
	const packs = loadedPacks();
	if (packs.length === 0) return { pool: BASE_CAMPAIGN_POOL };
	if (packCampaignPool?.packs !== packs) {
		let deps = { pool: BASE_CAMPAIGN_POOL };
		try {
			deps = campaignDepsWithPacks(POOL_CARDS, packs);
		} catch {}
		packCampaignPool = {
			packs,
			deps
		};
	}
	return packCampaignPool.deps;
}
function campaignService() {
	campaigns ??= new CampaignService({
		storage: typeof indexedDB !== "undefined" ? new IdbCampaignStorage() : new MemoryCampaignStorage(),
		campaignDeps,
		contentOf: (campaignId) => {
			const entry = packCampaignEntryOf(loadedPacks(), campaignId);
			return entry ? campaignOfPackRecord(entry) : void 0;
		},
		packOf: (campaignId) => packRefOf(loadedPacks(), campaignId),
		heroPacksOf: (seats) => heroPacksForSeats(seats, loadedPacks()),
		installedPacks: loadedPacks,
		engineDeps: gameDeps,
		games: {
			list: () => appSession().store.listSaves(),
			retire: (gameId) => appSession().store.retireSave(gameId)
		},
		definitionOf: (campaignId) => campaignDefinitionOf(campaignId) ?? devDefinitions.get(campaignId) ?? loadedPackCampaignDefinition(loadedPacks(), campaignId)
	});
	return campaigns;
}
/** The custom content settings as `packs/custom-content-prefs.ts` holds them. */
function customContentPrefsOf(settings) {
	return {
		placement: settings.customPlacement,
		unlocked: settings.customUnlocked
	};
}
export { stepChoice as $, browsablePool as A, poolWithRunPacks as At, packFilterChoices as B, frozenNonCampaignCardsOf as Bt, watchPowerSaving as C, easierStartIsOn as Ct, SELECTABLE_ASPECTS as D, renderLogValue as Dt, DEFAULT_POOL_SORT as E, campaignLogSheet as Et, foldOutsideAspects as F, campaignDeckSizeSplit as Ft, removeCard as G, gameInProgressOf as Gt, poolRowNote as H, removedFromCampaignCardIds as Ht, hasUnsavedChanges as I, campaignDeckVerdictOf as It, resourceIconsOf as J, resetToIdentitySet as K, isAttemptGame as Kt, identityOptions as L, campaignRefusesAdd as Lt, deckRuleRefusals as M, campaignDeckContextWithGrants as Mt, duplicateDeck as N, campaignDeckEditModel as Nt, addCard as O, openRunPacksNow as Ot, editableDeckOf as P, campaignDeckSizeLabel as Pt, startingDeckOf as Q, legalityOf as R, campaignRefusesCut as Rt, powerSavingState as S, easierStartBriefingOf as St, WorkerEngineHost as T, workingFieldsOf as Tt, poolTypeLine as U, seatDeckSizeSplit as Ut, pickSummaryOf as V, prohibitedCampaignCardIds as Vt, preconsFor as W, setRewardIncluded as Wt, setName as X, setAspects as Y, singleChoiceOf as Z, screenEnvironment as _, balancedStopOrder as _t, registerDevCampaignDefinition as a, typeWordOf as at, onPowerSavingChange as b, withBalanced as bt, deviceTierOf as c, hiddenNotReadyCard as ct, tierLabelOf as d, legacyDeckFreezeOptIn as dt, subtitleCutFrom as et, knownHardware as f, BALANCED_CREDIT as ft, renderScaleFor as g, balancedStartOf as gt, drawsAtScreenDensity as h, balancedScreenOf as ht, holdGameArt as i, traitLabelOf as it, deckRuleRefusal as j, campaignDeckContextOf as jt, aspectCountFor as k, packsClashingWithRun as kt, hardwareSummaryOf as l, CAMPAIGN_RECORDS as lt, readHardware as m, balancedPaneOf as mt, campaignService as n, touch as nt, swapSessionHost as o, withCycles as ot, onHardwareChange as p, NORMAL_CHOICE as pt, resetToPrecon as q, unfoldedGameOf as qt, deckStorage as r, traitFilterChoices as rt, useDevHost as s, parsePoolQuery as st, appSession as t, togglePick as tt, recommendedScreenOf as u, rolledBackRecord as ut, textResolutionFor as v, balancedTagOf as vt, storedSettingsOverrides as w, campaignStepRows as wt, powerSavingOn as x, withToggle as xt, canReadPowerSaving as y, hasBalancedPrompt as yt, outsideAspectMatches as z, deckFreezePolicyOf as zt };
