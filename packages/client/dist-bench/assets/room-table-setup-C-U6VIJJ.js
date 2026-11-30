import { E as toSessionConfig } from "./setup-draft-DtQ6zPy2.js";
// src/view/room-table-setup.ts
/** A room seats one to four players. */
var ROOM_SEATS_MIN = 1;
var ROOM_SEATS_MAX = 4;
/** The seats a new lobby opens with. */
var ROOM_SEATS_DEFAULT = 2;
var clampSeatCount = (count) => Math.min(4, Math.max(1, Math.round(count)));
var table = {
	active: false,
	draft: null,
	seats: 2
};
/** The host is setting up a table for the room: Title's Back and Table setup's last button go to the lobby. */
var roomSetupActive = () => table.active;
function enterRoomSetup(seatCount = table.seats) {
	table.active = true;
	table.seats = clampSeatCount(seatCount);
}
/** The seats the table is being set up for. */
var roomSeatCount = () => table.seats;
/** Leaves room mode, keeping the draft. */
function leaveRoomSetup() {
	table.active = false;
}
/** The host finished the flow: the draft is kept for Start. */
function keepRoomDraft(draft) {
	table.draft = draft;
	table.active = false;
	draftListener?.(draft);
}
/** Told when the kept draft changes (`null` when forgotten): `platform/room.ts` publishes the plan to the room. */
var draftListener = null;
function setRoomDraftListener(listener) {
	draftListener = listener;
}
var roomDraft = () => table.draft;
/** Forgets the table (the room was left or closed). */
function clearRoomTable() {
	table.active = false;
	const had = table.draft !== null;
	table.draft = null;
	if (had) draftListener?.(null);
}
/** The seats of a lobby with `count` open seats (the room names them `s1`..`s4`; the hero is each deck's own). */
var seatSpecsOf = (count) => Array.from({ length: clampSeatCount(count) }, (_, index) => ({ id: `s${index + 1}` }));
/** The draft's seats while the table is set up: one placeholder per lobby seat, standing for a deck nobody has chosen yet. */
var placeholderSeats = (count) => Array.from({ length: clampSeatCount(count) }, (_, index) => `room-seat-${index + 1}`);
/** True for a seat id `placeholderSeats` made. */
var isPlaceholderSeat = (id) => id.startsWith("room-seat-");
/**
* The game's settings with no players: the draft (its seats set to the lobby's seat count) built the way a normal game
* is, with stand-in players only so `toSessionConfig` sees the right number of them (it reads nothing but the count to
* size the modular picks); the real players come from the seats' decks at Start (`live/room-start.ts`).
*/
function roomBaseConfig(draft, seatCount, scenario, tableRules) {
	const standIn = {
		identityCardId: "",
		deck: [],
		aspects: []
	};
	const seated = {
		...draft,
		seats: placeholderSeats(seatCount)
	};
	const { players: _players, ...base } = toSessionConfig(seated, Array.from({ length: clampSeatCount(seatCount) }, () => standIn), scenario, tableRules);
	return base;
}
export { clearRoomTable as a, keepRoomDraft as c, roomBaseConfig as d, roomDraft as f, setRoomDraftListener as g, seatSpecsOf as h, clampSeatCount as i, leaveRoomSetup as l, roomSetupActive as m, ROOM_SEATS_MAX as n, enterRoomSetup as o, roomSeatCount as p, ROOM_SEATS_MIN as r, isPlaceholderSeat as s, ROOM_SEATS_DEFAULT as t, placeholderSeats as u };
