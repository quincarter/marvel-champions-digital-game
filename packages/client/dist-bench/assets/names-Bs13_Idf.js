import { A as faceVisible$1, K as currentName, Q as getPlayer, U as cardOf, Z as getInstance, nt as identityFace } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as qualifiedHeroName, n as heroFaceDisplayName, t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { n as gameDeps } from "./game-deps-B_0NJ16s.js";
// src/view/facedown-history.ts
/** "Drone": what a facedown card is treated as, the same words `cardName` uses for one still in play. */
var facedownRoleName = (role) => role.traits.join(" ") || "facedown minion";
/**
* The role `id` had in play facedown, when an event after `at` in this command's `events` takes it out of play
* facedown; null when it stays, was faceup, or the command says nothing more about it.
*/
function facedownUntilLater(events, at, id) {
	for (let i = at + 1; i < events.length; i++) {
		const later = events[i];
		if ((later.type === "characterDefeated" || later.type === "cardDiscardedFromPlay") && later.instanceId === id) return later.facedownAs ?? null;
	}
	return null;
}
/** Ultron's Drone minions (`01140` Ultron Drones): a player's card in play facedown "as a Drone minion". */
var isDroneRole = (role) => role?.kind === "minion" && role.traits.some((trait) => String(trait).toLowerCase() === "drone");
// src/view/visibility.ts
/**
* Whether this table may see a card's face.
*
* The rule itself now lives in the engine (`@mc/engine`'s `visibility.ts`), because two things need the same answer
* and must not fork: this module, and the engine's own `preview()`, whose truncation rule is what stops an outcome
* preview from quietly peeking at a deck. What that rule says is unchanged — a hand and a discard pile are open, a
* deck is closed except for the cards an open decision is offering out of it, and everything else is open exactly
* when it is faceup — and the reasoning is written out there.
*
* Phase 4 is multi-handed solo — one human plays every seat (PLAN.md Phase 4, "hero seats") — so every hand at the
* table is that human's own and no hand needs hiding from them. When Phase 5 puts real opponents on the far side of a
* network, hidden information stops being the client's business at all: the server must not send a card the player
* may not see, and this function becomes a rendering detail rather than the thing keeping the secret.
*/
/**
* The engine's `faceVisible`, answering for the table when the caller names no viewer: a rule that shows a card to
* every player (Magik's faceup top card, `topOfDeckFaceup`) is read through the pool's deps, so a name, a log line or a
* prompt about that card never says "a facedown card" for a card the whole table is looking at.
*/
var faceVisible = (state, id, view) => faceVisible$1(state, id, view ?? { deps: gameDeps() });
// src/view/names.ts
/**
* A card's name. A card whose face this table can't see is named for what it is
* treated as ("Drone"), because that is all the players can see; one that is
* nothing in particular reads as "a facedown card". What counts as unseeable is
* `faceVisible`'s call, so the log and the Inspect sheet agree — a card in your
* own hand is not a mystery to you just because the engine doesn't call it
* faceup.
*/
function cardName(state, id, view) {
	const instance = getInstance(state, id);
	if (!instance) return "something";
	if (!faceVisible(state, id, view)) {
		if (instance.facedownAs) return facedownRoleName(instance.facedownAs);
		return "a facedown card";
	}
	const schemeStage = cardOf(state, id)?.type === "main_scheme" ? currentName(state, id) : void 0;
	return identityNameOf(state, id) ?? schemeStage ?? (instance.flipped ? currentName(state, id) : void 0) ?? cardOf(state, id)?.name ?? "a card";
}
/**
* THE helper for "which face of this identity is showing", by name: the name printed on the face of a hero
* identity instance that is up right now, straight from the engine's own `identityFace` (so the alter-ego side,
* the hero side and every additional hero form — Spectrum's energy/density/mass, Ant-Man's Giant — are the live
* one, never a client guess). Null when `id` is not a seated player's identity card. The hero side is qualified
* ("Spider-Man (Peter Parker)") the way every other hero name is. Art goes through `board-model`'s `faceOf`, which
* reads the same `form`/`heroFormIndex`. `cardName` answers with this for an identity, so the engine's own option
* labels (`card.name`, always the hero side) are not what a log line, a prompt or a thumbnail prints.
*/
function identityNameOf(state, id) {
	const player = state.players.find((seat) => seat.identity.instanceId === id);
	const card = player ? cardOf(state, id) : void 0;
	if (!player || card?.type !== "hero_identity") return null;
	const { form, face } = identityFace(state, player);
	return form === "hero" ? qualifiedHeroName(card, face.faceName) : face.faceName;
}
/**
* What to print for a pending choice's option. The engine labels every card option with `card.name` (`resolve/
* window.ts`'s `candidateOption`, the target and card pickers), which for a hero identity is always the hero side —
* "She-Hulk" for Jennifer Walters' "I Object!" while she is in alter-ego form. A card or ability option names the
* card the way `cardName` does (the face in play); a seat is named by `playerOptionLabel`'s own callers; everything
* else keeps the engine's own label ("Remove 1 threat counter", a branch).
*/
function optionLabelOf(state, option) {
	if (!state || option.ref.kind !== "card" && option.ref.kind !== "ability" || !option.ref.instanceId) return option.label;
	return identityNameOf(state, option.ref.instanceId) ?? option.label;
}
/**
* A hero's short name for a headline or a tag: "Spider-Man", not "Spider-Man (Peter Parker)". The qualifier only exists
* to tell two heroes who share a printed name apart, so it stays when another seat in this game is that hero too.
*/
function shortHeroName(state, playerId) {
	const player = getPlayer(state, playerId);
	const card = player ? cardOf(state, player.identity.instanceId) : void 0;
	if (!player || card?.type !== "hero_identity") return null;
	const short = card.hero.faceName;
	return state.players.some((other) => {
		if (other.playerId === playerId) return false;
		const otherCard = cardOf(state, other.identity.instanceId);
		return otherCard?.type === "hero_identity" && otherCard.hero.faceName === short;
	}) ? qualifiedHeroName(card, short) : short;
}
/** `identityNameOf`, with the hero side in its short form ("Spider-Man") unless another seat shares the name. */
function shortIdentityNameOf(state, id) {
	const full = identityNameOf(state, id);
	const player = state.players.find((seat) => seat.identity.instanceId === id);
	if (!full || !player) return full;
	return identityFace(state, player).form === "hero" ? shortHeroName(state, player.playerId) ?? full : full;
}
/** `faceUpName` with an identity's hero side in its short form. */
function shortFaceUpName(state, id) {
	return shortIdentityNameOf(state, id) ?? faceUpName(state, id);
}
/** `seatName` with the hero's short name ("You" for the viewer): for a headline or a tag, where the width is tight. */
function shortSeatName(state, id, perspectiveId) {
	return id === perspectiveId ? "You" : shortHeroName(state, id) ?? playerName(state, id);
}
/** The name printed on one face of a hero identity: the (qualified) hero name, or the alter-ego's. */
function identityFaceName(card, form) {
	return form === "hero" ? heroFaceDisplayName(card) : card.alterEgo.faceName;
}
/**
* The name printed on the face that is currently up.
*
* For every card but a hero identity this is just the card's name. For an identity it is the live side — "Steve
* Rogers", not "Captain America" — which matters wherever the client attributes something to that card's text:
* Living Legend is printed on the alter-ego side, so a player told "Captain America made this cheaper" would go
* looking at the wrong face for the wrong reason. The engine's `currentName` answers with the card's name and
* has no way to say this.
*/
function faceUpName(state, id) {
	const identityName = identityNameOf(state, id);
	if (identityName) return identityName;
	return (faceVisible(state, id) ? currentName(state, id) : void 0) ?? cardName(state, id);
}
/** A seat's name: the identity's card name ("Captain Marvel", "Spider-Man (Miles Morales)"), not "player 2". */
function playerName(state, id) {
	const player = getPlayer(state, id);
	if (!player) return id;
	const card = cardOf(state, player.identity.instanceId);
	return card ? cardDisplayName(card) : id;
}
/**
* A seat named for the form its identity is in ("Greer Nelson" in alter-ego form, "Tigra" in hero form): the name
* the board's character panel and a choice sheet's seat header print, so a sheet that names the seat twice (its
* header and its privacy cover) says one name.
*/
function seatFormName(state, id) {
	const player = getPlayer(state, id);
	return player ? identityNameOf(state, player.identity.instanceId) ?? playerName(state, id) : id;
}
/**
* A seat named by both faces of its identity — "Spider-Man / Peter Parker" —
* for a decision that picks a seat. The identity card's own name alone reads
* the same whichever face is up, and "p2" means nothing at the table.
*/
function seatIdentityName(state, id) {
	const player = getPlayer(state, id);
	if (!player) return id;
	const card = cardOf(state, player.identity.instanceId);
	if (!card || card.type !== "hero_identity") return playerName(state, id);
	return `${card.hero.faceName} / ${card.alterEgo.faceName}`;
}
/**
* A seat's name from the reader's side of the table: their own seat is "you",
* everyone else is named. The design canvas's log reads "You played Stun",
* so the perspective seat has to be addressed in the second person.
*/
function seatName(state, id, perspectiveId) {
	return id === perspectiveId ? "You" : playerName(state, id);
}
var NUMBER_WORDS = [
	"no",
	"one",
	"two",
	"three",
	"four",
	"five",
	"six"
];
/** A small count in words ("two"), the number itself past six. */
/** A form as the words a log line or prompt uses. */
var formWords = (form) => form === "hero" ? "hero form" : "alter-ego form";
var numberWord = (n) => NUMBER_WORDS[n] ?? String(n);
export { isDroneRole as _, identityNameOf as a, playerName as c, seatName as d, shortFaceUpName as f, facedownUntilLater as g, facedownRoleName as h, identityFaceName as i, seatFormName as l, faceVisible as m, faceUpName as n, numberWord as o, shortSeatName as p, formWords as r, optionLabelOf as s, cardName as t, seatIdentityName as u };
