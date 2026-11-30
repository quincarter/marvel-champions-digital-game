// src/view/room-mode-picker.ts
var ROOM_MODES = [
	"standard",
	"epic",
	"competitive"
];
var facts = (id) => [
	{
		label: "room.modes.who",
		text: `room.modes.${id}.who`
	},
	{
		label: "room.modes.how",
		text: `room.modes.${id}.how`
	},
	{
		label: "room.modes.different",
		text: `room.modes.${id}.different`
	},
	{
		label: "room.modes.length",
		text: `room.modes.${id}.length`
	}
];
var ROOM_MODE_COPY = {
	standard: {
		title: "epic.mode.standard",
		tagline: "room.modes.standard.tagline",
		facts: facts("standard"),
		art: ["rhino"]
	},
	epic: {
		title: "epic.mode.epic",
		tagline: "room.modes.epic.tagline",
		facts: facts("epic"),
		art: ["god-of-lies"]
	},
	competitive: {
		title: "comp.mode.competitive",
		tagline: "room.modes.competitive.tagline",
		facts: facts("competitive"),
		art: ["registration-iron-man", "resistance-captain-america"]
	}
};
/** The mode the info panel shows: what the pointer or focus is over, else the one picked. */
var modeInFocus = (picked, over) => over ?? picked;
export { ROOM_MODE_COPY as n, modeInFocus as r, ROOM_MODES as t };
