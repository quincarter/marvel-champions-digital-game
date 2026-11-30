import { i as UPDATE_DISMISS_ID } from "./summary-backfill-CYIi3Kq0.js";
// src/view/screen-focus.ts
/**
* Focus routes for the screens around the table: Title/Setup, the villain-phase
* walkthrough and Game Over.
*
* Same principle as the Board's route (`focus.ts`) and the choice sheet's
* (`choice-focus.ts`): a canvas has no tab order, so the order is stated here,
* as data, rather than falling out of whatever order a scene's draw calls run in.
* A stop is a string key; the scene maps each key to the control it drew.
*/
/**
* The Decks screen (W9b, D14): Back, then — wide — "+ New deck" on the pane header, the search field, the "Filters"
* toggle, its quick-filter chips (only while expanded), every deck row, the Import/Export box's Paste/MarvelCDB/Export buttons and
* whichever of Paste's or MarvelCDB's own field+Import stops the accordion currently has open, then the card
* pool's own filter chips and every pool card, then the selected deck's stats-pane actions (Check, Edit/Delete
* when it's editable, Duplicate, Play this deck ▸). Narrow shows the same three groups behind a
* "Decks"/"Cards"/"Stats" tab strip instead, one group at a time. Moving focus onto a deck row or a pool card
* scrolls it into view (`scenes/decks.ts`'s `ensureVisible`), the same way a mouse would have to scroll to it first.
*/
function decksFocusOrder(input) {
	const listGroup = [
		"new-deck",
		"deck-search",
		"filters-toggle",
		...input.filtersExpanded ? input.chipIds.map((id) => `deck-chip:${id}`) : [],
		...input.deckIds.map((id) => `deck:${id}`),
		"ie-paste-toggle",
		"ie-marvelcdb-toggle",
		"ie-export",
		...input.importOpen === "paste" ? ["paste-field", "paste-import"] : [],
		...input.importOpen === "marvelcdb" && input.showMarvelCdbImport ? ["marvelcdb-field", "marvelcdb-import"] : []
	];
	const poolGroup = input.hasSelection ? [...input.poolChipIds.map((id) => `pool-chip:${id}`), ...input.poolCardIds.map((id) => `pool-card:${id}`)] : [];
	const statsGroup = !input.hasSelection ? [] : input.community ? [
		...input.wide ? [] : ["stats-preview"],
		"stats-copy-link",
		"stats-open-link",
		"stats-check",
		"stats-add"
	] : [
		"card-back",
		"card-inspect",
		"pane:deck",
		"pane:games",
		"stats-check",
		"stats-edit",
		...input.editable ? ["stats-delete"] : [],
		"games-against",
		"games-open",
		"stats-duplicate",
		"stats-play"
	];
	if (input.wide) return [
		"back",
		"player-stats",
		...listGroup,
		...poolGroup,
		...statsGroup
	];
	const tabs = [
		"tab:decks",
		"tab:cards",
		"tab:stats"
	];
	const activeGroup = input.activeTab === "decks" ? listGroup : input.activeTab === "cards" ? poolGroup : statsGroup;
	return [
		"back",
		"player-stats",
		...tabs,
		...activeGroup
	];
}
/**
* The deck builder: Back first, then either the identity picker alone, or —
* once an identity is chosen — the aspect picker, the type filter chips
* (W1), the pack, wave and sort steppers, the name field, Preconstructed and Clear (W1 — always a stop, even
* when Preconstructed has nothing to reset to and is drawn unavailable, the
* same "dim, don't hide" rule every disabled control follows), Save, the
* pool search field, and every pool row (each row both adds and removes, one
* stop each).
*/
function deckBuilderFocusOrder(input) {
	if (!input.identityChosen) return [
		"back",
		...input.identityExtraIds ?? [],
		...input.identityIds.map((id) => `identity:${id}`)
	];
	const filters = [
		...input.typeFilterIds.map((id) => `type:${id}`),
		...(input.quickFilterIds ?? []).map((id) => `quick:${id}`),
		...input.quickFilterIds ? [
			"trait:prev",
			"trait:name",
			"trait:next"
		] : [],
		"pack:prev",
		"pack:name",
		"pack:next",
		"pack:cycle",
		"pack:sort",
		"pack:then"
	];
	return [
		"back",
		"identity-card",
		...input.aspectIds.map((id) => `aspect:${id}`),
		...input.filtersFolded ? [] : filters,
		...input.chartIds ?? [],
		...input.showName ?? true ? ["name"] : [],
		...input.deckListIds ?? [],
		...input.showPreconClear ?? true ? ["preconstructed", "clear"] : [],
		...input.showDelete ? ["delete"] : [],
		...(input.rewardIds ?? []).map((id) => `reward:${id}`),
		...input.railIds ?? [],
		"save",
		"filter-text",
		...input.filterExtraIds ?? [],
		...input.filtersFolded && input.filtersOpen ? filters : [],
		...input.poolCardIds.map((id) => `card:${id}`)
	];
}
/**
* Deck check (W1; rebuilt 2026-09-18 for the owner's fidelity note, then again the same day once D04's own
* screenshot showed this is the deck *builder*'s own three-column composition, read-only — see
* `view/deck-check-layout.ts`'s own doc comment): Back, then wide — the rail's own filter chips (the aspect tiles
* are read-only, so they contribute no stops), then every card in the grid directly, no tab needed — or narrow —
* the three tabs, then whichever one is active's own rows (only the Cards tab has any; Curve and Aspect are
* read-only panels) — then Edit deck, then Start game ▸, still a real stop even drawn unavailable so its reason can
* be read (the "dashed = not yet real" rule, docs/phase4-screen-gaps.md §0).
*/
function deckCheckFocusOrder(input) {
	const sort = input.showSort ? ["deck-sort"] : [];
	const cardStops = [...(input.faceIds ?? []).map((id) => `face:${id}`), ...input.cardIds.map((id) => `card:${id}`)];
	if (input.wide) return [
		"back",
		...(input.filterChipIds ?? []).map((id) => `filter:${id}`),
		...cardStops,
		...sort,
		"edit-deck",
		"start"
	];
	return [
		"back",
		"tab:curve",
		"tab:cards",
		"tab:aspect",
		...input.activeTab === "cards" ? [...sort, ...cardStops] : [],
		"edit-deck",
		"start"
	];
}
/**
* The villain-phase walkthrough: Continue first once the phase has finished,
* because it is what the player is there to press. When the inline interrupt
* window (D11/P09/L02) is open, its "Play <card>" buttons and "Let it
* resolve" come right after — the decision the player is actually there to
* make — ahead of Skip, which never coexists with "finished" (a paused phase
* hasn't finished).
*
* `guideStrip` (§3.10, §7 accessibility fix): the bottom guide strip's own controls (`ui/guide-strip.ts`), when
* one is drawn over this screen — last in the route, after Skip, since the strip is a guest of this screen (the
* tutorial's own step, narrated on top of the walkthrough it's currently teaching), not the walkthrough's own
* primary business. `"guide-primary"` only contributes a stop when the strip actually drew one (an acknowledge
* step with nothing else to advance it — `ui/guide-strip.ts#GuideStripContent.onPrimary`'s own doc comment).
*/
function villainPhaseFocusOrder(finished, interruptOptionIds = [], guideStrip, recap = false, expand = false) {
	return [
		...finished ? ["continue"] : [],
		...finished && recap ? [
			"toggle",
			"full-log",
			...expand ? ["expand"] : []
		] : [],
		...interruptOptionIds.map((id) => `interrupt:${id}`),
		...interruptOptionIds.length > 0 ? ["resolve"] : [],
		"skip",
		...guideStrip ? [
			...guideStrip.hasPrimary ? ["guide-primary"] : [],
			"guide-skip",
			"guide-stop"
		] : []
	];
}
/**
* The docked villain phase (D1/D2 rail): the interrupt window's answer first when one is open (each option, the
* USE confirm when there are several to pick from, then LET IT RESOLVE), then Skip, Hide and the footer's
* AUTO-ADVANCE toggle. With one option its USE button is that option's own stop. A held encounter card's Next card
* comes first of all.
*/
function villainRailFocusOrder(interruptOptionIds = [], next = false) {
	return [
		"start",
		"answer",
		"nevermind",
		...next ? ["next"] : [],
		...interruptOptionIds.map((id) => `interrupt:${id}`),
		...interruptOptionIds.length > 1 ? ["confirm"] : [],
		...interruptOptionIds.length > 0 ? ["resolve"] : [],
		"skip",
		"hide",
		"toggle"
	];
}
/**
* The docked defend decision (`ui/villain-defend-panel.ts`): each defender option in order, then CONFIRM, then EXPAND
* (the full-screen sheet instead).
*/
function villainDefendFocusOrder(optionIds) {
	return [
		...optionIds.map((id) => `option:${id}`),
		"confirm",
		"tuck",
		"expand"
	];
}
/** "Stop tutorial" / "Turn guide off" (§3.10, G5c part 3) — both entries, only while a guided run is active. */
var GUIDE_RUN_IDS = ["guide-stop-tutorial", "guide-turn-guide-off"];
function pauseFocusOrder(input) {
	if (input.kind === "wide") return [
		"resume",
		"full-game-log",
		"rules-reference",
		"settings",
		"stats",
		"save-quit",
		"music",
		"report",
		...input.guidedRunActive ? GUIDE_RUN_IDS : [],
		...input.watchLink ? ["watch-link"] : [],
		...input.showHand ? ["show-hand"] : [],
		...input.confirmingConcede ? ["concede-confirm-yes", "concede-confirm-cancel"] : ["manual-adjust", "concede"],
		"search",
		...input.searchResultIds ?? [...input.keywordIds.map((id) => `keyword:${id}`), ...(input.momentIds ?? []).map((id) => `moment:${id}`)]
	];
	const footer = input.confirmingConcede ? ["concede-confirm-yes", "concede-confirm-cancel"] : [
		"resume",
		"save-quit",
		"concede"
	];
	if (input.searchResultIds) return [
		"close",
		"search",
		...input.searchResultIds,
		...footer
	];
	return [
		"close",
		"search",
		"quick-toggle",
		...input.quickReferenceIds.map((id) => `quick:${id}`),
		...(input.momentIds ?? []).map((id) => `moment:${id}`),
		...input.guidedRunActive ? GUIDE_RUN_IDS : [],
		...input.tableRowIds.map((id) => `table:${id}`),
		...(input.guideRowIds ?? []).map((id) => `guide:${id}`),
		...footer
	];
}
/**
* The Title menu (docs/phase4-screen-gaps.md §3 W2, D01): Continue (when
* there's a game to pick up), New game, Decks & Collection, Campaign
* (drawn locked), Extras, "How to play" (guided mode G6c, `docs/guided-
* mode.md` §4) and Settings (drawn unavailable until W4 lands it) — both
* still take focus so their reason reads with `I`, the same rule
* `titleFocusOrder` already applies to a blocked hero seat.
*/
function titleMenuFocusOrder(input) {
	return [
		...input.continuable ? ["continue"] : [],
		...gamesListFocusOrder(input.gameIds ?? [], input.removeConfirm === true),
		...input.gamesRow ? ["games-row"] : [],
		"new-game",
		"decks",
		"campaign",
		...input.onlinePanel ? [] : ["play-online"],
		...input.civilWar ? ["civil-war"] : [],
		"extras",
		"past-games",
		"trophies",
		"stats",
		"how-to-play",
		"mod-store",
		"settings",
		...input.quit ? ["quit"] : [],
		...input.onlinePanel ? ["play-online-host", "play-online-join"] : [],
		...input.syncNow ? ["sync-now"] : [],
		...input.discord ? ["discord"] : [],
		"release-notes",
		...input.updateActions && input.updateActions.length > 0 ? [...input.updateActions, UPDATE_DISMISS_ID] : []
	];
}
/**
* The in-progress games list's stops (the Title's panel and the phone overlay): each game's row, then its Watch and
* Remove buttons, top to bottom; or just the question's "Keep it" and "Remove" while it is asked.
*/
function gamesListFocusOrder(gameIds, removeConfirm) {
	if (removeConfirm) return ["remove-keep", "remove-confirm"];
	return gameIds.flatMap((id) => [
		`game:${id}`,
		`game-watch:${id}`,
		`game-remove:${id}`
	]);
}
/**
* Take your seats (D03): Back, each seat card (clicking/activating one makes it active,
* docs/phase4-screen-gaps.md §3 W2b), "Use preconstructed for all seats", the search field, its chips, each
* roster card (or "Clear"), then "Play N heroes ▸" / "Deck check ▸".
*/
function seatsFocusOrder(input) {
	return [
		"back",
		...Array.from({ length: input.seatCount }, (_, i) => `seat:${i}`),
		...input.hasConflictNotice ? ["conflict-notice"] : [],
		...input.narrow ? ["seat-details-toggle"] : [],
		"clear-seat",
		"hero-random",
		"hero-art",
		"use-preconstructed",
		...input.narrow ? ["hero-search-toggle"] : [],
		"hero-search",
		...input.filtersToggle ? ["filters-toggle"] : [],
		...(input.heroChipIds ?? []).map((id) => `hero-chip:${id}`),
		...input.hasRecommended ? ["rec-toggle"] : [],
		...(input.recommendedIds ?? []).map((id) => `hero-rec:${id}`),
		...input.shelfStopKeys ? input.shelfStopKeys : input.deckIds.length > 0 ? input.deckIds.map((id) => `hero:${id}`) : ["hero-clear"],
		"deck-check",
		"play"
	];
}
/**
* Setup deal & mulligan (W3, docs/phase4-screen-gaps.md §3 — D06, P13, L05):
* the deciding seat's own hand, then "Mulligan" then "Keep all". Unlike the
* generic sheet's `choiceFocusOrder` — which only adds a "decline" stop when
* `PendingChoice.minSelections` allows it — a mulligan's `minSelections` is
* always 0 (RRG 1.8 Appendix II step 15: "discard any number of cards,
* including none"), so "Keep all" is always legal and always its own stop.
*/
function setupWalkthroughFocusOrder(input) {
	return [
		...input.optionIds.map((id) => `option:${id}`),
		"confirm",
		"decline"
	];
}
/**
* Past games (#706): Back, the three filter tabs, "Open a replay file", the export button and the search box (#911),
* each game's row top to bottom, then the details' Watch, Share, Export and Log. (A phone's popup routes only its own close button and actions.)
*/
function pastGamesFocusOrder(gameIds) {
	return [
		"back",
		"filter:all",
		"filter:won",
		"filter:lost",
		"open-file",
		"export-tracker",
		"search",
		...gameIds.map((id) => `game:${id}`),
		"action:watch",
		"action:share",
		"action:export",
		"action:log"
	];
}
export { pastGamesFocusOrder as a, setupWalkthroughFocusOrder as c, villainPhaseFocusOrder as d, villainRailFocusOrder as f, gamesListFocusOrder as i, titleMenuFocusOrder as l, deckCheckFocusOrder as n, pauseFocusOrder as o, decksFocusOrder as r, seatsFocusOrder as s, deckBuilderFocusOrder as t, villainDefendFocusOrder as u };
