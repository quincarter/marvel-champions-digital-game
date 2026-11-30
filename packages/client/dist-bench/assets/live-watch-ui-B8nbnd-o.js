import { i as t } from "./translate-7QrPtBxA.js";
import { d as seatUndoPolicyOf } from "./session-store-Br3D6ePJ.js";
import { n as seatOfPlayerIn } from "./room-state-DjyPSKJY.js";
import { ft as selfAnswered } from "./room-Dz31bzXh.js";
import { o as heroNameOf } from "./hand-privacy-DuIY2gOK.js";
// src/view/room-prompts.ts
/**
* Whether the host may take over or hand off a hero when its player leaves (the lobby's "Host can take over or hand off a
* hero" setting, on unless the host turned it off).
*/
var handoverOn = (room) => room.settings?.handover !== false;
/** The room's chat is on (a room game's in-game chat follows the lobby's setting). */
var roomChatOn = (room) => room.settings?.chat !== false;
/** Every prompt for this device now, the most urgent first: a seat the game waits on, a seat to give back, requests, my own answer. */
function roomPromptsOf(room, acting, waiting = /* @__PURE__ */ new Set()) {
	const prompts = [];
	const ownUndo = seatUndoPolicyOf(room.settings) === "own";
	if (room.role === "host") {
		const found = acting ? seatOfPlayerIn(room, acting.playerId) : null;
		if (found && (found.away || found.seat.holder === null) && !found.takenOver && !waiting.has(found.seat.id)) prompts.push({
			kind: "away",
			seat: found.seat.id,
			name: found.holderName ?? "",
			vacant: found.seat.holder === null,
			hero: heroNameOf(found.seat)
		});
		for (const seat of room.seats) if (seat.takenOver && !seat.away && seat.holder !== null) prompts.push({
			kind: "giveBack",
			seat: seat.id,
			name: seat.holderName ?? "",
			hero: heroNameOf(seat)
		});
		for (const request of room.requests) {
			if (selfAnswered(room, request)) continue;
			prompts.push({
				kind: "request",
				id: request.id,
				name: request.name,
				what: request.what,
				note: request.note
			});
		}
	} else if (room.myRequest && !(ownUndo && room.myRequest.what === "undo" && room.myRequest.status !== "declined")) prompts.push({
		kind: "answer",
		what: room.myRequest.what,
		status: room.myRequest.status,
		...ownUndo && room.myRequest.what === "undo" ? { own: true } : {}
	});
	return prompts;
}
/** The first prompt in words and buttons, or null when there is none. */
function promptViewOf(prompts, room = { settings: null }) {
	const prompt = prompts[0];
	if (!prompt) return null;
	const more = prompts.length - 1;
	switch (prompt.kind) {
		case "away": return {
			prompt,
			titleKey: prompt.vacant ? "prompt.vacant" : handoverOn(room) ? "prompt.away" : "prompt.awayWait",
			params: {
				name: prompt.name,
				hero: prompt.hero
			},
			detail: null,
			actions: [
				...handoverOn(room) ? [{
					id: "take-over",
					labelKey: "prompt.takeOver"
				}] : [],
				...handoverOn(room) ? [{
					id: "give",
					labelKey: "prompt.giveTo"
				}] : [],
				...roomChatOn(room) && !prompt.vacant ? [{
					id: "message",
					labelKey: "prompt.message"
				}] : [],
				{
					id: "wait",
					labelKey: "prompt.wait"
				}
			],
			more
		};
		case "giveBack": return {
			prompt,
			titleKey: "prompt.back",
			params: {
				name: prompt.name,
				hero: prompt.hero
			},
			detail: null,
			actions: [{
				id: "give-back",
				labelKey: "prompt.giveBack"
			}],
			more
		};
		case "request": return {
			prompt,
			titleKey: prompt.what === "undo" ? "prompt.asksUndo" : "prompt.asksChange",
			params: { name: prompt.name },
			detail: prompt.note === "" ? null : prompt.note,
			actions: [{
				id: "decline",
				labelKey: "prompt.decline"
			}, {
				id: "accept",
				labelKey: "prompt.accept"
			}],
			more
		};
		case "answer": {
			const asked = prompt.what === "undo" ? "undo" : "change";
			return {
				prompt,
				titleKey: prompt.status === "waiting" ? asked === "undo" ? "prompt.waitingUndo" : "prompt.waitingChange" : prompt.status === "accepted" ? asked === "undo" ? "prompt.acceptedUndo" : "prompt.acceptedChange" : asked === "undo" ? prompt.own ? "prompt.ownUndoFailed" : "prompt.declinedUndo" : "prompt.declinedChange",
				params: {},
				detail: null,
				actions: [{
					id: "dismiss",
					labelKey: "prompt.dismiss"
				}],
				more
			};
		}
	}
}
// src/view/live-watch-ui.ts
/**
* What the player sees of a live room (issue #876): the watcher badge on the board's top bar and "Copy watch link" in
* the pause menu. Plain functions over the live-room worker's status (`live/live-publisher.ts`'s `LiveStatus`), so the
* scenes only draw what these say.
*/
/**
* The top bar's watch control: there whenever a watch link exists (an eye, so it can be pressed to share the link), with
* the number beside it once anyone is watching. The eye and the number are drawn; no colour carries it.
*/
function watchBadgeOf(status) {
	if (!status.watchUrl) return null;
	return {
		count: status.watchers,
		label: status.watchers > 0 ? t("live.badge", { count: status.watchers }) : t("live.watchBadge")
	};
}
function watchToastOf(outcome, url) {
	if (outcome === "shared") return null;
	return outcome === "copied" ? t("live.toastCopied") : `${t("replay.link.manual")} ${url}`;
}
/** The watch link to offer in the pause menu while the room is open, else null (the item is not drawn). */
function pauseWatchLinkOf(status) {
	return status.watchUrl;
}
/** The pause item's words: its own, or "Link copied" for a moment after a copy. `short` is for a phone's compact cell. */
function watchLinkLabelOf(copied, short) {
	if (copied) return t("live.linkCopied");
	return t(short ? "live.copyLinkShort" : "live.copyLink");
}
/** Copies `url`; false when the browser refuses (the pause menu then has nothing to say it copied). */
async function copyWatchLink(url, copy = (text) => navigator.clipboard.writeText(text)) {
	try {
		await copy(url);
		return true;
	} catch {
		return false;
	}
}
export { watchToastOf as a, roomChatOn as c, watchLinkLabelOf as i, roomPromptsOf as l, pauseWatchLinkOf as n, handoverOn as o, watchBadgeOf as r, promptViewOf as s, copyWatchLink as t };
