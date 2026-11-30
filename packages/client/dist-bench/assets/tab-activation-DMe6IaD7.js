// src/dom/tab-activation.ts
/** The id of a tab this rail raised and the model still holds (stopping the event); null (untouched) otherwise. */
function ownedTabId(event, options) {
	const rail = event.currentTarget;
	if (!rail || event.composedPath()[0] !== rail) return null;
	const detail = event.detail;
	const id = detail?.id;
	if (typeof id !== "string") return null;
	const tab = options.tabs.find((candidate) => candidate.id === id);
	if (!tab || tab.disabled !== void 0 && tab.disabled !== false) return null;
	if (detail?.key !== (options.prefix ?? "tab:") + id) return null;
	event.stopPropagation();
	return id;
}
export { ownedTabId as t };
