// src/components/room-dialogs/room-dialogs.types.ts
var ROOM_DIALOG_EVENT = "mc-room-dialog";
var roomDialogEvent = (detail) => new CustomEvent(ROOM_DIALOG_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
export { roomDialogEvent as t };
