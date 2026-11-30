import { n as seatOfPlayerIn } from "./room-state-DjyPSKJY.js";
// src/view/whose-turn.ts
/** Who the game is waiting on, from the engine's state (`engine/acting-player.ts`'s rule, with the kind kept); null between decisions. */
function actingOf(game) {
	if (!game || game.outcome) return null;
	if (game.pendingChoice) return {
		playerId: game.pendingChoice.playerId,
		kind: "choice"
	};
	const { step } = game;
	if (step.phase === "player" && step.kind === "turn") return {
		playerId: step.activePlayerId,
		kind: "turn"
	};
	return null;
}
/** The hero's short name: the seat deck's hero, else a seat label ("Spider-Man (Justice) - Core Set deck" is "Spider-Man"). */
function heroNameOf(seat) {
	if (seat.deck?.heroName) return seat.deck.heroName;
	const text = seat.label.trim();
	const hero = (text.split(" - ")[0] ?? text).replace(/\s*\(.*\)\s*$/, "").trim();
	return hero === "" ? text : hero;
}
/** A room game with seats mapped to its heroes (the host's Start does that): the only games with a turn line. */
var inRoomGame = (room) => room.role !== "none" && room.seats.some((seat) => seat.player !== null);
/** The host left the room and the game waits for them to come back: no host in the roster of a connected guest. */
var hostAwayOf = (room) => room.role === "guest" && room.connection === "connected" && !room.participants.some((p) => p.role === "host");
/** How many heroes this device acts for: when more than one, the line names the hero. */
function heldHeroes(room) {
	let held = 0;
	for (const seat of room.seats) if (seat.player !== null && seatOfPlayerIn(room, seat.player)?.mine) held += 1;
	return held;
}
/**
* The line for the top bar, or null when there is none to show: no room, or the game is between decisions with nobody
* away. "Your turn" / "Your choice" when it is mine; "Ava's turn (Spider-Man)" / "Waiting for Ava (Spider-Man)" when it
* is another seat's; "Ava is away (Spider-Man)" when that seat's holder dropped; "Host away" when the host did.
*/
function whoseTurnOf(room, acting) {
	if (!inRoomGame(room)) return null;
	if (hostAwayOf(room)) return {
		key: "turn.hostAway",
		tone: "away"
	};
	if (!acting) return null;
	const found = seatOfPlayerIn(room, acting.playerId);
	if (!found) return null;
	const hero = heroNameOf(found.seat);
	const params = {
		name: found.holderName ?? hero,
		hero
	};
	if (found.mine) {
		const several = heldHeroes(room) > 1 || found.takenOver;
		return {
			key: acting.kind === "turn" ? several ? "turn.yourTurnHero" : "turn.yourTurn" : several ? "turn.yourChoiceHero" : "turn.yourChoice",
			params,
			tone: "mine"
		};
	}
	if (found.takenOver) return found.holderName === null ? {
		key: "turn.hostPlaysVacant",
		params: { hero },
		tone: "other"
	} : {
		key: "turn.hostPlays",
		params,
		tone: "other"
	};
	if (found.seat.holder === null) return {
		key: "turn.vacant",
		params: { hero },
		tone: "away"
	};
	if (found.away) return {
		key: "turn.away",
		params,
		tone: "away"
	};
	return {
		key: acting.kind === "turn" ? "turn.theirTurn" : "turn.waiting",
		params,
		tone: "other"
	};
}
// src/view/hand-privacy.ts
/** True when `playerId`'s hand is drawn face up on this device. */
function handVisibleTo(privacy, playerId) {
	if (privacy.watching) return !privacy.handsHidden;
	const { room } = privacy;
	if (!room || !inRoomGame(room)) return true;
	if (room.role === "host" && room.settings?.hostSeesHands === true) return true;
	if (room.settings?.openHands === true) return true;
	const seat = room.seats.find((s) => s.player === playerId);
	if (seat?.showsHand === true) return true;
	if (!seat) return room.role === "host";
	if (room.role === "host") return seat.mine || seat.takenOver;
	return seat.mine;
}
/** The lobby's "Host sees every hand" setting as the toggle shows it: off unless the host switched it on. */
var hostSeesHandsOf = (room) => room.settings?.hostSeesHands === true;
/** The lobby's "Everyone sees every hand" setting as the toggle shows it: off unless the host switched it on. */
var openHandsOf = (room) => room.settings?.openHands === true;
/**
* What the in-game "Show my hand to the table" / "Hide my hand" control acts on, or null when there is nothing to
* show (no room game, every hand is already open, or this device holds no seat). A guest flips the seats it holds; the
* host also flips a seat it took over and one nobody holds, the ones the room lets it set (`seat-show-hand`). With
* several seats the control flips them together: it reads "on" only when all of them show.
*/
function showHandToggleOf(room) {
	if (!inRoomGame(room) || openHandsOf(room)) return null;
	const mine = room.seats.filter((seat) => {
		if (seat.mine) return true;
		return room.role === "host" && (seat.takenOver || seat.holder === null && seat.player !== null);
	});
	if (mine.length === 0) return null;
	return {
		seats: mine.map((seat) => seat.id),
		on: mine.every((seat) => seat.showsHand === true)
	};
}
export { actingOf as a, whoseTurnOf as c, showHandToggleOf as i, hostSeesHandsOf as n, heroNameOf as o, openHandsOf as r, inRoomGame as s, handVisibleTo as t };
