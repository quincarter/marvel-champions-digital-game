// src/view/room-seat-note.ts
var note = null;
function setSeatNote(text, host) {
	note = text && host ? {
		text,
		host
	} : null;
}
/** The note for `host` (the replay on screen), or null. */
function seatNoteFor(host) {
	return note && host === note.host ? note.text : null;
}
export { setSeatNote as n, seatNoteFor as t };
