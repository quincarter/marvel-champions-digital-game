// src/ui/error-log.ts
var MAX_RECORDED = 10;
var recorded = [];
/** The most recent errors, newest last. Read by the debug snapshot. */
function recentErrors() {
	return recorded;
}
function recordError(cause, where) {
	const error = cause instanceof Error ? cause : new Error(String(cause));
	const last = recorded[recorded.length - 1];
	if (last && last.message === error.message && last.where === where) {
		last.count += 1;
		return;
	}
	recorded.push({
		at: (/* @__PURE__ */ new Date()).toISOString(),
		where,
		message: error.message,
		stack: (error.stack ?? "").split("\n").slice(0, 8).join("\n"),
		count: 1
	});
	if (recorded.length > MAX_RECORDED) recorded.shift();
	console.error(`[mc] ${where}:`, error);
}
/** The panel's text for a screen that threw while it was being drawn (pure, so it is tested without a DOM). */
function failedScreenText(sceneKeys, message) {
	return [
		`This screen (${sceneKeys.join(", ")}) could not be drawn.`,
		`Error: ${message}`,
		"Your game and saves are untouched. Go back to the title, or reload."
	].join("\n");
}
export { recentErrors as n, recordError as r, failedScreenText as t };
