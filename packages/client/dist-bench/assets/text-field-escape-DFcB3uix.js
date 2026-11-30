import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
// src/scenes/text-field-escape.ts
function bindTextFieldEscape(scene, field, covered = () => false) {
	const leave = () => {
		scene.time.delayedCall(0, () => field()?.blur());
	};
	bindExtraInput(scene, {
		blocked: () => covered() || !(field()?.focused ?? false),
		intents: {
			cancel: leave,
			activate: leave,
			pause: leave
		}
	});
}
/**
* The same for a panel with several fields: one binding that leaves whichever field has the caret, read from the
* panel ActiveCaret (no search for the field, idle or typing). Bind it before the screen FocusRoute, as above.
*/
function bindCaretEscape(scene, caret, covered = () => false) {
	bindTextFieldEscape(scene, () => {
		const field = caret.field;
		return field ? {
			focused: true,
			blur: () => field.blurInput ? field.blurInput() : field.blur()
		} : null;
	}, covered);
}
export { bindTextFieldEscape as n, bindCaretEscape as t };
