// src/ui/toast-state.ts
/** In the order the sources first published: a source's toasts stay where they were while it shows others. */
var sources = /* @__PURE__ */ new Map();
var listeners = /* @__PURE__ */ new Set();
var notify = () => {
	for (const listener of [...listeners]) listener();
};
/** Publishes the toasts `source` shows now (none: it shows nothing). `handler` takes the presses on them. */
function setToasts(source, toasts, handler) {
	const was = sources.get(source);
	if (toasts.length === 0 && (!was || was.toasts.length === 0)) return;
	const json = JSON.stringify(toasts);
	if (was && was.json === json) {
		if (handler) was.handler = handler;
		return;
	}
	sources.set(source, {
		toasts,
		handler: handler ?? was?.handler ?? null,
		json
	});
	notify();
}
/** Every toast up, bottom first. */
function allToasts() {
	return [...sources.values()].flatMap((source) => source.toasts);
}
/** Hands a press on the toast `key` to the scene that published it. */
function pressToast(key, action) {
	for (const source of sources.values()) if (source.toasts.some((toast) => toast.key === key)) {
		source.handler?.(key, action);
		return;
	}
}
/** Calls `listener` whenever the toasts change; returns the function that stops listening. */
function onToastsChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
export { setToasts as i, onToastsChange as n, pressToast as r, allToasts as t };
