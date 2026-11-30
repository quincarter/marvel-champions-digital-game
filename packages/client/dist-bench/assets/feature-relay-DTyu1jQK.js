// src/dom/feature-owner.ts
var hosts = /* @__PURE__ */ new WeakMap();
/** Marks `host` as a screen element of the feature whose event is `event` (idempotent). */
function registerFeatureHost(host, event, options = {}) {
	hosts.set(host, {
		event,
		lightDom: options.lightDom === true
	});
}
/** The host instance that authored `control` and its feature's event name, or null when nobody did. */
function authoringHost(control) {
	const self = hosts.get(control);
	if (self) return {
		host: control,
		feature: self.event
	};
	let node = control;
	for (;;) {
		const root = node.getRootNode();
		const rooted = root instanceof ShadowRoot ? hosts.get(root.host) : void 0;
		if (rooted) return {
			host: root.host,
			feature: rooted.event
		};
		for (let up = node.parentElement; up; up = up.parentElement) {
			const entry = hosts.get(up);
			if (entry?.lightDom) return {
				host: up,
				feature: entry.event
			};
		}
		if (!(root instanceof ShadowRoot)) return null;
		node = root.host;
	}
}
/** Whether a press raised by `control` is `host`'s to take: `host` itself authored it, not a feature of the same name. */
function isAuthoredBy(control, host) {
	return control instanceof Element && authoringHost(control)?.host === host;
}
// src/dom/feature-schema.ts
/**
* The domain of a literal field, declared against the real type from both sides: a value the type does not allow, and a
* value of the type left out, both fail to compile. `oneOfAt<Detail, "chart-tab", "tab">()(["curve", "odds"])`.
*/
function oneOfAt() {
	return (values, optional) => ({
		oneOf: values,
		...optional ? { optional } : {}
	});
}
function defineFeature(event, schema) {
	return {
		event,
		schema
	};
}
/** A value's kind. A number that is NaN or infinite, a bigint and a symbol are no kind a field allows. */
function tagOf(value) {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	const kind = typeof value;
	if (kind === "bigint" || kind === "symbol") return "invalid";
	if (kind === "number") return Number.isFinite(value) ? "number" : "invalid";
	return kind;
}
function fits(spec, value) {
	if (Array.isArray(spec)) {
		const tags = spec;
		return tags.includes("any") || tagOf(value) !== "invalid" && tags.includes(tagOf(value));
	}
	const domain = spec;
	if (value === void 0) return domain.optional === true;
	return domain.oneOf.includes(value);
}
/** Whether `type` is one of the feature's own. */
function ownsType(feature, type) {
	return typeof type === "string" && Object.hasOwn(feature.schema, type);
}
/** Whether `value` is a payload of the feature: one of its `type`s, with every field of the kind the type says. */
function isFeatureDetail(feature, value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const record = value;
	if (!ownsType(feature, record["type"])) return false;
	const fields = feature.schema[record["type"]];
	if (!fields) return false;
	return Object.entries(fields).every(([name, spec]) => fits(spec, record[name]));
}
// src/dom/feature-relay.ts
/** An object with a string `type`: an action that already is the screen's detail. */
function typedDetailOf(action) {
	return typeof action === "object" && action !== null && typeof action.type === "string" ? action : null;
}
var FeatureRelay = class {
	#host;
	#feature;
	#options;
	constructor(host, feature, options = {}) {
		this.#host = host;
		this.#feature = feature;
		this.#options = options;
		registerFeatureHost(host, feature.event, { lightDom: options.lightDom });
		host.addController(this);
	}
	hostConnected() {
		this.#host.addEventListener("mc-pressed", this.#pressed);
		if (this.#options.button) this.#host.addEventListener("mc-press", this.#button);
		for (const name of Object.keys(this.#options.also ?? {})) this.#host.addEventListener(name, this.#other);
	}
	hostDisconnected() {
		this.#host.removeEventListener("mc-pressed", this.#pressed);
		this.#host.removeEventListener("mc-press", this.#button);
		for (const name of Object.keys(this.#options.also ?? {})) this.#host.removeEventListener(name, this.#other);
	}
	/** Raises the screen's event with `detail`. */
	say(detail) {
		this.#host.dispatchEvent(new CustomEvent(this.#feature.event, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	/** The detail if it is the feature's (owned `type`, well-formed); a malformed one of an owned `type` is reported. */
	#owned(detail) {
		if (!detail) return null;
		if (isFeatureDetail(this.#feature, detail)) return detail;
		if (ownsType(this.#feature, detail.type)) console.warn(`${this.#feature.event}: a malformed \`${detail.type}\` payload was ignored`, detail);
		return null;
	}
	/** Whether this feature authored the control that raised `event`: another feature's control is never taken, whatever its payload says. */
	#mine(event) {
		return isAuthoredBy(event.composedPath()[0], this.#host);
	}
	#pressed = (event) => {
		if (!this.#mine(event)) return;
		const named = (this.#options.detailOf ?? typedDetailOf)(event.detail.action);
		const detail = this.#owned(named);
		if (named && !detail) return;
		if (!detail && this.#options.keepUnknown) return;
		event.stopPropagation();
		if (detail) this.say(detail);
	};
	/** Only a press this screen maps to one of its own events is consumed; any other reaches whoever owns it, unread. */
	#button = (event) => {
		if (!this.#mine(event)) return;
		const origin = event.composedPath()[0];
		const key = origin instanceof HTMLElement ? origin.dataset.stop : void 0;
		const detail = this.#owned(key ? this.#options.button?.(key) ?? null : null);
		if (!detail) return;
		event.stopPropagation();
		this.say(detail);
	};
	#other = (event) => {
		if (!this.#mine(event)) return;
		const detail = this.#owned(this.#options.also?.[event.type]?.(event) ?? null);
		if (!detail) return;
		event.stopPropagation();
		this.say(detail);
	};
};
export { registerFeatureHost as a, oneOfAt as i, defineFeature as n, isFeatureDetail as r, FeatureRelay as t };
