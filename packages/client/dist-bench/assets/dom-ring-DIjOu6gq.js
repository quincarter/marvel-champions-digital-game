import { M as onTap, S as uiLayer, _ as ringZIndex, j as onHold, m as DomRegion, v as sceneInputCovered, y as sceneLayerState } from "./input-DMPENlYx.js";
import { g as selectionRing } from "./tokens-73oS1jOt.js";
import { b as isColoredGlyphArt, v as glyphArtSource } from "./input-glyph-model-Bok7nXPn.js";
import { u as isTextEntry } from "./input-device-Dd1CTaHi.js";
// ../../node_modules/.pnpm/@lit+reactive-element@2.1.2/node_modules/@lit/reactive-element/css-tag.js
/**
* @license
* Copyright 2019 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var t$4 = globalThis;
var e$5 = t$4.ShadowRoot && (void 0 === t$4.ShadyCSS || t$4.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype;
var s$4 = Symbol();
var o$8 = /* @__PURE__ */ new WeakMap();
var n$5 = class {
	constructor(t, e, o) {
		if (this._$cssResult$ = !0, o !== s$4) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = t, this.t = e;
	}
	get styleSheet() {
		let t = this.o;
		const s = this.t;
		if (e$5 && void 0 === t) {
			const e = void 0 !== s && 1 === s.length;
			e && (t = o$8.get(s)), void 0 === t && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), e && o$8.set(s, t));
		}
		return t;
	}
	toString() {
		return this.cssText;
	}
};
var r$4 = (t) => new n$5("string" == typeof t ? t : t + "", void 0, s$4);
var i$6 = (t, ...e) => {
	return new n$5(1 === t.length ? t[0] : e.reduce((e, s, o) => e + ((t) => {
		if (!0 === t._$cssResult$) return t.cssText;
		if ("number" == typeof t) return t;
		throw Error("Value passed to 'css' function must be a 'css' function result: " + t + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
	})(s) + t[o + 1], t[0]), t, s$4);
};
var S$1 = (s, o) => {
	if (e$5) s.adoptedStyleSheets = o.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
	else for (const e of o) {
		const o = document.createElement("style"), n = t$4.litNonce;
		void 0 !== n && o.setAttribute("nonce", n), o.textContent = e.cssText, s.appendChild(o);
	}
};
var c$5 = e$5 ? (t) => t : (t) => t instanceof CSSStyleSheet ? ((t) => {
	let e = "";
	for (const s of t.cssRules) e += s.cssText;
	return r$4(e);
})(t) : t;
// ../../node_modules/.pnpm/@lit+reactive-element@2.1.2/node_modules/@lit/reactive-element/reactive-element.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var { is: i$5, defineProperty: e$4, getOwnPropertyDescriptor: h$3, getOwnPropertyNames: r$3, getOwnPropertySymbols: o$7, getPrototypeOf: n$4 } = Object, a$1 = globalThis, c$4 = a$1.trustedTypes, l$2 = c$4 ? c$4.emptyScript : "", p$2 = a$1.reactiveElementPolyfillSupport, d$2 = (t, s) => t, u$3 = {
	toAttribute(t, s) {
		switch (s) {
			case Boolean:
				t = t ? l$2 : null;
				break;
			case Object:
			case Array: t = null == t ? t : JSON.stringify(t);
		}
		return t;
	},
	fromAttribute(t, s) {
		let i = t;
		switch (s) {
			case Boolean:
				i = null !== t;
				break;
			case Number:
				i = null === t ? null : Number(t);
				break;
			case Object:
			case Array: try {
				i = JSON.parse(t);
			} catch (t) {
				i = null;
			}
		}
		return i;
	}
}, f$3 = (t, s) => !i$5(t, s), b$1 = {
	attribute: !0,
	type: String,
	converter: u$3,
	reflect: !1,
	useDefault: !1,
	hasChanged: f$3
};
Symbol.metadata ??= Symbol("metadata"), a$1.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var y$1 = class extends HTMLElement {
	static addInitializer(t) {
		this._$Ei(), (this.l ??= []).push(t);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(t, s = b$1) {
		if (s.state && (s.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((s = Object.create(s)).wrapped = !0), this.elementProperties.set(t, s), !s.noAccessor) {
			const i = Symbol(), h = this.getPropertyDescriptor(t, i, s);
			void 0 !== h && e$4(this.prototype, t, h);
		}
	}
	static getPropertyDescriptor(t, s, i) {
		const { get: e, set: r } = h$3(this.prototype, t) ?? {
			get() {
				return this[s];
			},
			set(t) {
				this[s] = t;
			}
		};
		return {
			get: e,
			set(s) {
				const h = e?.call(this);
				r?.call(this, s), this.requestUpdate(t, h, i);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(t) {
		return this.elementProperties.get(t) ?? b$1;
	}
	static _$Ei() {
		if (this.hasOwnProperty(d$2("elementProperties"))) return;
		const t = n$4(this);
		t.finalize(), void 0 !== t.l && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(d$2("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(d$2("properties"))) {
			const t = this.properties, s = [...r$3(t), ...o$7(t)];
			for (const i of s) this.createProperty(i, t[i]);
		}
		const t = this[Symbol.metadata];
		if (null !== t) {
			const s = litPropertyMetadata.get(t);
			if (void 0 !== s) for (const [t, i] of s) this.elementProperties.set(t, i);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (const [t, s] of this.elementProperties) {
			const i = this._$Eu(t, s);
			void 0 !== i && this._$Eh.set(i, t);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(s) {
		const i = [];
		if (Array.isArray(s)) {
			const e = new Set(s.flat(1 / 0).reverse());
			for (const s of e) i.unshift(c$5(s));
		} else void 0 !== s && i.push(c$5(s));
		return i;
	}
	static _$Eu(t, s) {
		const i = s.attribute;
		return !1 === i ? void 0 : "string" == typeof i ? i : "string" == typeof t ? t.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t) => t(this));
	}
	addController(t) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(t), void 0 !== this.renderRoot && this.isConnected && t.hostConnected?.();
	}
	removeController(t) {
		this._$EO?.delete(t);
	}
	_$E_() {
		const t = /* @__PURE__ */ new Map(), s = this.constructor.elementProperties;
		for (const i of s.keys()) this.hasOwnProperty(i) && (t.set(i, this[i]), delete this[i]);
		t.size > 0 && (this._$Ep = t);
	}
	createRenderRoot() {
		const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return S$1(t, this.constructor.elementStyles), t;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((t) => t.hostConnected?.());
	}
	enableUpdating(t) {}
	disconnectedCallback() {
		this._$EO?.forEach((t) => t.hostDisconnected?.());
	}
	attributeChangedCallback(t, s, i) {
		this._$AK(t, i);
	}
	_$ET(t, s) {
		const i = this.constructor.elementProperties.get(t), e = this.constructor._$Eu(t, i);
		if (void 0 !== e && !0 === i.reflect) {
			const h = (void 0 !== i.converter?.toAttribute ? i.converter : u$3).toAttribute(s, i.type);
			this._$Em = t, null == h ? this.removeAttribute(e) : this.setAttribute(e, h), this._$Em = null;
		}
	}
	_$AK(t, s) {
		const i = this.constructor, e = i._$Eh.get(t);
		if (void 0 !== e && this._$Em !== e) {
			const t = i.getPropertyOptions(e), h = "function" == typeof t.converter ? { fromAttribute: t.converter } : void 0 !== t.converter?.fromAttribute ? t.converter : u$3;
			this._$Em = e;
			const r = h.fromAttribute(s, t.type);
			this[e] = r ?? this._$Ej?.get(e) ?? r, this._$Em = null;
		}
	}
	requestUpdate(t, s, i, e = !1, h) {
		if (void 0 !== t) {
			const r = this.constructor;
			if (!1 === e && (h = this[t]), i ??= r.getPropertyOptions(t), !((i.hasChanged ?? f$3)(h, s) || i.useDefault && i.reflect && h === this._$Ej?.get(t) && !this.hasAttribute(r._$Eu(t, i)))) return;
			this.C(t, s, i);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(t, s, { useDefault: i, reflect: e, wrapped: h }, r) {
		i && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t) && (this._$Ej.set(t, r ?? s ?? this[t]), !0 !== h || void 0 !== r) || (this._$AL.has(t) || (this.hasUpdated || i || (s = void 0), this._$AL.set(t, s)), !0 === e && this._$Em !== t && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (t) {
			Promise.reject(t);
		}
		const t = this.scheduleUpdate();
		return null != t && await t, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (const [t, s] of this._$Ep) this[t] = s;
				this._$Ep = void 0;
			}
			const t = this.constructor.elementProperties;
			if (t.size > 0) for (const [s, i] of t) {
				const { wrapped: t } = i, e = this[s];
				!0 !== t || this._$AL.has(s) || void 0 === e || this.C(s, void 0, i, e);
			}
		}
		let t = !1;
		const s = this._$AL;
		try {
			t = this.shouldUpdate(s), t ? (this.willUpdate(s), this._$EO?.forEach((t) => t.hostUpdate?.()), this.update(s)) : this._$EM();
		} catch (s) {
			throw t = !1, this._$EM(), s;
		}
		t && this._$AE(s);
	}
	willUpdate(t) {}
	_$AE(t) {
		this._$EO?.forEach((t) => t.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(t) {
		return !0;
	}
	update(t) {
		this._$Eq &&= this._$Eq.forEach((t) => this._$ET(t, this[t])), this._$EM();
	}
	updated(t) {}
	firstUpdated(t) {}
};
y$1.elementStyles = [], y$1.shadowRootOptions = { mode: "open" }, y$1[d$2("elementProperties")] = /* @__PURE__ */ new Map(), y$1[d$2("finalized")] = /* @__PURE__ */ new Map(), p$2?.({ ReactiveElement: y$1 }), (a$1.reactiveElementVersions ??= []).push("2.1.2");
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/lit-html.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var t$3 = globalThis;
var i$4 = (t) => t;
var s$3 = t$3.trustedTypes;
var e$3 = s$3 ? s$3.createPolicy("lit-html", { createHTML: (t) => t }) : void 0;
var h$2 = "$lit$";
var o$6 = `lit$${Math.random().toFixed(9).slice(2)}$`;
var n$3 = "?" + o$6;
var r$2 = `<${n$3}>`;
var l$1 = document;
var c$3 = () => l$1.createComment("");
var a = (t) => null === t || "object" != typeof t && "function" != typeof t;
var u$2 = Array.isArray;
var d$1 = (t) => u$2(t) || "function" == typeof t?.[Symbol.iterator];
var f$2 = "[ 	\n\f\r]";
var v$1 = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g;
var _ = /-->/g;
var m$1 = />/g;
var p$1 = RegExp(`>|${f$2}(?:([^\\s"'>=/]+)(${f$2}*=${f$2}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g");
var g = /'/g;
var $ = /"/g;
var y = /^(?:script|style|textarea|title)$/i;
var x = (t) => (i, ...s) => ({
	_$litType$: t,
	strings: i,
	values: s
});
var b = x(1);
var w = x(2);
var E = Symbol.for("lit-noChange");
var A = Symbol.for("lit-nothing");
var C = /* @__PURE__ */ new WeakMap();
var P = l$1.createTreeWalker(l$1, 129);
function V(t, i) {
	if (!u$2(t) || !t.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return void 0 !== e$3 ? e$3.createHTML(i) : i;
}
var N = (t, i) => {
	const s = t.length - 1, e = [];
	let n, l = 2 === i ? "<svg>" : 3 === i ? "<math>" : "", c = v$1;
	for (let i = 0; i < s; i++) {
		const s = t[i];
		let a, u, d = -1, f = 0;
		for (; f < s.length && (c.lastIndex = f, u = c.exec(s), null !== u);) f = c.lastIndex, c === v$1 ? "!--" === u[1] ? c = _ : void 0 !== u[1] ? c = m$1 : void 0 !== u[2] ? (y.test(u[2]) && (n = RegExp("</" + u[2], "g")), c = p$1) : void 0 !== u[3] && (c = p$1) : c === p$1 ? ">" === u[0] ? (c = n ?? v$1, d = -1) : void 0 === u[1] ? d = -2 : (d = c.lastIndex - u[2].length, a = u[1], c = void 0 === u[3] ? p$1 : "\"" === u[3] ? $ : g) : c === $ || c === g ? c = p$1 : c === _ || c === m$1 ? c = v$1 : (c = p$1, n = void 0);
		const x = c === p$1 && t[i + 1].startsWith("/>") ? " " : "";
		l += c === v$1 ? s + r$2 : d >= 0 ? (e.push(a), s.slice(0, d) + h$2 + s.slice(d) + o$6 + x) : s + o$6 + (-2 === d ? i : x);
	}
	return [V(t, l + (t[s] || "<?>") + (2 === i ? "</svg>" : 3 === i ? "</math>" : "")), e];
};
var S = class S {
	constructor({ strings: t, _$litType$: i }, e) {
		let r;
		this.parts = [];
		let l = 0, a = 0;
		const u = t.length - 1, d = this.parts, [f, v] = N(t, i);
		if (this.el = S.createElement(f, e), P.currentNode = this.el.content, 2 === i || 3 === i) {
			const t = this.el.content.firstChild;
			t.replaceWith(...t.childNodes);
		}
		for (; null !== (r = P.nextNode()) && d.length < u;) {
			if (1 === r.nodeType) {
				if (r.hasAttributes()) for (const t of r.getAttributeNames()) if (t.endsWith(h$2)) {
					const i = v[a++], s = r.getAttribute(t).split(o$6), e = /([.?@])?(.*)/.exec(i);
					d.push({
						type: 1,
						index: l,
						name: e[2],
						strings: s,
						ctor: "." === e[1] ? I : "?" === e[1] ? L : "@" === e[1] ? z : H
					}), r.removeAttribute(t);
				} else t.startsWith(o$6) && (d.push({
					type: 6,
					index: l
				}), r.removeAttribute(t));
				if (y.test(r.tagName)) {
					const t = r.textContent.split(o$6), i = t.length - 1;
					if (i > 0) {
						r.textContent = s$3 ? s$3.emptyScript : "";
						for (let s = 0; s < i; s++) r.append(t[s], c$3()), P.nextNode(), d.push({
							type: 2,
							index: ++l
						});
						r.append(t[i], c$3());
					}
				}
			} else if (8 === r.nodeType) if (r.data === n$3) d.push({
				type: 2,
				index: l
			});
			else {
				let t = -1;
				for (; -1 !== (t = r.data.indexOf(o$6, t + 1));) d.push({
					type: 7,
					index: l
				}), t += o$6.length - 1;
			}
			l++;
		}
	}
	static createElement(t, i) {
		const s = l$1.createElement("template");
		return s.innerHTML = t, s;
	}
};
function M$1(t, i, s = t, e) {
	if (i === E) return i;
	let h = void 0 !== e ? s._$Co?.[e] : s._$Cl;
	const o = a(i) ? void 0 : i._$litDirective$;
	return h?.constructor !== o && (h?._$AO?.(!1), void 0 === o ? h = void 0 : (h = new o(t), h._$AT(t, s, e)), void 0 !== e ? (s._$Co ??= [])[e] = h : s._$Cl = h), void 0 !== h && (i = M$1(t, h._$AS(t, i.values), h, e)), i;
}
var R = class {
	constructor(t, i) {
		this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = i;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(t) {
		const { el: { content: i }, parts: s } = this._$AD, e = (t?.creationScope ?? l$1).importNode(i, !0);
		P.currentNode = e;
		let h = P.nextNode(), o = 0, n = 0, r = s[0];
		for (; void 0 !== r;) {
			if (o === r.index) {
				let i;
				2 === r.type ? i = new k(h, h.nextSibling, this, t) : 1 === r.type ? i = new r.ctor(h, r.name, r.strings, this, t) : 6 === r.type && (i = new Z(h, this, t)), this._$AV.push(i), r = s[++n];
			}
			o !== r?.index && (h = P.nextNode(), o++);
		}
		return P.currentNode = l$1, e;
	}
	p(t) {
		let i = 0;
		for (const s of this._$AV) void 0 !== s && (void 0 !== s.strings ? (s._$AI(t, s, i), i += s.strings.length - 2) : s._$AI(t[i])), i++;
	}
};
var k = class k {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(t, i, s, e) {
		this.type = 2, this._$AH = A, this._$AN = void 0, this._$AA = t, this._$AB = i, this._$AM = s, this.options = e, this._$Cv = e?.isConnected ?? !0;
	}
	get parentNode() {
		let t = this._$AA.parentNode;
		const i = this._$AM;
		return void 0 !== i && 11 === t?.nodeType && (t = i.parentNode), t;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(t, i = this) {
		t = M$1(this, t, i), a(t) ? t === A || null == t || "" === t ? (this._$AH !== A && this._$AR(), this._$AH = A) : t !== this._$AH && t !== E && this._(t) : void 0 !== t._$litType$ ? this.$(t) : void 0 !== t.nodeType ? this.T(t) : d$1(t) ? this.k(t) : this._(t);
	}
	O(t) {
		return this._$AA.parentNode.insertBefore(t, this._$AB);
	}
	T(t) {
		this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
	}
	_(t) {
		this._$AH !== A && a(this._$AH) ? this._$AA.nextSibling.data = t : this.T(l$1.createTextNode(t)), this._$AH = t;
	}
	$(t) {
		const { values: i, _$litType$: s } = t, e = "number" == typeof s ? this._$AC(t) : (void 0 === s.el && (s.el = S.createElement(V(s.h, s.h[0]), this.options)), s);
		if (this._$AH?._$AD === e) this._$AH.p(i);
		else {
			const t = new R(e, this), s = t.u(this.options);
			t.p(i), this.T(s), this._$AH = t;
		}
	}
	_$AC(t) {
		let i = C.get(t.strings);
		return void 0 === i && C.set(t.strings, i = new S(t)), i;
	}
	k(t) {
		u$2(this._$AH) || (this._$AH = [], this._$AR());
		const i = this._$AH;
		let s, e = 0;
		for (const h of t) e === i.length ? i.push(s = new k(this.O(c$3()), this.O(c$3()), this, this.options)) : s = i[e], s._$AI(h), e++;
		e < i.length && (this._$AR(s && s._$AB.nextSibling, e), i.length = e);
	}
	_$AR(t = this._$AA.nextSibling, s) {
		for (this._$AP?.(!1, !0, s); t !== this._$AB;) {
			const s = i$4(t).nextSibling;
			i$4(t).remove(), t = s;
		}
	}
	setConnected(t) {
		void 0 === this._$AM && (this._$Cv = t, this._$AP?.(t));
	}
};
var H = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(t, i, s, e, h) {
		this.type = 1, this._$AH = A, this._$AN = void 0, this.element = t, this.name = i, this._$AM = e, this.options = h, s.length > 2 || "" !== s[0] || "" !== s[1] ? (this._$AH = Array(s.length - 1).fill(/* @__PURE__ */ new String()), this.strings = s) : this._$AH = A;
	}
	_$AI(t, i = this, s, e) {
		const h = this.strings;
		let o = !1;
		if (void 0 === h) t = M$1(this, t, i, 0), o = !a(t) || t !== this._$AH && t !== E, o && (this._$AH = t);
		else {
			const e = t;
			let n, r;
			for (t = h[0], n = 0; n < h.length - 1; n++) r = M$1(this, e[s + n], i, n), r === E && (r = this._$AH[n]), o ||= !a(r) || r !== this._$AH[n], r === A ? t = A : t !== A && (t += (r ?? "") + h[n + 1]), this._$AH[n] = r;
		}
		o && !e && this.j(t);
	}
	j(t) {
		t === A ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
	}
};
var I = class extends H {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(t) {
		this.element[this.name] = t === A ? void 0 : t;
	}
};
var L = class extends H {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(t) {
		this.element.toggleAttribute(this.name, !!t && t !== A);
	}
};
var z = class extends H {
	constructor(t, i, s, e, h) {
		super(t, i, s, e, h), this.type = 5;
	}
	_$AI(t, i = this) {
		if ((t = M$1(this, t, i, 0) ?? A) === E) return;
		const s = this._$AH, e = t === A && s !== A || t.capture !== s.capture || t.once !== s.once || t.passive !== s.passive, h = t !== A && (s === A || e);
		e && this.element.removeEventListener(this.name, this, s), h && this.element.addEventListener(this.name, this, t), this._$AH = t;
	}
	handleEvent(t) {
		"function" == typeof this._$AH ? this._$AH.call(this.options?.host ?? this.element, t) : this._$AH.handleEvent(t);
	}
};
var Z = class {
	constructor(t, i, s) {
		this.element = t, this.type = 6, this._$AN = void 0, this._$AM = i, this.options = s;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(t) {
		M$1(this, t);
	}
};
var j$1 = {
	M: h$2,
	P: o$6,
	A: n$3,
	C: 1,
	L: N,
	R,
	D: d$1,
	V: M$1,
	I: k,
	H,
	N: L,
	U: z,
	B: I,
	F: Z
};
var B = t$3.litHtmlPolyfillSupport;
B?.(S, k), (t$3.litHtmlVersions ??= []).push("3.3.3");
var D = (t, i, s) => {
	const e = s?.renderBefore ?? i;
	let h = e._$litPart$;
	if (void 0 === h) {
		const t = s?.renderBefore ?? null;
		e._$litPart$ = h = new k(i.insertBefore(c$3(), t), t, void 0, s ?? {});
	}
	return h._$AI(t), h;
};
// ../../node_modules/.pnpm/lit-element@4.2.2/node_modules/lit-element/lit-element.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var s$2 = globalThis;
var i$3 = class extends y$1 {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		const t = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= t.firstChild, t;
	}
	update(t) {
		const r = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = D(r, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return E;
	}
};
i$3._$litElement$ = !0, i$3["finalized"] = !0, s$2.litElementHydrateSupport?.({ LitElement: i$3 });
var o$5 = s$2.litElementPolyfillSupport;
o$5?.({ LitElement: i$3 });
(s$2.litElementVersions ??= []).push("4.2.2");
// ../ui/src/shared/styles/base.styles.ts
/**
* Layer 1 of a component's styles: the box model, the body font and font smoothing. First in a component's
* `static styles` array, so every later layer and its own rules win over it.
*/
var BaseStyles = i$6`
  :host {
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
`;
// ../ui/src/shared/styles/ink-text.styles.ts
/** Ink words: the token a host's text takes unless a rule of its own says otherwise. */
var InkTextStyles = i$6`
  :host {
    color: var(--mc-text-ink);
  }
`;
// ../ui/src/shared/styles/scroller.styles.ts
/**
* A scrolling region (`class="scroller"`): native scrolling, contained, with the lists' ink scrollbar (a 12% ink track,
* a 60% ink thumb; ui/virtual-list.ts).
*/
var ScrollerStyles = i$6`
  .scroller {
    outline: none;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .scroller::-webkit-scrollbar {
    width: var(--mc-scrollbar-width, 6px);
  }
  .scroller::-webkit-scrollbar-track {
    background: color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
  }
  .scroller::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  @supports not selector(::-webkit-scrollbar) {
    .scroller {
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
    }
  }
`;
// ../ui/src/shared/theme.styles.ts
/**
* The look every component shares, from the design tokens (`styles/tokens.styles.ts`, on the document root): the shared
* layers in their order, `[BaseStyles, InkTextStyles, TypographyStyles, ScrollerStyles]`. A component that needs only
* some of them lists those layers itself, ahead of its own rules (ARCHITECTURE.md, "Style layers").
*/
var ThemeStyles = [
	BaseStyles,
	InkTextStyles,
	i$6`
  .display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    text-transform: uppercase;
  }
`,
	ScrollerStyles
];
// ../ui/src/shared/styles/block.styles.ts
/** A host that is a block (a custom element is inline until it says otherwise). */
var BlockStyles = i$6`
  :host {
    display: block;
  }
`;
i$6`
  .ink {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .paper {
    background: var(--mc-fill-parchment);
    border: var(--mc-border-width, 2px) solid var(--mc-line-ink);
  }
`;
// ../ui/src/shared/styles/press-surface.styles.ts
/**
* A focus stop that is pressed: the pointer cursor, no text selection or touch callout, no tap flash. For a host
* marked `data-stop`; a host that is always pressable adds `PressHostStyles`.
*/
var PressSurfaceStyles = i$6`
  :host([data-stop]) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;
/** A host that is always a press target, with or without a `data-stop`. */
var PressHostStyles = i$6`
  :host {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;
// ../ui/src/shared/styles/text-clip.styles.ts
/** One line that ends in an ellipsis rather than wrapping (`class="clip"`). */
var TextClipStyles = i$6`
  .clip {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
// ../ui/src/shared/styles/tile-type.styles.ts
/** A tile's type scale: a name in Bangers (`.display`), the small capitals caption and the body line. */
var TileTypeStyles = i$6`
  .display {
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1;
  }
  .caption {
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.2;
  }
  .body {
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.9;
  }
`;
// ../ui/src/components/mc-credits-list/mc-credits-list.styles.ts
/**
* The Phaser list's sizes and spacing: notice 13px, title 15px, body 12px and small 11px (the two small ones grow on
* desktop, `--mc-small-*`), lines about 1.38 apart, boxes 6px apart.
*/
var McCreditsListStyles = i$6`
  :host {
    display: block;
    height: 100%;
  }
  .scroller {
    height: 100%;
  }
  .rows {
    margin-right: 8px;
  }
  .notice {
    margin: 3px 0;
    padding: 8px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: 13px;
    line-height: 1.38;
    white-space: pre-line;
  }
  .section {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    height: 46px;
    padding-bottom: 8px;
    border-bottom: 2px solid var(--mc-line-ink);
    margin-bottom: 4px;
  }
  .section h2 {
    margin: 0;
    font-size: 24px;
    line-height: 1;
    letter-spacing: 1px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([phone]) .section h2 {
    font-size: 20px;
  }
  .section .count {
    font-size: 13px;
    font-weight: 800;
    opacity: 0.75;
  }
  .entry {
    margin: 3px 0;
    padding: 5px 10px 7px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    overflow-wrap: anywhere;
  }
  .entry p {
    margin: 0;
    line-height: 1.38;
  }
  .entry .title {
    font-size: 15px;
    font-weight: 800;
  }
  .entry .body {
    font-size: var(--mc-small-12, 12px);
    opacity: 0.95;
  }
  .entry .small {
    font-size: var(--mc-small-11, 11px);
    opacity: 0.75;
  }
`;
// ../ui/src/components/mc-credits-list/McCreditsList.ts
/**
* # Credits list
* The Art & Credits screen's scrolling list: the fan-project notice, then a titled section per group, each entry a
* boxed row. Read-only: nothing in it is a control, so a swipe that lifts over a row fires nothing.
*
* @element mc-credits-list
* @attr phone - The phone layout's smaller section titles.
*/
var McCreditsList = class extends i$3 {
	static styles = [ThemeStyles, McCreditsListStyles];
	static properties = {
		rows: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.rows = [];
		this.phone = false;
	}
	/** The scrolling element, for paging, the right stick and keeping a focused entry in view. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** The element drawn for row `index`, for the focus ring. */
	rowElement(index) {
		return this.renderRoot.querySelector(`[data-row="${index}"]`);
	}
	render() {
		return b`<div class="scroller">
      <div class="rows">${this.rows.map((row, index) => this.#row(row, index))}</div>
    </div>`;
	}
	#row(row, index) {
		if (row.kind === "notice") return b`<div class="notice" data-row=${index}>${row.text}</div>`;
		if (row.kind === "section") return b`<div class="section" data-row=${index}>
        <h2 class="display">${row.title}</h2>
        <span class="count">${row.count}</span>
      </div>`;
		return b`<div class="entry" data-row=${index}>
      <p class="title">${row.title}</p>
      ${row.lines.length > 0 ? row.lines.map((line) => b`<p class=${line.tone}>${line.text}</p>`) : A}
    </div>`;
	}
};
// ../ui/src/components/mc-credits-list/mc-credits-list.ts
if (!customElements.get("mc-credits-list")) customElements.define("mc-credits-list", McCreditsList);
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directive-helpers.js
/**
* @license
* Copyright 2020 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var { I: t$2 } = j$1, i$2 = (o) => o, r$1 = (o) => void 0 === o.strings, s$1 = () => document.createComment(""), v = (o, n, e) => {
	const l = o._$AA.parentNode, d = void 0 === n ? o._$AB : n._$AA;
	if (void 0 === e) e = new t$2(l.insertBefore(s$1(), d), l.insertBefore(s$1(), d), o, o.options);
	else {
		const t = e._$AB.nextSibling, n = e._$AM, c = n !== o;
		if (c) {
			let t;
			e._$AQ?.(o), e._$AM = o, void 0 !== e._$AP && (t = o._$AU) !== n._$AU && e._$AP(t);
		}
		if (t !== d || c) {
			let o = e._$AA;
			for (; o !== t;) {
				const t = i$2(o).nextSibling;
				i$2(l).insertBefore(o, d), o = t;
			}
		}
	}
	return e;
}, u$1 = (o, t, i = o) => (o._$AI(t, i), o), m = {}, p = (o, t = m) => o._$AH = t, M = (o) => o._$AH, h$1 = (o) => {
	o._$AR(), o._$AA.remove();
};
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directive.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var t$1 = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
};
var e$1 = (t) => (...e) => ({
	_$litDirective$: t,
	values: e
});
var i$1 = class {
	constructor(t) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(t, e, i) {
		this._$Ct = t, this._$AM = e, this._$Ci = i;
	}
	_$AS(t, e) {
		return this.update(t, e);
	}
	update(t, e) {
		return this.render(...e);
	}
};
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/async-directive.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var s = (i, t) => {
	const e = i._$AN;
	if (void 0 === e) return !1;
	for (const i of e) i._$AO?.(t, !1), s(i, t);
	return !0;
};
var o$4 = (i) => {
	let t, e;
	do {
		if (void 0 === (t = i._$AM)) break;
		e = t._$AN, e.delete(i), i = t;
	} while (0 === e?.size);
};
var r = (i) => {
	for (let t; t = i._$AM; i = t) {
		let e = t._$AN;
		if (void 0 === e) t._$AN = e = /* @__PURE__ */ new Set();
		else if (e.has(i)) break;
		e.add(i), c$1(t);
	}
};
function h(i) {
	void 0 !== this._$AN ? (o$4(this), this._$AM = i, r(this)) : this._$AM = i;
}
function n$1(i, t = !1, e = 0) {
	const r = this._$AH, h = this._$AN;
	if (void 0 !== h && 0 !== h.size) if (t) if (Array.isArray(r)) for (let i = e; i < r.length; i++) s(r[i], !1), o$4(r[i]);
	else null != r && (s(r, !1), o$4(r));
	else s(this, i);
}
var c$1 = (i) => {
	i.type == t$1.CHILD && (i._$AP ??= n$1, i._$AQ ??= h);
};
var f = class extends i$1 {
	constructor() {
		super(...arguments), this._$AN = void 0;
	}
	_$AT(i, t, e) {
		super._$AT(i, t, e), r(this), this.isConnected = i._$AU;
	}
	_$AO(i, t = !0) {
		i !== this.isConnected && (this.isConnected = i, i ? this.reconnected?.() : this.disconnected?.()), t && (s(this, i), o$4(this));
	}
	setValue(t) {
		if (r$1(this._$Ct)) this._$Ct._$AI(t, this);
		else {
			const i = [...this._$Ct._$AH];
			i[this._$Ci] = t, this._$Ct._$AI(i, this, 0);
		}
	}
	disconnected() {}
	reconnected() {}
};
// ../ui/src/shared/press/activation.ts
/**
* The events some activation owner already took: the nearest owner of an event wins, so a press on an actionable part
* inside another actionable element runs the part's handler and never also the parent's, on every path (pointer, click, key).
*/
var claimed = /* @__PURE__ */ new WeakSet();
function claim(event) {
	if (claimed.has(event)) return false;
	claimed.add(event);
	return true;
}
/**
* The gesture claims: the nearest activation element of any kind owns a press's hold and a context-menu event, separately
* from the tap claim (a hold-only picture owns the gesture but never the tap). An ancestor that is not the nearest owner
* times no hold, so it never consumes a release that belongs to a nested control, and a context-menu event is claimed by
* the event itself, not by what the last pointer did.
*/
var gestureClaimed = /* @__PURE__ */ new WeakSet();
function claimGesture(event) {
	if (gestureClaimed.has(event)) return false;
	gestureClaimed.add(event);
	return true;
}
/**
* The one activation path of every press control (`McPress`, `McButton`, `tapped()`, a client screen's `data-action`
* parts): pointer taps (`onTap`: never the lift that ends a swipe), a hold or right-click (`onHold`), a synthesized
* click (`detail` 0: the focus route's `element.click()`, assistive technology), and, where asked, Enter / Space on the
* focused element. Availability is decided here once: `enabled()` for a press, `enabled()` or `inspectWhenDisabled()`
* for an Inspect. Returns the handle that re-reads the hold and removes everything.
*/
function bindActivation(element, options) {
	const enabled = () => options.enabled?.() ?? true;
	const mayInspect = () => enabled() || (options.inspectWhenDisabled?.() ?? false);
	const takesPress = options.onPress !== void 0;
	/** Whether this element is the nearest press owner of the press now under way (set at the pointer's press). */
	let owns = true;
	/** Whether it is the nearest owner of the gesture (a hold), set at the same press. */
	let ownsGesture = true;
	const down = (event) => {
		ownsGesture = claimGesture(event);
		owns = takesPress && claim(event);
	};
	/** The context-menu event's owner, decided by the event itself and before the hold listener asks. */
	let ownsMenu = true;
	const menu = (event) => {
		ownsMenu = claimGesture(event);
	};
	element.addEventListener("pointerdown", down);
	element.addEventListener("contextmenu", menu);
	const stopTap = takesPress ? onTap(element, () => {
		if (owns && enabled()) options.onPress?.("pointer");
	}, { enabled: () => owns && enabled() }) : () => void 0;
	const click = (event) => {
		if (!claim(event)) return;
		if (event.detail !== 0 || !enabled()) return;
		options.onPress?.("click");
	};
	if (takesPress && options.clicks !== false) element.addEventListener("click", click);
	const key = (event) => {
		if (event.key !== "Enter" && event.key !== " ") return;
		if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
		if (event.composedPath()[0] !== element || !claim(event)) return;
		event.preventDefault();
		event.stopPropagation();
		if (enabled()) options.onPress?.("keyboard");
	};
	if (takesPress && options.keyboard) element.addEventListener("keydown", key);
	let stopHold = null;
	const sync = () => {
		const wants = options.onHold !== void 0 && (options.wantsHold?.() ?? true);
		if (wants && !stopHold) stopHold = onHold(element, (event) => {
			if (!mayInspect()) return false;
			return options.onHold?.(event.type === "contextmenu" ? "menu" : "hold") !== false;
		}, {
			arm: () => ownsGesture,
			menu: () => ownsMenu
		});
		else if (!wants && stopHold) {
			stopHold();
			stopHold = null;
		}
	};
	sync();
	return {
		sync,
		dispose: () => {
			stopTap();
			stopHold?.();
			stopHold = null;
			element.removeEventListener("pointerdown", down);
			element.removeEventListener("contextmenu", menu);
			element.removeEventListener("click", click);
			element.removeEventListener("keydown", key);
		}
	};
}
// ../ui/src/shared/tapped.ts
/**
* `<div ${tapped(fn)}>`: `fn` runs on a tap on the element (`shared/tap.ts`), never on the lift that ends a swipe.
* `<div ${tapped(fn, hold)}>` also runs `hold` for a press-and-hold or a right-click (`onHold`), and the release that
* ended a hold is then not a tap. `{ click: true }` also runs `fn` for a synthesized click (a `data-stop` part the route
* presses with `click()`, a screen reader's activation), so a template never writes its own `@click` with a `detail`
* check. It is the same activation path `McPress` uses (`shared/press/activation.ts`): the nearest actionable element
* takes a press, and the listeners go when the element leaves the page and return when it is attached again.
*/
var TappedDirective = class extends f {
	#activation = null;
	#element = null;
	#handler = () => void 0;
	#hold;
	#options = {};
	constructor(part) {
		super(part);
		if (part.type !== t$1.ELEMENT) throw new Error("tapped() goes on an element");
	}
	render(_handler, _hold, _options) {
		return A;
	}
	update(part, [handler, hold, options]) {
		this.#handler = handler;
		this.#hold = hold;
		this.#options = options ?? {};
		this.#element = part.element;
		this.#listen();
		return A;
	}
	#listen() {
		const element = this.#element;
		if (!element) return;
		this.#activation ??= bindActivation(element, {
			enabled: () => this.#options.enabled?.() ?? true,
			onPress: () => this.#handler(),
			onHold: () => this.#hold?.(),
			wantsHold: () => this.#hold !== void 0,
			clicks: this.#options.click === true
		});
		this.#activation.sync();
	}
	disconnected() {
		this.#activation?.dispose();
		this.#activation = null;
	}
	reconnected() {
		this.#listen();
	}
};
var tapped = e$1(TappedDirective);
// ../ui/src/components/mc-aspect-chip/mc-aspect-chip.styles.ts
/**
* The aspect chip: the aspect's printed frame color with its name on it, a 1px ink border, a label-role word
* (Public Sans 800, tracked, capitals). The fill and the word's ink come from the layer's `--mc-fill-<aspect>` and
* `--mc-text-on-<aspect>` (the same stamp the Phaser chip draws); neither is remapped in dark mode.
*/
var McAspectChipStyles = i$6`
  :host {
    display: inline-block;
    vertical-align: top;
  }
  .chip {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--chip-height, 18px);
    padding: 0 7px;
    background: var(--chip-fill, var(--mc-fill-spent));
    color: var(--chip-ink, var(--mc-text-ink));
    border: 1px solid var(--mc-line-ink);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--chip-size, 10px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    line-height: 1;
    user-select: none;
  }
  button.chip {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
`;
// ../ui/src/components/mc-aspect-chip/McAspectChip.ts
/**
* # Aspect chip
* The aspect badge the Phaser screens draw (`ui/aspect-chips.ts`) as a web component: the aspect's frame color with
* its translated name on it (never color alone). Decorative by default (no role); with `pressable` it is a button
* pressed only by a tap (`shared/tapped.ts`) and raises `mc-activate`.
*
* @element mc-aspect-chip
* @attr aspect - justice | aggression | leadership | protection | pool | basic: picks the fill and the word's ink.
* @attr label - The aspect's name, already translated.
* @attr height - The chip's height in px (18).
* @attr size - The label's font size in px (10).
* @attr pressable - Makes the chip a button.
* @fires mc-activate - A tap on a pressable chip; `detail.key` is its `value`.
*/
var McAspectChip = class extends i$3 {
	static styles = [ThemeStyles, McAspectChipStyles];
	static properties = {
		aspect: {
			type: String,
			reflect: true
		},
		label: { type: String },
		height: { type: Number },
		size: { type: Number },
		pressable: {
			type: Boolean,
			reflect: true
		},
		value: { type: String }
	};
	constructor() {
		super();
		this.aspect = "basic";
		this.label = "";
		this.height = 18;
		this.size = 10;
		this.pressable = false;
		this.value = "";
	}
	#activate = () => {
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: this.value },
			bubbles: true,
			composed: true
		}));
	};
	render() {
		const style = [
			`--chip-fill:var(--mc-fill-${this.aspect}, var(--mc-fill-spent))`,
			`--chip-ink:var(--mc-text-on-${this.aspect}, var(--mc-text-ink))`,
			`--chip-height:${this.height}px`,
			`--chip-size:${this.size}px`
		].join(";");
		return this.pressable ? b`<button type="button" class="chip" tabindex="-1" style=${style} ${tapped(this.#activate)}>
          ${this.label}
        </button>` : b`<span class="chip" style=${style}>${this.label}</span>`;
	}
};
// ../ui/src/components/mc-aspect-chip/mc-aspect-chip.ts
if (!customElements.get("mc-aspect-chip")) customElements.define("mc-aspect-chip", McAspectChip);
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/if-defined.js
/**
* @license
* Copyright 2018 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var o$3 = (o) => o ?? A;
// ../ui/src/shared/press/press-semantics.ts
var newOwnership = () => ({ written: /* @__PURE__ */ new Map() });
/**
* Sets (or, for `null`, removes) one attribute, unless the owner of the element put a different value there by hand
* (`<mc-chip aria-pressed="true">`, a role set in `connectedCallback`): a hand-set attribute is the owner's and is kept.
*/
function sync(host, own, name, value) {
	const current = host.getAttribute(name);
	const mine = own.written.get(name) ?? null;
	if (current !== null && current !== mine) return;
	if (value === null) {
		if (current !== null) host.removeAttribute(name);
		own.written.delete(name);
	} else {
		host.setAttribute(name, value);
		own.written.set(name, value);
	}
}
var flag = (value) => value === void 0 ? null : value ? "true" : "false";
/** Applies `semantics` to `host`; `own` remembers what it wrote (one per host). */
function syncSemantics(host, semantics, own) {
	sync(host, own, "role", semantics.role);
	sync(host, own, "aria-checked", flag(semantics.checked));
	sync(host, own, "aria-pressed", flag(semantics.pressed));
	sync(host, own, "aria-disabled", semantics.disabled ? "true" : null);
	sync(host, own, "aria-readonly", semantics.readonly ? "true" : null);
}
// ../ui/src/shared/press/press.controller.ts
/**
* Lit reactive controller over `bindActivation`: binds the host's activation path when it connects, re-reads its hold
* after each update, applies its accessibility semantics, and removes everything when it disconnects (binding again when
* it is re-attached). A component never registers a pointer, click or key listener of its own.
*/
var PressController = class {
	#host;
	#options;
	#activation = null;
	#written = newOwnership();
	constructor(host, options) {
		this.#host = host;
		this.#options = options;
		host.addController(this);
	}
	hostConnected() {
		this.#activation ??= bindActivation(this.#host, this.#options);
		this.#semantics();
	}
	hostUpdated() {
		this.#activation?.sync();
		this.#semantics();
	}
	hostDisconnected() {
		this.#activation?.dispose();
		this.#activation = null;
	}
	#semantics() {
		if (this.#options.semantics) syncSemantics(this.#host, this.#options.semantics(), this.#written);
	}
};
// ../ui/src/components/mc-button/mc-button.styles.ts
/**
* The client's widget state matrix (`ui/theme.ts`'s `skin`): rest, hover, selected and unavailable for each kind.
* Phaser strokes a control's border centered on its edge; an outline offset by half its width does the same.
* "Dim, don't hide": an unavailable control stays in place at 40% ink, dashed when quiet.
*/
var McButtonStyles = i$6`
  :host {
    display: block;
    --stroke: 2.5px;
    /* The tap-height floor (below). A compact control by design (a chip, a stepper arrow, a tab in a short rail) opts out
       with --mc-button-min-height: 0 on itself or its row; a container that merely sizes the button (a stretched flex
       or grid cell, a percentage of an auto parent, a top bar's end slot) can never squash it below a thumb's reach. */
    --mc-min-h: var(--mc-button-min-height, 44px);
    /* A screen may tint a resting button (an aspect chip in its printed frame color); chosen and hover look as ever. */
    --fill: var(--mc-tint-fill, var(--mc-fill-paper));
    --ink: var(--mc-tint-ink, var(--mc-text-ink));
    --line: var(--mc-line-ink);
    --ink-alpha: 1;
  }
  /* Primary, secondary and onInk buttons never collapse below 44px. A hugging chip, a quiet or a rail button has no floor
     of its own, and a wrapper (a hint button) may set one on the host from outside. */
  :host(:not([hug]):not([kind="quiet"]):not([kind="rail"])) {
    min-block-size: var(--mc-min-h);
  }
  button {
    all: unset;
    box-sizing: border-box;
    /* The button's height: 100% resolves against an auto host as auto, so the host's floor alone would not reach it: the
       button takes the host's own, whoever set it. */
    min-block-size: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    padding: 0 6px;
    background: var(--fill);
    outline: var(--stroke) solid var(--line);
    outline-offset: calc(var(--stroke) / -2);
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .label {
    color: var(--ink);
    opacity: var(--ink-alpha);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-button-size, var(--mc-small-9, 9px));
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    /* A glyph beside the word slides it over (the sheet sets the shift; it eases like the glyph does). */
    transform: translateX(var(--mc-label-shift, 0px));
    transition: transform var(--mc-label-ms, 180ms) cubic-bezier(0.5, 1, 0.89, 1);
  }
  :host([still]) .label {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .label {
      transition: none;
    }
  }
  /* Bangers labels: the back button, a call to action. */
  :host([display]) .label {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 2px;
  }

  /* A row title (the client's rowTitle type): its own case, no tracking. */
  :host([plain]) .label {
    text-transform: none;
    letter-spacing: 0;
  }

  /* A label that wraps onto a second line (a built game's name on the Continue row). */
  :host([wrap]) .label {
    white-space: normal;
    text-align: center;
    line-height: 1.2;
    text-overflow: clip;
  }
  /*
   * A row button (a call to action with a second line, the Saga's and the Cover's): the title at the left over the
   * subtitle, a chevron at the right. The text takes the button's own ink, so it follows hover and unavailable. A glyph
   * hung at the left (a hint button) keeps its room through --mc-label-inset.
   */
  :host([row]) button {
    justify-content: flex-start;
    gap: 8px;
    padding: 0 14px 0 16px;
  }
  .text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    flex: 1 1 auto;
    min-width: 0;
    margin-left: var(--mc-label-inset, 0px);
  }
  :host([row]) .label {
    margin-left: 0;
    transform: none;
    max-width: 100%;
  }
  .sub {
    color: var(--ink);
    opacity: calc(var(--ink-alpha) * 0.75);
    font-family: var(--mc-font-body);
    font-weight: 700;
    font-size: 12px;
    line-height: 1.4;
    margin-top: 2px;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([subtitle-label]) .sub {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1px;
    text-transform: uppercase;
    opacity: calc(var(--ink-alpha) * 0.5);
  }
  .chevron {
    flex: 0 0 auto;
    color: var(--ink);
    opacity: var(--ink-alpha);
    font-family: var(--mc-font-display);
    font-size: 20px;
    line-height: 1;
  }
  /* Room kept clear at the left edge (an icon beside the label): the label centres in what is left. */
  .label {
    margin-left: var(--mc-label-inset, 0px);
  }

  :host([kind="secondary"][selected]) {
    --fill: var(--mc-fill-ink);
    --ink: var(--mc-text-paper);
  }

  :host([kind="quiet"]) {
    --stroke: 2px;
    --ink-alpha: 0.75;
  }

  /* A call to action owns its label: one size and the paper ink on the red fill at every breakpoint, whatever a screen
     sets as --mc-button-size (a screen that needs a smaller one is not a primary call to action). A disabled one is
     paper with ink, as the disabled rule below says. */
  :host([kind="primary"][display]) .label {
    font-size: var(--mc-primary-label-size, 22px);
  }
  :host([kind="primary"]) {
    --stroke: 3px;
    --fill: var(--mc-fill-red);
    --ink: var(--mc-text-paper);
    --line: var(--mc-line-red);
  }

  :host([kind="onInk"]) {
    --fill: var(--mc-fill-ink);
    --ink: var(--mc-text-paper);
    --line: var(--mc-line-paper);
  }
  :host([kind="onInk"][selected]) {
    --fill: var(--mc-fill-red);
    --line: var(--mc-line-red);
  }

  /* A tab cell in a recessed rail: parchment at rest, the active tab an ink fill (never an underline). */
  :host([kind="rail"]) {
    --stroke: 2px;
    --fill: var(--mc-fill-parchment);
    --ink-alpha: 0.6;
  }
  :host([kind="rail"][selected]) {
    --fill: var(--mc-fill-ink);
    --ink: var(--mc-text-paper);
    --ink-alpha: 1;
  }

  /* A chip: as wide as its word, with room each side. */
  :host([hug]) button {
    padding: 0 14px;
  }
  :host([hug]) .label {
    overflow: visible;
    text-overflow: clip;
  }

  :host([disabled]) {
    --ink-alpha: var(--mc-disabled-alpha, 0.5);
  }
  :host([disabled]) button {
    cursor: default;
  }
  :host([kind="primary"][disabled]) {
    --fill: var(--mc-fill-paper);
    --ink: var(--mc-text-ink);
    --line: var(--mc-line-ink);
  }
  :host([kind="onInk"][disabled]) {
    --fill: var(--mc-fill-ink);
    --line: var(--mc-line-paper);
  }
  :host([kind="quiet"][disabled]) button,
  :host([kind="rail"][disabled]) button {
    outline-style: dashed;
  }
  /* A switch that is on carries a second, paper frame inside its border (paintOnFrame in the client). */
  :host([framed]) button {
    box-shadow:
      inset 0 0 0 1.5px var(--fill),
      inset 0 0 0 4.5px var(--mc-line-paper);
  }

  /* Hover only where there is one: on a phone a tapped button would keep its hover look after the tap. */
  @media (hover: hover) {
    :host([kind="secondary"]:hover:not([disabled])) {
      --fill: var(--mc-fill-ink);
      --ink: var(--mc-text-paper);
    }
    :host([kind="quiet"]:hover:not([disabled])) {
      --fill: var(--mc-fill-parchment);
      --ink-alpha: 1;
    }
    :host([kind="primary"]:hover:not([disabled])) {
      --fill: var(--mc-fill-red-deep);
      --line: var(--mc-line-red-deep);
    }
    :host([kind="onInk"]:hover:not([disabled])) {
      --fill: var(--mc-fill-red);
      --line: var(--mc-line-red);
    }
  }
`;
// ../ui/src/components/mc-button/McButton.ts
/**
* # Button
* The client's `McButton` as a web component: the same kinds and states, pressed only by a tap (press and release on
* it, nothing scrolled between: `shared/tap.ts`), never by the lift that ends a swipe. It takes no keyboard focus of
* its own: the game's focus route (keyboard and pad) presses it through the scene.
*
* @element mc-button
* @attr kind - primary | secondary | quiet | onInk | rail (a tab cell: parchment, an ink fill when selected)
* @attr selected - The control's on / chosen state.
* @attr hug - The button is as wide as its word (a chip): the label is never shrunk to fit, the button pads it instead.
* @attr still - No label slide when a glyph makes room (reduced motion).
* @attr accessible-label - What a screen reader says when the label is a symbol (translated by the owner).
* @attr disabled - Unavailable: kept in place, dimmed, presses do nothing. `reason` says why, as a tooltip.
* @attr pressable - With `disabled`: still dimmed, but a tap raises `mc-press` (the screen says why it does nothing).
* @attr framed - The inner paper frame an "on" switch carries.
* @attr display - A Bangers label.
* @attr row - A call to action with a second line: the label at the left over `subtitle`, a `chevron` at the right.
* @attr subtitle-label - A row's subtitle as a small tracked caption.
* @attr plain - A label in its own case, with no tracking (a row title, as against the capitals of a label).
* @fires mc-press - A tap on an enabled button.
*/
var McButton = class extends i$3 {
	static styles = [ThemeStyles, McButtonStyles];
	static properties = {
		kind: {
			type: String,
			reflect: true
		},
		label: { type: String },
		selected: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		pressable: {
			type: Boolean,
			reflect: true
		},
		framed: {
			type: Boolean,
			reflect: true
		},
		display: {
			type: Boolean,
			reflect: true
		},
		plain: {
			type: Boolean,
			reflect: true
		},
		wrap: {
			type: Boolean,
			reflect: true
		},
		still: {
			type: Boolean,
			reflect: true
		},
		hug: {
			type: Boolean,
			reflect: true
		},
		reason: { type: String },
		row: {
			type: Boolean,
			reflect: true
		},
		subtitle: { type: String },
		subtitleLabel: {
			type: Boolean,
			reflect: true,
			attribute: "subtitle-label"
		},
		chevron: { type: Boolean },
		accessibleLabel: {
			type: String,
			attribute: "accessible-label"
		}
	};
	#resize = null;
	#frame = 0;
	constructor() {
		super();
		this.kind = "secondary";
		this.label = "";
		this.selected = false;
		this.disabled = false;
		this.pressable = false;
		this.framed = false;
		this.display = false;
		this.plain = false;
		this.wrap = false;
		this.still = false;
		this.hug = false;
		this.reason = "";
		this.row = false;
		this.subtitle = "";
		this.subtitleLabel = false;
		this.chevron = false;
		this.accessibleLabel = "";
	}
	/**
	* The one activation path (`shared/press/activation.ts`), as every `McPress` control: a tap, the focus route's `click()`
	* (`detail` 0) and a click an assistive technology dispatches on the inner `<button>` all raise `mc-press`, the
	* compatibility event this element keeps (`McPress` controls raise `mc-pressed` with an `action`). Its inner `<button>`
	* answers Enter and Space itself, so the controller does not also listen for keys.
	*/
	activation = new PressController(this, {
		enabled: () => !this.disabled || this.pressable,
		onPress: () => this.dispatchEvent(new CustomEvent("mc-press", {
			bubbles: true,
			composed: true
		}))
	});
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => {
				cancelAnimationFrame(this.#frame);
				this.#frame = requestAnimationFrame(() => {
					if (this.isConnected) this.#fit();
				});
			});
			document.fonts?.ready.then(() => {
				if (this.isConnected) this.#fit();
			});
			this.#resize.observe(this);
		}
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		cancelAnimationFrame(this.#frame);
		this.#resize?.disconnect();
		this.#resize = null;
	}
	updated() {
		this.#fit();
	}
	/**
	* The host is not focusable itself: real focus goes to its inner button. A focus route that moves to this stop
	* (`stop.element.focus()`) would otherwise leave the browser's focus on the previous stop, whose own Enter handler
	* then answers the key meant for this one.
	*/
	focus(options) {
		this.renderRoot.querySelector("button")?.focus(options);
	}
	/**
	* No label runs past its own button: it shrinks (down to the caption floor) to fit with 16px to spare, as the
	* client's Phaser `McButton` fits it. What still doesn't fit is cut with an ellipsis by the stylesheet.
	*/
	#fit() {
		const label = this.renderRoot.querySelector(".label");
		if (!label || this.clientWidth === 0) return;
		label.style.fontSize = "";
		if (this.hug) return;
		const style = getComputedStyle(label);
		const floor = this.kind === "primary" && this.display ? 14 : parseFloat(style.getPropertyValue("--mc-small-8")) || 8;
		const text = this.row ? this.renderRoot.querySelector(".text") : null;
		const room = text ? text.clientWidth : this.clientWidth - 16;
		let size = parseFloat(style.fontSize);
		if (this.wrap) {
			while (label.scrollHeight > this.clientHeight - 4 && size > floor) {
				size = Math.max(floor, size - .5);
				label.style.fontSize = `${size}px`;
			}
			return;
		}
		while (label.scrollWidth > room && size > floor) {
			size = Math.max(floor, size - .5);
			label.style.fontSize = `${size}px`;
		}
	}
	render() {
		return b`<button
      type="button"
      tabindex="-1"
      aria-label=${o$3(this.accessibleLabel || void 0)}
      aria-pressed=${this.selected ? "true" : "false"}
      aria-disabled=${this.disabled ? "true" : "false"}
      title=${this.disabled && this.reason ? this.reason : ""}
    >
      ${this.row ? b`<span class="text"
                ><span class="label">${this.label}</span
                >${this.subtitle ? b`<span class="sub">${this.subtitle}</span>` : A}</span
              >${this.chevron ? b`<span class="chevron" aria-hidden="true">▸</span>` : A}` : b`<span class="label">${this.label}</span>`}
    </button>`;
	}
};
// ../ui/src/components/mc-button/mc-button.ts
if (!customElements.get("mc-button")) customElements.define("mc-button", McButton);
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/unsafe-html.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var e = class extends i$1 {
	constructor(i) {
		if (super(i), this.it = A, i.type !== t$1.CHILD) throw Error(this.constructor.directiveName + "() can only be used in child bindings");
	}
	render(r) {
		if (r === A || null == r) return this._t = void 0, this.it = r;
		if (r === E) return r;
		if ("string" != typeof r) throw Error(this.constructor.directiveName + "() called with a non-string value");
		if (r === this.it) return this._t;
		this.it = r;
		const s = [r];
		return s.raw = s, this._t = {
			_$litType$: this.constructor.resultType,
			strings: s,
			values: []
		};
	}
};
e.directiveName = "unsafeHTML", e.resultType = 1;
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/unsafe-svg.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var t = class extends e {};
t.directiveName = "unsafeSVG", t.resultType = 2;
var o$1 = e$1(t);
/** A face disc's diameter in picture units: a glyph of height h draws a disc h across. */
var GLYPH_ART_UNIT = 24.5;
/** The ink outline around a white picture, in picture units. */
var GLYPH_ART_OUTLINE = 1.5;
/** The font a glyph draws in when the page does not say (the client's body font). */
var GLYPH_FONT_FAMILY = "\"Public Sans\", sans-serif";
var context;
/** The default measure: a canvas in the glyph's own font, or a rough per-letter width where there is no canvas. */
var measureGlyphText = (label, size, family = GLYPH_FONT_FAMILY) => {
	if (context === void 0) try {
		context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
	} catch {
		context = null;
	}
	const rough = label.length * size * .62;
	if (!context) return rough;
	context.font = `800 ${size}px ${family}`;
	const width = context.measureText(label).width;
	return width > 0 ? width : rough;
};
/** Reads a raw glyph SVG: its viewBox and what is inside it. */
function parseArt(source) {
	const box = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(source);
	const open = source.indexOf(">", source.indexOf("<svg"));
	const close = source.lastIndexOf("</svg>");
	if (!box || open < 0 || close < 0) throw new Error("Controller glyph picture has no viewBox");
	return {
		inner: source.slice(open + 1, close),
		box: [
			Number(box[1]),
			Number(box[2]),
			Number(box[3]),
			Number(box[4])
		]
	};
}
/**
* The picture's markup recolored and made safe to sit beside others in one document: BODY and CUT become the theme's
* card and ink fills (as styles, which take `var()`), and every id is prefixed with `uid` (masks and clips are
* referenced by id, and several glyphs may carry the same picture).
*/
function artMarkup(inner, uid) {
	const ids = [...inner.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
	let out = inner.replace(/<[a-zA-Z][^>]*>/g, (tag) => {
		const styles = [];
		const stripped = tag.replace(/\s(fill|stroke)="(BODY|CUT)"/g, (_all, prop, color) => {
			styles.push(`${prop}:var(--mc-fill-${color === "BODY" ? "card" : "ink"})`);
			return "";
		});
		if (styles.length === 0) return tag;
		return stripped.replace(/(\/?>)$/, ` style="${styles.join(";")}"$1`);
	});
	for (const id of ids) out = out.replaceAll(`id="${id}"`, `id="${uid}-${id}"`).replaceAll(`url(#${id})`, `url(#${uid}-${id})`);
	return out;
}
/** A picture's drawn size for a glyph of height `h`: an outlined face disc is `h` across and nothing runs past `h`. */
function artDrawSize(picture, colored, h) {
	const pad = colored ? 0 : GLYPH_ART_OUTLINE * 2;
	const width = picture.box[2] + pad;
	const height = picture.box[3] + pad;
	const scale = h / Math.max(colored ? GLYPH_ART_UNIT : 27.5, height);
	return {
		width: width * scale,
		height: height * scale,
		scale
	};
}
/** Lays the cells of a glyph of height `height` out as the Phaser `McInputGlyph` measured them. */
function layoutGlyph(specs, height, measure = measureGlyphText) {
	const cells = specs.map((spec) => {
		if (spec.kind === "pad" && spec.art) {
			const picture = parseArt(spec.art.source);
			const size = artDrawSize(picture, spec.art.colored, height);
			return {
				spec,
				width: size.width,
				height: size.height,
				round: false,
				fontSize: 0,
				art: {
					picture,
					outline: spec.art.colored ? 0 : GLYPH_ART_OUTLINE,
					colored: spec.art.colored
				}
			};
		}
		if (spec.kind === "pad" && spec.shape === "face") return {
			spec,
			width: height,
			height,
			round: true,
			fontSize: Math.round(height * .55),
			art: null
		};
		const pillHeight = spec.kind === "key" ? height : Math.round(height * .85);
		const fontSize = Math.max(8, Math.round(pillHeight * .55));
		const minWidth = spec.kind === "key" ? pillHeight : 0;
		return {
			spec,
			width: Math.max(minWidth, Math.ceil(measure(spec.label, fontSize)) + Math.round(pillHeight * .6)),
			height: pillHeight,
			round: false,
			fontSize,
			art: null
		};
	});
	return {
		cells,
		fullWidth: cells.reduce((sum, cell, i) => sum + cell.width + (i > 0 ? 4 : 0), 0)
	};
}
// ../ui/src/components/mc-glyph/mc-glyph.styles.ts
/**
* The host is as wide as the glyph is open: it narrows (cells kept at their size, cut off on the right) and fades
* as the mouse moves, and comes back when it rests. Durations and easing are set by the element (the Phaser glyph's
* 140ms close and 180ms open, ease-out quadratic). Each cell is its own inline svg in a row.
*/
var McGlyphStyles = i$6`
  :host {
    display: block;
    overflow: hidden;
    pointer-events: none;
    transition-property: width, opacity;
    transition-timing-function: cubic-bezier(0.5, 1, 0.89, 1);
  }
  :host([still]) {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :host {
      transition: none;
    }
  }
  .row {
    display: flex;
    align-items: center;
    height: 100%;
    gap: 4px;
  }
  svg {
    display: block;
    flex: none;
    overflow: visible;
  }
  text {
    font-family: var(--mc-font-body);
    font-weight: 800;
    text-anchor: middle;
    dominant-baseline: central;
    fill: var(--mc-text-ink);
  }
`;
var counter = 0;
/**
* # Glyph
* A keyboard keycap, a chord of them, or a controller button, drawn as inline SVG in the look of the client's Phaser
* `McInputGlyph`: keys are squares with a thicker bottom edge, face buttons round discs, shoulders, triggers and system
* buttons pills, and a button with a picture is that picture (white with an ink mark and an ink outline, recolored by
* the theme). On an ink ground the glyph is paper-filled; on paper it is card-filled. `openness` 0 to 1 narrows and
* fades it (a CSS transition, 140ms closing and 180ms opening, ease-out) while the mouse moves.
*
* It only draws: which keys to show, where and when come from the client. Sheets, buttons and later panels all use
* this one element.
*
* @element mc-glyph
* @attr still - No open / close transition (reduced motion).
*/
var McGlyph = class extends i$3 {
	static styles = [ThemeStyles, McGlyphStyles];
	static properties = {
		specs: { attribute: false },
		height: { type: Number },
		openness: { type: Number },
		ground: {
			type: String,
			reflect: true
		},
		still: {
			type: Boolean,
			reflect: true
		}
	};
	/** Measures keys in the font the page draws glyphs in (`--mc-font-body`), as the client measured them to place the glyph. */
	#measure = (label, size) => measureGlyphText(label, size, getComputedStyle(this).getPropertyValue("--mc-font-body").trim() || void 0);
	#uid = `g${++counter}`;
	constructor() {
		super();
		this.specs = [];
		this.height = 24;
		this.openness = 1;
		this.ground = "ink";
		this.still = false;
	}
	connectedCallback() {
		super.connectedCallback();
		document.fonts?.ready.then(() => {
			if (this.isConnected) this.requestUpdate();
		});
	}
	willUpdate() {
		const open = Math.min(1, Math.max(0, this.openness));
		const { fullWidth } = layoutGlyph(this.specs, this.height, this.#measure);
		const duration = open > .5 ? 180 : 140;
		this.style.transitionDuration = `${duration}ms`;
		this.style.width = `${6 + (fullWidth - 6) * open}px`;
		this.style.height = `${this.height}px`;
		this.style.opacity = String(open);
		this.setAttribute("role", "img");
		if (open === 0) this.setAttribute("aria-hidden", "true");
		else this.removeAttribute("aria-hidden");
		this.setAttribute("aria-label", this.specs.map((spec) => spec.label).join(" + "));
	}
	render() {
		const { cells } = layoutGlyph(this.specs, this.height, this.#measure);
		return b`<div class="row">${cells.map((cell, index) => this.#cell(cell, index))}</div>`;
	}
	#cell(cell, index) {
		const { width, height } = cell;
		if (cell.art) {
			const { picture, outline, colored } = cell.art;
			const size = artDrawSize(picture, colored, this.height);
			const [x, y, w, h] = picture.box;
			const viewBox = `${x - outline} ${y - outline} ${w + outline * 2} ${h + outline * 2}`;
			const ring = outline * size.scale;
			const diagonal = ring * .7;
			return b`<svg
        class="art"
        width=${width}
        height=${height}
        viewBox=${viewBox}
        style=${(outline ? `filter:${[
				[ring, 0],
				[-ring, 0],
				[0, ring],
				[0, -ring],
				[diagonal, diagonal],
				[-diagonal, diagonal],
				[diagonal, -diagonal],
				[-diagonal, -diagonal]
			].map(([dx, dy]) => `drop-shadow(${dx.toFixed(2)}px ${dy.toFixed(2)}px 0 var(--mc-fill-ink))`).join(" ")}` : "") || A}
        aria-hidden="true"
      >
        ${o$1(artMarkup(picture.inner, `${this.#uid}-${index}`))}
      </svg>`;
		}
		const spec = cell.spec;
		const color = spec.kind === "pad" ? spec.color : void 0;
		const body = color !== void 0 ? "var(--mc-fill-ink)" : this.ground === "ink" ? "var(--mc-fill-paper)" : "var(--mc-fill-card)";
		const ring = color !== void 0 && this.ground === "ink" ? "var(--mc-line-paper)" : "var(--mc-line-ink)";
		const cx = width / 2;
		const cy = height / 2;
		const shape = cell.round ? w`<circle cx=${cx} cy=${cy} r=${height / 2 - 1} fill=${body} stroke=${ring} stroke-width="2"></circle>` : w`<rect x="1" y="1" width=${width - 2} height=${height - 2} rx=${spec.kind === "pad" ? (height - 2) / 2 : A} fill=${body} stroke=${ring} stroke-width="2"></rect>${spec.kind === "key" ? w`<line x1="0" y1=${height - 1} x2=${width} y2=${height - 1} stroke="var(--mc-line-ink)" stroke-width="4"></line>` : A}`;
		const symbol = spec.kind === "pad" ? spec.symbol : null;
		const mark = symbol ? this.#symbol(symbol, cx, cy, height * .25) : w`<text x=${cx} y=${cy} font-size=${cell.fontSize} style=${color !== void 0 ? `fill:${color}` : A}>${spec.label}</text>`;
		return b`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true">
      ${shape}${mark}
    </svg>`;
	}
	#symbol(symbol, cx, cy, r) {
		switch (symbol) {
			case "cross": return w`<g stroke="var(--mc-line-ink)" stroke-width="2"><line x1=${cx - r} y1=${cy - r} x2=${cx + r} y2=${cy + r}></line><line x1=${cx - r} y1=${cy + r} x2=${cx + r} y2=${cy - r}></line></g>`;
			case "circle": return w`<circle cx=${cx} cy=${cy} r=${r} stroke="var(--mc-line-ink)" stroke-width="2" fill="none"></circle>`;
			case "square": return w`<rect x=${cx - r} y=${cy - r} width=${r * 2} height=${r * 2} stroke="var(--mc-line-ink)" stroke-width="2" fill="none"></rect>`;
			case "triangle": return w`<polygon points=${`${cx},${cy - r} ${cx + r},${cy + r * .8} ${cx - r},${cy + r * .8}`} stroke="var(--mc-line-ink)" stroke-width="2" fill="none"></polygon>`;
		}
	}
};
// ../ui/src/components/mc-glyph/mc-glyph.ts
if (!customElements.get("mc-glyph")) customElements.define("mc-glyph", McGlyph);
// ../ui/src/components/mc-hint-button/mc-hint-button.styles.ts
var McHintButtonStyles = i$6`
  :host {
    display: block;
    position: relative;
    /* The tap-height floor, hugging or not: a bar's end slot or a flex row can size a hint button's host from its
       content, and the button inside takes its height from this box. --mc-button-min-height: 0 opts a compact one out. */
    min-block-size: var(--mc-button-min-height, 44px);
  }
  mc-button {
    width: 100%;
    height: 100%;
    min-block-size: var(--mc-button-min-height, 44px);
  }
  /* The glyph hangs at the button's left inside its edge; the word centres in the room that is left. */
  mc-glyph {
    position: absolute;
    left: 8px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
  }
`;
// ../ui/src/components/mc-hint-button/McHintButton.ts
/** The room between the glyph and the word. */
var GAP$1 = 8;
/**
* # Hint button
* An `mc-button` that carries a key or pad glyph beside its word while a keyboard or controller is in use (the word
* keeps clear of it); with no glyph it is the plain button. The button is pressed by a tap only, as ever.
*
* @element mc-hint-button
* @attr kind - As `mc-button`.
* @attr label - The word, already translated.
* @attr selected - On.
* @attr disabled - Unavailable (dimmed); `reason` is its tooltip.
* @attr pressable - With `disabled`: a tap still raises `mc-press`.
* @attr display - A Bangers label.
* @attr plain - A label in its own case.
* @attr hug - The button is as wide as its word (and glyph), never shrinking the word (a Back button).
* @attr row - As `mc-button`: a row with `subtitle`, `subtitle-label` and a `chevron` (the glyph then hangs at its left).
* @prop glyph - `HintGlyph`, or null for none.
* @fires mc-press - A tap on an enabled button (from the inner `mc-button`, re-raised unchanged).
*/
var McHintButton = class extends i$3 {
	static styles = [ThemeStyles, McHintButtonStyles];
	static properties = {
		kind: {
			type: String,
			reflect: true
		},
		label: { type: String },
		selected: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		pressable: {
			type: Boolean,
			reflect: true
		},
		display: {
			type: Boolean,
			reflect: true
		},
		plain: {
			type: Boolean,
			reflect: true
		},
		hug: {
			type: Boolean,
			reflect: true
		},
		reason: { type: String },
		row: {
			type: Boolean,
			reflect: true
		},
		subtitle: { type: String },
		subtitleLabel: {
			type: Boolean,
			reflect: true,
			attribute: "subtitle-label"
		},
		chevron: { type: Boolean },
		glyph: { attribute: false }
	};
	constructor() {
		super();
		this.kind = "secondary";
		this.label = "";
		this.selected = false;
		this.disabled = false;
		this.pressable = false;
		this.display = false;
		this.plain = false;
		this.hug = false;
		this.reason = "";
		this.row = false;
		this.subtitle = "";
		this.subtitleLabel = false;
		this.chevron = false;
		this.glyph = null;
	}
	/** The room the glyph takes at the button's left edge, so the word centres in what is left. */
	#inset(glyph) {
		if (!glyph.expanded) return 0;
		const { fullWidth } = layoutGlyph(glyph.specs, glyph.height);
		return Math.max(6, fullWidth) + GAP$1;
	}
	/** The shared activation path: a focus stop `click()` (`detail` 0) presses an enabled button; a pointer press is the inner button's tap, which owns it. */
	activation = new PressController(this, {
		enabled: () => !this.disabled || this.pressable,
		onPress: () => this.dispatchEvent(new CustomEvent("mc-press", {
			bubbles: true,
			composed: true
		}))
	});
	updated() {
		this.style.setProperty("--mc-label-inset", `${this.glyph ? this.#inset(this.glyph) : 0}px`);
	}
	/** The host is not focusable itself: real focus goes to the inner `mc-button` (see `McButton.focus`). */
	focus(options) {
		this.renderRoot.querySelector("mc-button")?.focus(options);
	}
	render() {
		const glyph = this.glyph;
		return b`<mc-button
        .kind=${this.kind}
        .label=${this.label}
        ?selected=${this.selected}
        ?disabled=${this.disabled}
        ?pressable=${this.pressable}
        ?display=${this.display}
        ?plain=${this.plain}
        ?hug=${this.hug}
        .reason=${this.reason}
        ?row=${this.row}
        .subtitle=${this.subtitle}
        ?subtitle-label=${this.subtitleLabel}
        ?chevron=${this.chevron}
      ></mc-button>
      ${glyph ? b`<mc-glyph
              .specs=${glyph.specs}
              .height=${glyph.height}
              .ground=${glyph.ground}
              .openness=${glyph.expanded ? 1 : 0}
              ?still=${glyph.still}
            ></mc-glyph>` : A}`;
	}
};
// ../ui/src/components/mc-hint-button/mc-hint-button.ts
if (!customElements.get("mc-hint-button")) customElements.define("mc-hint-button", McHintButton);
// ../ui/src/shared/theme-tab.ts
var tab = null;
var listeners = /* @__PURE__ */ new Set();
/** The tab's box now, or null while it is hidden. */
function themeTab() {
	return tab;
}
/** Publishes the tab's box (null: hidden). A no-op when it is the box already published. */
function setThemeTab(box) {
	if (box === tab || box !== null && tab !== null && box.left === tab.left && box.right === tab.right && box.bottom === tab.bottom) return;
	tab = box;
	for (const listener of [...listeners]) listener();
}
/** Calls `listener` whenever the tab's box changes; returns the function that stops listening. */
function onThemeTabChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/**
* The one clearance rule for the dark mode tab. A title never shrinks, is never cut and never runs under the tab:
* - no tab (hidden, or wholly above the bar): it stays in the first row if it fits there, else it drops to its own row;
* - a narrow bar (a phone, under `NARROW_BAR`) with the tab up: it drops, whatever its length;
* - a wide bar: it stays in the first row when the whole of it ends `TAB_GAP` before the tab (or starts after it), else it
*   drops to its own row under the tab.
* Pure, so it is tested without a layout.
*/
function titleClearance(input) {
	const { barWidth, titleLeft, titleWidth, rowRight } = input;
	const tab = input.tab && input.tab.bottom + 8 > 0 ? input.tab : null;
	const keep = {
		dropped: false,
		firstRow: 0
	};
	if (tab && barWidth < 600) return {
		dropped: true,
		firstRow: Math.ceil(tab.bottom + 8)
	};
	const titleRight = titleLeft + titleWidth;
	let limit = rowRight;
	if (tab && tab.right + 8 > titleLeft) limit = Math.min(limit, tab.left - 8);
	if (titleRight <= limit) return keep;
	return {
		dropped: true,
		firstRow: tab ? Math.ceil(tab.bottom + 8) : 0
	};
}
// ../ui/src/components/mc-top-bar/mc-top-bar.styles.ts
var McTopBarStyles = i$6`
  :host {
    display: block;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    --bar-height: var(--mc-top-bar-height, 60px);
    --title-size: var(--mc-top-bar-title-size, 28px);
    --pad: var(--mc-top-bar-pad, 22px);
    --gap: 14px;
  }
  :host([tone="paper"]) {
    background: none;
    color: var(--mc-text-ink);
  }
  :host([compact]) {
    --bar-height: var(--mc-top-bar-height, 52px);
    --title-size: var(--mc-top-bar-title-size, 22px);
    --pad: var(--mc-top-bar-pad, 12px);
    --gap: 12px;
  }
  /* A bar is as tall as its rows: one row beside Back, or two when the title drops under the dark mode tab. */
  .bar {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    align-items: center;
    column-gap: var(--gap);
    min-height: var(--bar-height);
    padding: 0 var(--pad);
  }
  :host([dropped]) .bar {
    align-content: flex-start;
    padding-top: 6px;
  }
  /* Holds the first row down to the tab's foot while the title is on the row under it. */
  .strut {
    flex: none;
    order: 0;
    width: 0;
    height: 0;
    margin-right: calc(var(--gap) * -1);
  }
  :host([dropped]) .strut {
    height: max(0px, calc(var(--mc-top-bar-first-row, 0px) - 6px));
  }
  .lead {
    order: 0;
    flex: none;
  }
  .back {
    width: auto;
    min-width: var(--mc-top-bar-back-min, 76px);
    height: 44px;
    --mc-button-size: 18px;
  }
  :host([compact]) .back {
    min-width: 44px;
  }
  .ctl {
    position: relative;
    width: 44px;
    height: 44px;
  }
  .close {
    --chip-height: 44px;
    --chip-size: 30px;
    --chip-fill: transparent;
    --chip-line: transparent;
    --chip-color: var(--mc-text-paper);
    width: 44px;
    height: 44px;
  }
  .titles {
    order: 1;
    flex: none;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 3px;
  }
  .line {
    display: flex;
    align-items: center;
  }
  .title {
    flex: none;
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--title-size);
    letter-spacing: 1px;
    line-height: 1.05;
    text-transform: uppercase;
    white-space: nowrap;
    color: inherit;
  }
  /* A tag beside the title (slot title-after): on the title's line, a gap after the last letter. */
  .title-after {
    flex: none;
    display: inline-flex;
    align-items: center;
  }
  .title-after ::slotted(*) {
    margin-left: 12px;
  }
  :host([italic]) .title {
    font-style: italic;
  }
  /* The title on one line at its own size, out of the layout: what the rule measures. */
  .sizer {
    position: absolute;
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
  }
  /* A zero-width marker after the title: the Cancel glyph hangs from it, so it follows the title's last letter. */
  .after {
    position: relative;
    flex: none;
    width: 0;
    height: 18px;
  }
  .after mc-glyph-hint {
    left: 14px;
  }
  .eyebrow {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .subtitle {
    font-size: var(--mc-small-11);
    line-height: 1.2;
    opacity: 0.7;
  }
  /* Dropped: the title is whole on its own row under the tab, and wraps rather than being cut or shrunk. */
  :host([dropped]) .titles {
    order: 9;
    flex: 1 0 100%;
    padding: 0 0 8px;
  }
  :host([dropped]) .line {
    display: block;
  }
  :host([dropped]) .title {
    display: inline;
  }
  :host([dropped]) .title {
    white-space: normal;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  :host([dropped]) .after {
    display: none;
  }
  .right {
    order: 2;
    margin-left: auto;
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    color: var(--mc-text-paper);
    opacity: 0.5;
    white-space: nowrap;
  }
  /* The slotted control sits at the right end; with a caption before it, the caption keeps its own place. */
  .end {
    order: 3;
    margin-left: auto;
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .right + .end {
    margin-left: 0;
  }
  /* A control in the end slot (a door, a search toggle, a back) is never squashed by the bar's row to its content's
     height: its own box keeps a 44px tap height, centred on the bar. */
  .end ::slotted(:is(mc-button, mc-hint-button, mc-menu-button, mc-popup-button, mc-icon-button, mc-search-toggle)) {
    min-block-size: 44px;
    align-self: center;
  }
`;
// ../ui/src/components/mc-top-bar/mc-top-bar.types.ts
/** What a tap on the close variant's × raises from its chip, before the bar re-raises it as `mc-press`. */
var TOP_BAR_CLOSE_ACTION = "close";
// ../ui/src/components/mc-top-bar/McTopBar.ts
/** The panel layer around a node, climbing out of shadow roots, or null (a bar made outside one). */
function layerOf(from) {
	for (let node = from; node; node = node.parentNode ?? node.host ?? null) if (node instanceof HTMLElement && node.hasAttribute("data-mc-layer")) return node;
	return null;
}
/**
* # Top bar
* The one ink bar across the top of every screen: a boxed Back button (with its Cancel glyph while a keyboard or pad is
* in use) or a drawn close ×, the Bangers title (with an optional small subtitle under it), a small uppercase caption at
* the right and a slot for what sits at the right end.
*
* It keeps its title clear of the dark mode tab by one rule (`titleClearance`, fed by the shared `themeTab` the theme
* button publishes): on a wide bar the title sits beside Back when the whole of it ends before the tab, else, and always
* on a narrow bar (a phone), it drops to its own row under the tab. A title is never shrunk, truncated or run under the
* tab, so the bar grows taller when it drops: give it a `min-height` (`--mc-top-bar-height`), never a fixed height. A
* bar finds where it sits in the panel layer (`[data-mc-layer]`, the client's `#mc-ui`), so it can sit anywhere in a screen.
*
* A tap on Back (or on the close ×) raises `mc-press` (a focus stop's `click()` on the `back` / `close` stop raises it
* too).
*
* @element mc-top-bar
* @attr variant - `back` (a boxed Back button, the default) or `close` (a drawn ×, as the learning screens have).
* @attr back-label - The Back button word, or the close × 's accessible name; no control when empty.
* @attr back-stop - The `data-stop` key of that control ("back", or "close" in the close variant).
* @attr back-name - The control's accessible name when its label is a bare arrow ("◂"); the label otherwise.
* @attr heading - The page title, already translated.
* @attr eyebrow - A small uppercase line over the title, already translated.
* @attr subtitle - A small line under the title, already translated.
* @attr right - The small caption at the right edge, already translated.
* @attr compact - A phone's smaller bar (a 22px title, 12px padding, a glyph-less Back).
* @attr italic - The title set in italics (Seats, Decks).
* @attr tone - `ink` (the ink bar, the default) or `paper` (no ground of its own: a page heading on the paper, as the Deck builder's).
* @prop backGlyph - The Back button's glyph (`HintGlyph`), or null. In the close variant, the glyph (`ControlGlyph`) hung
*   after the title.
* @slot title-after - A small tag set beside the title, on its line (the Mod Store's Beta).
* @slot end - What sits at the bar's right end (a button, a progress strip): it keeps its own width.
* @cssprop --mc-top-bar-height - The bar's minimum height (60px, 52px compact).
* @cssprop --mc-top-bar-title-size - The title's size (28px, 22px compact).
* @fires mc-press - A tap on Back or the close ×.
*/
var McTopBar = class extends i$3 {
	static styles = [ThemeStyles, McTopBarStyles];
	static properties = {
		variant: {
			type: String,
			reflect: true
		},
		backLabel: {
			type: String,
			attribute: "back-label"
		},
		backStop: {
			type: String,
			attribute: "back-stop"
		},
		backName: {
			type: String,
			attribute: "back-name"
		},
		heading: { type: String },
		eyebrow: { type: String },
		subtitle: { type: String },
		right: { type: String },
		compact: {
			type: Boolean,
			reflect: true
		},
		italic: {
			type: Boolean,
			reflect: true
		},
		tone: {
			type: String,
			reflect: true
		},
		backGlyph: { attribute: false }
	};
	#resize = null;
	#frame = 0;
	#offTab = null;
	#measure = () => this.#place();
	constructor() {
		super();
		this.variant = "back";
		this.backLabel = "";
		this.backStop = "";
		this.backName = "";
		this.heading = "";
		this.eyebrow = "";
		this.subtitle = "";
		this.right = "";
		this.compact = false;
		this.italic = false;
		this.tone = "ink";
		this.backGlyph = null;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => {
				cancelAnimationFrame(this.#frame);
				this.#frame = requestAnimationFrame(this.#measure);
			});
			this.#resize.observe(this);
		}
		this.#offTab = onThemeTabChange(this.#measure);
		if (typeof document !== "undefined") document.fonts?.addEventListener?.("loadingdone", this.#measure);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		cancelAnimationFrame(this.#frame);
		this.#resize?.disconnect();
		this.#resize = null;
		this.#offTab?.();
		this.#offTab = null;
		if (typeof document !== "undefined") document.fonts?.removeEventListener?.("loadingdone", this.#measure);
	}
	updated() {
		this.#place();
	}
	/** Asks the shared rule where the title goes now, and sets `dropped` and the first row's height to match. */
	#place() {
		const bar = this.renderRoot.querySelector(".bar");
		const sizer = this.renderRoot.querySelector(".sizer");
		if (!bar || !sizer) return;
		const style = getComputedStyle(bar);
		const gap = parseFloat(style.columnGap) || 0;
		const padLeft = parseFloat(style.paddingLeft) || 0;
		const padRight = parseFloat(style.paddingRight) || 0;
		const barWidth = this.clientWidth;
		const origin = this.#origin();
		const tab = themeTab();
		const lead = this.renderRoot.querySelector(".lead");
		const tag = this.renderRoot.querySelector(".title-after");
		const tagWidth = tag && tag.offsetWidth > 0 ? tag.offsetWidth : 0;
		const tail = ["right", "end"].map((cls) => this.renderRoot.querySelector(`.${cls}`)).reduce((room, item) => item && item.offsetWidth > 0 ? room + item.offsetWidth + gap : room, 0);
		const result = titleClearance({
			barWidth,
			titleLeft: padLeft + (lead ? lead.offsetWidth + gap : 0),
			titleWidth: sizer.offsetWidth + tagWidth,
			rowRight: barWidth - padRight - tail,
			tab: tab ? {
				left: tab.left - origin.x,
				right: tab.right - origin.x,
				bottom: tab.bottom - origin.y
			} : null
		});
		this.toggleAttribute("dropped", result.dropped);
		this.style.setProperty("--mc-top-bar-first-row", `${result.firstRow}px`);
	}
	/** Where this bar sits in the panel layer (px from its top-left): the tab's box is published in the layer's px. */
	#origin() {
		const layer = layerOf(this);
		if (!layer) return {
			x: 0,
			y: 0
		};
		const box = this.getBoundingClientRect();
		const base = layer.getBoundingClientRect();
		const scale = base.width / (layer.offsetWidth || 1) || 1;
		return {
			x: (box.left - base.left) / scale,
			y: (box.top - base.top) / scale
		};
	}
	#pressed(event) {
		if (event.detail?.action !== "close") return;
		event.stopPropagation();
		this.dispatchEvent(new CustomEvent("mc-press", {
			bubbles: true,
			composed: true
		}));
	}
	#lead() {
		if (!this.backLabel) return A;
		if (this.variant === "close") return b`<div class="lead ctl">
        <mc-chip
          class="close"
          label="×"
          aria-label=${this.backName || this.backLabel}
          .stop=${this.backStop || "close"}
          .action=${TOP_BAR_CLOSE_ACTION}
          @mc-pressed=${(event) => this.#pressed(event)}
        ></mc-chip>
      </div>`;
		return b`<mc-hint-button
      class="lead back"
      aria-label=${this.backName || A}
      data-stop=${this.backStop || "back"}
      kind="onInk"
      display
      hug
      .label=${this.backLabel}
      .glyph=${this.compact ? null : this.backGlyph}
    ></mc-hint-button>`;
	}
	render() {
		const closeGlyph = this.variant === "close" ? this.backGlyph : null;
		return b`<div class="bar">
      <span class="strut"></span>
      ${this.#lead()}
      <div class="titles">
        ${this.eyebrow ? b`<div class="eyebrow">${this.eyebrow}</div>` : A}
        <div class="line">
          <h1 class="title">${this.heading}</h1>
          <span class="title-after" @slotchange=${this.#measure}><slot name="title-after"></slot></span>
          ${closeGlyph ? b`<span class="after"><mc-glyph-hint .glyph=${closeGlyph}></mc-glyph-hint></span>` : A}
        </div>
        ${this.subtitle ? b`<div class="subtitle">${this.subtitle}</div>` : A}
      </div>
      <span class="title sizer" aria-hidden="true">${this.heading}</span>
      ${this.right ? b`<span class="right">${this.right}</span>` : A}
      <span class="end" @slotchange=${this.#measure}><slot name="end"></slot></span>
    </div>`;
	}
};
// ../ui/src/components/mc-top-bar/mc-top-bar.ts
if (!customElements.get("mc-top-bar")) customElements.define("mc-top-bar", McTopBar);
// ../ui/src/components/mc-search-toggle/mc-search-toggle.styles.ts
var McSearchToggleStyles = i$6`
  :host {
    display: block;
    position: relative;
    width: 44px;
    height: 44px;
  }
  mc-button {
    width: 100%;
    height: 100%;
  }
  /* The magnifier is ink on paper, paper on the ink fill of the on state (and under a mouse's hover). */
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    stroke: var(--mc-line-ink);
    stroke-linecap: round;
  }
  :host([selected]) svg {
    stroke: var(--mc-line-paper);
  }
  @media (hover: hover) {
    :host(:hover) svg {
      stroke: var(--mc-line-paper);
    }
  }
`;
// ../ui/src/components/mc-search-toggle/McSearchToggle.ts
/**
* # Search toggle
* A square button with a magnifier that shows or hides a search field (a phone's roster gets the row back). On while the
* field is shown or holds text. A tap raises `mc-press`; so does a focus stop's `click()`.
*
* @element mc-search-toggle
* @attr label - The accessible name, already translated.
* @attr selected - The field is shown or filled.
* @fires mc-press - A tap on the button (from the inner `mc-button`).
*/
var McSearchToggle = class extends i$3 {
	static styles = [ThemeStyles, McSearchToggleStyles];
	static properties = {
		label: { type: String },
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.selected = false;
	}
	/** The shared activation path: a focus stop's `click()` (`detail` 0) presses it; a pointer press is the inner button's tap, which owns it. */
	activation = new PressController(this, {
		onPress: () => this.dispatchEvent(new CustomEvent("mc-press", {
			bubbles: true,
			composed: true
		})),
		semantics: () => ({
			role: "button",
			pressed: this.selected
		})
	});
	updated() {
		this.setAttribute("aria-label", this.label);
	}
	render() {
		return b`<mc-button kind="secondary" ?selected=${this.selected}></mc-button>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        ${w`<circle cx="20" cy="20" r="7" fill="none" stroke-width="2.5"></circle>
          <line x1="25" y1="25" x2="31" y2="31" stroke-width="3"></line>`}
      </svg>`;
	}
};
// ../ui/src/components/mc-search-toggle/mc-search-toggle.ts
if (!customElements.get("mc-search-toggle")) customElements.define("mc-search-toggle", McSearchToggle);
// ../ui/src/shared/card-events.ts
/**
* How a card picture in a panel says "a card is here": it raises composed events the client wires to the card hover
* popover and to Inspect (`dom/card-events.ts`), so no panel names a Phaser scene or a popover.
*
* - `mc-card-hover` `{ cardId, face?, rect }` when a mouse moves onto the picture; `mc-card-hover-end` when it leaves.
* - `mc-card-inspect` `{ cardId, face? }` on a press-and-hold or a right-click.
*/
var raise = (element, name, detail) => {
	element.dispatchEvent(new CustomEvent(name, {
		detail,
		bubbles: true,
		composed: true
	}));
};
/** Two faces are the same card face when equal by value: a redraw that builds a fresh face object is not a change. */
function sameFace(a, b) {
	if (Object.is(a, b)) return true;
	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
	try {
		return JSON.stringify(a) === JSON.stringify(b);
	} catch {
		return false;
	}
}
/** The same card and face. */
function sameCardRef(a, b) {
	return a !== null && b !== null && a.cardId === b.cardId && sameFace(a.face, b.face);
}
/**
* Makes `element` a card picture for `card()` (null: none now): the mouse over it raises the hover events and a hold
* inspects. Inspect goes through the one activation path (`bindActivation`, hold-only: it takes no tap), so the nearest
* owner of a hold or a context menu delivers it exactly once and a picture inside a control with a hold of its own never
* adds a second one; `{ inspect: false }` is the hover-only variant, for a picture whose control owns Inspect. Returns the function that undoes it (call it when the element goes). A finger never raises a hover.
* The end event names the card announced at enter, never the one the getter reads now, so a picture that is recycled
* for another card (or undone while hovered) still clears the hover it raised.
*/
function watchCard(element, card, options = {}) {
	let hovered = null;
	let armed = null;
	let over = false;
	const end = () => {
		if (!hovered) return;
		const ref = hovered;
		hovered = null;
		raise(element, "mc-card-hover-end", { cardId: ref.cardId });
	};
	const start = () => {
		const ref = card();
		if (!ref) return;
		hovered = ref;
		raise(element, "mc-card-hover", {
			...ref,
			rect: element.getBoundingClientRect()
		});
	};
	const enter = (event) => {
		if (event.pointerType !== "mouse") return;
		over = true;
		end();
		start();
	};
	const leave = () => {
		over = false;
		end();
	};
	element.addEventListener("pointerenter", enter);
	element.addEventListener("pointerleave", leave);
	const arm = () => {
		armed = card();
	};
	element.addEventListener("pointerdown", arm);
	const activation = options.inspect === false ? null : bindActivation(element, { onHold: () => {
		const ref = card();
		const pressed = armed;
		armed = null;
		if (!ref || pressed !== null && !sameCardRef(pressed, ref)) return false;
		raise(element, "mc-card-inspect", ref);
		return true;
	} });
	const stop = (() => {
		element.removeEventListener("pointerenter", enter);
		element.removeEventListener("pointerleave", leave);
		element.removeEventListener("pointerdown", arm);
		activation?.dispose();
		over = false;
		end();
	});
	stop.refresh = () => {
		const now = card();
		if (hovered) {
			if (sameCardRef(now, hovered)) return;
			end();
		}
		if (over && now) start();
	};
	Object.defineProperty(stop, "over", { get: () => over });
	return stop;
}
// ../ui/src/shared/card-watch.controller.ts
/**
* Makes every `[data-card]` picture (or each one the `selector` matches) of an element a card picture (`watchCard`): hover opens the card popover and a
* hold or right-click inspects. The element carries `data-card` (the card id) and, for a villain stage or a scheme's B
* side, `data-face`. Each picture is bound once and reads its dataset when the mouse arrives, so a re-render that
* changes the card needs no rebinding; a picture that leaves the DOM is let go on the next update, and one the render
* recreates (a card that goes null and comes back) is bound afresh. `read` replaces the dataset read, for an element whose
* card is a property: it is called at each pointer event with the picture.
*/
var CardWatchController = class {
	#host;
	#selector;
	#read;
	#bound = /* @__PURE__ */ new Map();
	constructor(host, selector = "[data-card]", read = null) {
		this.#read = read;
		this.#selector = selector;
		this.#host = host;
		host.addController(this);
	}
	hostUpdated() {
		const root = this.#host.renderRoot;
		const live = new Set(root.querySelectorAll(this.#selector));
		for (const [element, stop] of this.#bound) {
			if (live.has(element)) continue;
			stop();
			this.#bound.delete(element);
		}
		for (const element of live) {
			const bound = this.#bound.get(element);
			if (bound) {
				bound.refresh();
				continue;
			}
			if (!(element instanceof HTMLElement)) continue;
			this.#bound.set(element, watchCard(element, () => {
				if (this.#read) return this.#read(element);
				const cardId = element.dataset.card;
				if (!cardId) return null;
				const face = element.dataset.face;
				return face ? {
					cardId,
					face
				} : { cardId };
			}));
		}
	}
	hostConnected() {
		if (this.#host.hasUpdated) this.hostUpdated();
	}
	hostDisconnected() {
		for (const stop of this.#bound.values()) stop();
		this.#bound.clear();
	}
};
/**
* Makes the host element itself a card picture while `card()` names a card (`watchCard`): the one owner of that watching
* for the elements that stand for a card (`mc-picture-tile`, `mc-card-art`), so neither keeps a copy. It binds when a card
* is named and lets go when none is, and re-reads the card after every update (`refresh()`): a recycled element (a virtual
* list reusing one cell for another card while the mouse rests on it) ends the hover it raised for the old card and raises
* the new one, instead of leaving the old popover up until the mouse leaves.
*/
var HostCardWatch = class {
	#host;
	#card;
	#hoverOnly;
	#watch = null;
	#boundHoverOnly = false;
	/** `hoverOnly()`: the picture raises the hover only, not Inspect (a part around it owns the hold). Read at each update. */
	constructor(host, card, hoverOnly = () => false) {
		this.#host = host;
		this.#card = card;
		this.#hoverOnly = hoverOnly;
		host.addController(this);
	}
	hostConnected() {
		this.#sync();
	}
	hostUpdated() {
		this.#sync();
	}
	hostDisconnected() {
		this.#watch?.();
		this.#watch = null;
	}
	#sync() {
		if (this.#watch && this.#boundHoverOnly !== this.#hoverOnly()) {
			this.#watch();
			this.#watch = null;
		}
		if (this.#card()) {
			if (this.#watch) this.#watch.refresh();
			else {
				this.#boundHoverOnly = this.#hoverOnly();
				this.#watch = watchCard(this.#host, this.#card, { inspect: !this.#boundHoverOnly });
			}
		} else if (this.#watch) {
			if (this.#watch.over) this.#watch.refresh();
			else {
				this.#watch();
				this.#watch = null;
			}
		}
	}
};
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/repeat.js
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
var u = (e, s, t) => {
	const r = /* @__PURE__ */ new Map();
	for (let l = s; l <= t; l++) r.set(e[l], l);
	return r;
};
var c = e$1(class extends i$1 {
	constructor(e) {
		if (super(e), e.type !== t$1.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, s, t) {
		let r;
		void 0 === t ? t = s : void 0 !== s && (r = s);
		const l = [], o = [];
		let i = 0;
		for (const s of e) l[i] = r ? r(s, i) : i, o[i] = t(s, i), i++;
		return {
			values: o,
			keys: l
		};
	}
	render(e, s, t) {
		return this.dt(e, s, t).values;
	}
	update(s, [t, r, c]) {
		const d = M(s), { values: p$3, keys: a } = this.dt(t, r, c);
		if (!Array.isArray(d)) return this.ut = a, p$3;
		const h = this.ut ??= [], v$2 = [];
		let m, y, x = 0, j = d.length - 1, k = 0, w = p$3.length - 1;
		for (; x <= j && k <= w;) if (null === d[x]) x++;
		else if (null === d[j]) j--;
		else if (h[x] === a[k]) v$2[k] = u$1(d[x], p$3[k]), x++, k++;
		else if (h[j] === a[w]) v$2[w] = u$1(d[j], p$3[w]), j--, w--;
		else if (h[x] === a[w]) v$2[w] = u$1(d[x], p$3[w]), v(s, v$2[w + 1], d[x]), x++, w--;
		else if (h[j] === a[k]) v$2[k] = u$1(d[j], p$3[k]), v(s, d[x], d[j]), j--, k++;
		else if (void 0 === m && (m = u(a, k, w), y = u(h, x, j)), m.has(h[x])) if (m.has(h[j])) {
			const e = y.get(a[k]), t = void 0 !== e ? d[e] : null;
			if (null === t) {
				const e = v(s, d[x]);
				u$1(e, p$3[k]), v$2[k] = e;
			} else v$2[k] = u$1(t, p$3[k]), v(s, d[x], t), d[e] = null;
			k++;
		} else h$1(d[j]), j--;
		else h$1(d[x]), x++;
		for (; k <= w;) {
			const e = v(s, v$2[w + 1]);
			u$1(e, p$3[k]), v$2[k++] = e;
		}
		for (; x <= j;) {
			const e = d[x++];
			null !== e && h$1(e);
		}
		return this.ut = a, p(s, v$2), E;
	}
});
// ../ui/src/components/controls/mc-glyph-hint/mc-glyph-hint.styles.ts
var McGlyphHintStyles = i$6`
  :host {
    position: absolute;
    left: 8px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 3;
    pointer-events: none;
  }
  :host([place="left"]) {
    left: auto;
    right: calc(100% + 6px);
  }
`;
// ../ui/src/components/controls/mc-glyph-hint/McGlyphHint.ts
/**
* # Glyph hint
* The key or pad glyph of a control, hung on it while a keyboard or pad is the input in use: inside the control at its left
* (beside its word), or outside, to its left (a small control). Put it inside a `position: relative` wrapper of the control;
* it takes no press. It draws nothing without a `glyph`, which is how a touch screen or a mouse shows none. The same hint
* serves every screen: the client builds the `ControlGlyph` (`dom/control-glyphs.ts`), this only draws it.
*
* @element mc-glyph-hint
* @prop glyph - What to draw (`ControlGlyph`), or none.
* @attr place - inside | left (reflected from the glyph).
*/
var McGlyphHint = class extends i$3 {
	static styles = [McGlyphHintStyles];
	static properties = {
		glyph: { attribute: false },
		place: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.glyph = null;
		this.place = "inside";
	}
	willUpdate() {
		this.place = this.glyph?.place ?? "inside";
	}
	render() {
		const glyph = this.glyph;
		if (!glyph) return A;
		return b`<mc-glyph
      .specs=${glyph.specs}
      .height=${glyph.height}
      .ground=${glyph.ground}
      .openness=${glyph.openness}
      ?still=${glyph.still ?? false}
    ></mc-glyph>`;
	}
};
// ../ui/src/components/controls/mc-glyph-hint/mc-glyph-hint.ts
if (!customElements.get("mc-glyph-hint")) customElements.define("mc-glyph-hint", McGlyphHint);
// ../ui/src/components/controls/mc-glyph-hint/mc-glyph-hint.types.ts
/** The px a control slides its word over to make room for an inside glyph that is open (half its width and a gap). */
var glyphLabelShift = (glyph) => !glyph || glyph.place === "left" || glyph.openness <= 0 || glyph.width === void 0 ? 0 : Math.round(glyph.width / 2 + 4);
// ../ui/src/components/mc-game-log/mc-game-log.styles.ts
/**
* The Phaser panel's measures (scenes/board/log.ts): a 50px header (title Bangers 26, a 150x38 close at the right,
* 16px in), lines 16px from the left with a 3px voice rule 8px left of the text, 12px apart, a ref in mono over each
* line (the line's own type is the emphasis weight at line height 1.35), a 24px chip row (18px chips) under a line that
* has statuses, and an ink "newer" chip 34px high under the list (the list gets shorter while it shows), 4px in from the panel's edges.
*/
var McGameLogStyles = i$6`
  :host {
    display: block;
    position: relative;
    height: 100%;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -1px;
    --ref: 13px;
    --body: 18px;
  }
  .frame {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding-bottom: 4px;
  }
  header {
    position: relative;
    flex: none;
    height: 50px;
  }
  header h2 {
    position: absolute;
    left: 16px;
    right: 176px;
    top: 0;
    bottom: 0;
    margin: 0;
    display: flex;
    align-items: center;
    font-size: 26px;
    line-height: 0.9;
    letter-spacing: 2px;
    white-space: nowrap;
    overflow: hidden;
  }
  header h2 span {
    display: block;
    white-space: nowrap;
  }
  .close-wrap {
    position: absolute;
    right: 16px;
    top: 6px;
    width: 150px;
    height: 38px;
    --mc-button-min-height: 0px;
  }
  mc-button.close {
    width: 100%;
    height: 100%;
  }
  /* The close is 38px tall: a transparent 44px press area over it (the 50px header leaves room), same width and place. */
  .close-hit {
    position: absolute;
    right: 0;
    top: -3px;
    width: 100%;
    height: 44px;
    cursor: pointer;
    z-index: 1;
  }
  .scroller {
    position: relative;
    flex: 1;
    min-height: 0;
    padding: 0 22px 0 8px;
  }
  .line {
    position: relative;
    margin: 0 0 12px;
    padding-left: 8px;
    content-visibility: auto;
    contain-intrinsic-block-size: auto 76px;
  }
  .line::before {
    content: "";
    position: absolute;
    left: 0;
    top: 1px;
    bottom: 0;
    width: 3px;
    background: color-mix(in srgb, var(--mc-fill-ink) 50%, transparent);
  }
  .line[data-voice="villain"]::before,
  .line[data-voice="loss"]::before {
    background: var(--mc-fill-red);
  }
  .line[data-voice="scenario"]::before {
    background: var(--mc-fill-caution);
  }
  .line[data-voice="win"]::before {
    background: var(--mc-fill-heal);
  }
  .ref {
    height: calc(var(--ref) + 7px);
    font-family: var(--mc-font-mono);
    font-size: var(--ref);
    font-weight: 400;
    line-height: 1.4;
    opacity: 0.75;
  }
  .text {
    margin: 0;
    font-size: var(--body);
    font-weight: 700;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0 4px;
    padding: 3px 0;
  }
  .tag {
    position: relative;
    height: 18px;
    padding: 0 5px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 18px;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-stunned);
  }
  .tag[data-status="confused"] {
    color: var(--mc-text-paper);
    background: var(--mc-fill-confused);
  }
  .tag[data-status="tough"] {
    background: var(--mc-fill-tough);
  }
  .tag[data-spent] {
    color: color-mix(in srgb, var(--mc-text-ink-on-hue) 75%, transparent);
    background: color-mix(in srgb, var(--mc-fill-stunned) 45%, transparent);
  }
  .tag[data-spent][data-status="confused"] {
    color: color-mix(in srgb, var(--mc-text-paper) 75%, transparent);
    background: color-mix(in srgb, var(--mc-fill-confused) 45%, transparent);
  }
  .tag[data-spent][data-status="tough"] {
    background: color-mix(in srgb, var(--mc-fill-tough) 45%, transparent);
  }
  .tag[data-spent]::after {
    content: "";
    position: absolute;
    left: 2px;
    right: 2px;
    top: 50%;
    height: 1.5px;
    margin-top: -0.75px;
    background: var(--mc-line-ink-on-hue);
  }
  .empty {
    margin: 0;
    padding: 0 22px 0 16px;
    font-size: var(--body);
    font-weight: 700;
    line-height: 1.35;
    opacity: 0.75;
  }
  .newer {
    flex: none;
    margin: 4px 4px 0;
    height: 34px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 4px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    /* A native button, drawn as the chip was. */
    appearance: none;
    border: 0;
    border-radius: 0;
    font-family: inherit;
    box-sizing: border-box;
  }
  .newer:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-paper);
    outline-offset: -5px;
  }
`;
// ../ui/src/components/mc-game-log/McGameLog.ts
/** How near the bottom counts as at the bottom: sub-pixel scroll positions and the scrollbar's rounding. */
var BOTTOM_SLACK_PX = 6;
/**
* # Game log
* The game log's large view (a docked panel beside the table, or the villain phase's own panel): a header with the
* title and a quiet close button, then every line of the log in a natively scrolling list. It follows the newest line
* while the reader is at the bottom; scrolled up, an ink "N newer" chip at the foot says how much is below and a tap
* on it goes back down. Lines far from the screen are skipped by the browser (`content-visibility`), so a log of a few
* hundred lines stays cheap. Nothing but the close button and the chip is a control, and both take a tap only (press
* and release on them, nothing scrolled between), so a swipe that lifts over them fires nothing.
*
* Every word comes in as a property, already translated.
*
* @element mc-game-log
* @fires mc-activate - `detail.key` is "close": the close button was tapped.
*/
var McGameLog = class extends i$3 {
	static styles = [ThemeStyles, McGameLogStyles];
	static properties = {
		lines: { attribute: false },
		heading: { type: String },
		closeLabel: { type: String },
		emptyText: { type: String },
		newerLabel: { type: String },
		latestLabel: { type: String },
		statusNames: { attribute: false },
		refSize: { type: Number },
		bodySize: { type: Number },
		closeGlyph: { attribute: false },
		_behind: { state: true },
		_newer: { state: true }
	};
	#following = true;
	/** The first line in view and how far below the list's top it was, before lines changed under a reader. */
	#place = null;
	#resize = null;
	constructor() {
		super();
		this.lines = [];
		this.heading = "";
		this.closeLabel = "";
		this.emptyText = "";
		this.newerLabel = "";
		this.latestLabel = "";
		this.statusNames = {};
		this.refSize = 13;
		this.bodySize = 18;
		this.closeGlyph = null;
		this._behind = false;
		this._newer = 0;
	}
	/** The scrolling list, for the right stick (`scrollBy`) and paging. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** The close button, for the focus route's rect. */
	get closeButton() {
		return this.renderRoot.querySelector("mc-button.close");
	}
	/** Whether the list follows the newest line (the reader is at the bottom). */
	get following() {
		return this.#following;
	}
	/**
	* The controller's activate press: back down to the newest line when the "newer" chip is showing (true), else nothing
	* (false), so the press falls through to whatever it does with the log focused.
	*/
	jumpToLatest() {
		if (this.#following) return false;
		this.scrollToLatest();
		return true;
	}
	/** Back down to the newest line, and following it again. */
	scrollToLatest() {
		const scroller = this.scroller;
		if (scroller) scroller.scrollTop = scroller.scrollHeight;
		this.#following = true;
		this._behind = false;
		this._newer = 0;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => this.#onResize());
			this.#observe();
		}
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#resize?.disconnect();
		this.#resize = null;
	}
	firstUpdated() {
		this.#observe();
		this.scrollToLatest();
	}
	/**
	* Watches the list (a line measured late) and the scroller itself: its height changes with the panel, the viewport
	* and the "newer" chip appearing, none of which need change the list's size. Observing twice is harmless.
	*/
	#observe() {
		const list = this.renderRoot.querySelector(".list");
		const scroller = this.renderRoot.querySelector(".scroller");
		if (list) this.#resize?.observe(list);
		if (scroller) this.#resize?.observe(scroller);
	}
	/** Following keeps the newest line in view; reading back only remeasures. Neither changes a size it watches. */
	#onResize() {
		if (this.#following) this.scrollToLatest();
		else this.#measure();
	}
	/**
	* Reading back, the place is kept by hand (no scroll anchoring in WebKit): the first line in view and its distance
	* from the top are noted before lines change (new ones at the foot, old ones trimmed from the top) and put back after.
	*/
	willUpdate(changed) {
		this.#place = null;
		const scroller = this.scroller;
		if (!changed.has("lines") || !this.hasUpdated || this.#following || !scroller) return;
		for (const line of scroller.querySelectorAll(".line")) if (line.offsetTop + line.offsetHeight >= scroller.scrollTop) {
			this.#place = {
				id: line.dataset.id ?? "",
				offset: line.offsetTop - scroller.scrollTop
			};
			return;
		}
	}
	updated(changed) {
		this.#fitTitle();
		if (!changed.has("lines")) return;
		if (this.#following) {
			this.scrollToLatest();
			return;
		}
		const scroller = this.scroller;
		const place = this.#place;
		if (scroller && place) {
			const rows = /* @__PURE__ */ new Map();
			for (const line of scroller.querySelectorAll(".line")) rows.set(line.dataset.id ?? "", line);
			const kept = rows.get(place.id);
			if (kept) scroller.scrollTop = kept.offsetTop - place.offset;
			else {
				const before = changed.get("lines") ?? [];
				const at = before.findIndex((row) => row.id === place.id);
				const successor = at < 0 ? void 0 : before.slice(at + 1).find((row) => rows.has(row.id));
				const target = (successor && rows.get(successor.id)) ?? scroller.querySelector(".line");
				if (target) scroller.scrollTop = target.offsetTop;
			}
		}
		this.#measure();
	}
	/** The title shrinks (to a floor) so it never runs under the close button, as Phaser's fitText did. */
	#fitTitle() {
		const box = this.renderRoot.querySelector("header h2");
		const word = box?.firstElementChild;
		if (!box || !word || box.clientWidth === 0) return;
		word.style.fontSize = "";
		let size = 26;
		while (word.scrollWidth > box.clientWidth && size > 14) {
			size -= 1;
			word.style.fontSize = `${size}px`;
		}
	}
	#onScroll = () => this.#measure();
	/** Reads where the reader is: at the bottom follows the newest line; above it shows the chip and how much is below. */
	#measure() {
		const scroller = this.scroller;
		if (!scroller) return;
		const below = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
		this.#following = below <= BOTTOM_SLACK_PX;
		this._behind = !this.#following;
		this._newer = this.#following ? 0 : this.#linesBelow(scroller);
	}
	/** How many lines start below the visible part. */
	#linesBelow(scroller) {
		const edge = scroller.scrollTop + scroller.clientHeight;
		const lines = scroller.querySelectorAll(".line");
		let count = 0;
		for (let index = lines.length - 1; index >= 0; index -= 1) {
			if (lines[index].offsetTop < edge) break;
			count += 1;
		}
		return count;
	}
	/** The chip by keyboard (Enter or Space) or a synthesized click (no pointer: `detail` 0); a tap is `tapped`'s. */
	#onChipKey = (event) => {
		if (event.key !== "Enter" && event.key !== " ") return;
		event.preventDefault();
		this.scrollToLatest();
	};
	#onChipClick = (event) => {
		if (event.detail === 0) this.scrollToLatest();
	};
	#press = () => {
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: "close" },
			bubbles: true,
			composed: true
		}));
	};
	render() {
		const glyph = this.closeGlyph;
		return b`<div class="frame" style=${`--ref:${this.refSize}px;--body:${this.bodySize}px`}>
      <header>
        <h2 class="display"><span>${this.heading}</span></h2>
        <div class="close-wrap">
          <mc-button
            class="close"
            kind="quiet"
            style=${`--mc-button-size:var(--mc-small-11, 11px);--mc-label-shift:${glyphLabelShift(glyph ?? void 0)}px`}
            data-stop="close"
            .label=${this.closeLabel}
            ?still=${glyph?.still ?? false}
            @mc-press=${this.#press}
          ></mc-button>
          <div class="close-hit" ${tapped(this.#press)}></div>
          <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
        </div>
      </header>
      <div class="scroller" @scroll=${this.#onScroll}>
        <div class="list">
          ${this.lines.length === 0 ? b`<p class="empty">${this.emptyText}</p>` : c(this.lines, (line) => line.id, (line) => this.#line(line))}
        </div>
      </div>
      ${this._behind ? b`<button
              class="newer"
              type="button"
              ${tapped(() => this.scrollToLatest())}
              @keydown=${this.#onChipKey}
              @click=${this.#onChipClick}
            >
              ${this._newer > 0 ? this.newerLabel.replace("{count}", String(this._newer)) : this.latestLabel}
            </button>` : A}
    </div>`;
	}
	#line(line) {
		return b`<article class="line" data-id=${line.id} data-voice=${line.voice}>
      <div class="ref">${line.ref}</div>
      <p class="text">${line.text}</p>
      ${line.tags.length > 0 ? b`<div class="tags">
              ${line.tags.map((tag) => b`<span class="tag" data-status=${tag.status} ?data-spent=${tag.spent}
                    >${this.statusNames[tag.status] ?? tag.status}</span
                  >`)}
            </div>` : A}
    </article>`;
	}
};
// ../ui/src/components/mc-game-log/mc-game-log.ts
if (!customElements.get("mc-game-log")) customElements.define("mc-game-log", McGameLog);
// ../ui/src/components/mc-section-header/mc-section-header.styles.ts
/**
* A heading in the display face, tracked, in capitals. Inline (the default) a 2px ink rule fills the rest of the line
* before the count; `underline` puts the rule under the whole row instead, the count at the right end.
*/
var McSectionHeaderStyles = i$6`
  :host {
    display: block;
    pointer-events: none;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 100%;
  }
  .label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 17px;
    letter-spacing: 1px;
    line-height: 1.2;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--mc-text-ink);
  }
  .rule {
    flex: 1;
    height: 2px;
    background: var(--mc-fill-ink);
  }
  .count {
    flex: none;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 13px;
    opacity: 0.75;
    white-space: nowrap;
    color: var(--mc-text-ink);
  }
  .head.under {
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    padding: 0 0 6px;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .head.under .label {
    font-size: 24px;
    line-height: 1;
  }
  .head.under.small {
    padding-bottom: 4px;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
  }
  .head.bare .label {
    margin-right: auto;
  }
  .head.small .label {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0;
  }
  .head.caption {
    gap: 8px;
  }
  .head.caption .label {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 12px;
    opacity: var(--mc-section-opacity, 0.6);
  }
`;
// ../ui/src/components/mc-section-header/McSectionHeader.ts
/**
* # Section header
* A Bangers heading with a rule: the title of a block in a list or a panel (the lobby's "The table", the Trophy Room's
* families). By default the rule runs on from the heading to the end of its line; `underline` draws it under the whole
* row instead. A `count` ("3 of 7 · 43%") sits at the right end. With `open` set it leads with a chevron saying whether
* the section is unfolded (a mark and a word, never color alone). Decorative: it takes no press; a folding section's
* owner lays a tap area over it.
*
* @element mc-section-header
* @attr label - The heading, already translated (drawn in capitals).
* @attr count - What is under it, already worded; none when empty.
* @attr size - The heading's font size in px (0: the default for its look, 17 inline, 24 underlined, 13 small).
* @attr level - large (default) | small | caption: a small heading is the body face, bold, with a hairline rule; a caption is a tiny capitals
* label (`--mc-section-opacity` sets its strength) that takes the in-line rule.
* @attr rule - Draws the rule after the heading (on by default; assign `false` for a bare heading).
* @attr underline - Puts the rule under the row, with the count at its right end, instead of in line.
* @prop open - A folding section says whether it is unfolded (true shows a down chevron, false a right one); undefined for a plain heading.
*/
var McSectionHeader = class extends i$3 {
	static styles = [ThemeStyles, McSectionHeaderStyles];
	static properties = {
		label: { type: String },
		count: { type: String },
		size: { type: Number },
		level: {
			type: String,
			reflect: true
		},
		rule: { type: Boolean },
		underline: {
			type: Boolean,
			reflect: true
		},
		open: { attribute: false }
	};
	constructor() {
		super();
		this.label = "";
		this.count = "";
		this.size = 0;
		this.level = "large";
		this.rule = true;
		this.underline = false;
		this.open = void 0;
	}
	render() {
		const chevron = this.open === void 0 ? "" : this.open ? "▾ " : "▸ ";
		const inline = this.rule && !this.underline;
		return b`<div class=${[
			"head",
			this.level,
			this.underline ? "under" : inline ? "" : "bare"
		].filter(Boolean).join(" ")}>
      <span class="label" style=${this.size > 0 ? `font-size:${this.size}px` : A}>${chevron}${this.label}</span>
      ${inline ? b`<span class="rule"></span>` : A}
      ${this.count ? b`<span class="count">${this.count}</span>` : A}
    </div>`;
	}
};
// ../ui/src/components/mc-section-header/mc-section-header.ts
if (!customElements.get("mc-section-header")) customElements.define("mc-section-header", McSectionHeader);
// ../ui/src/components/mc-tab-rail/mc-tab-rail.styles.ts
/** The rail: a parchment ground with a 2px ink frame and equal cells. */
var McTabRailStyles = i$6`
  :host {
    display: flex;
    flex-wrap: wrap;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -1px;
  }
  /* --mc-tab-basis is where the cells wrap (33% makes six tabs two rows of three); --mc-tab-height is a row's height. */
  .cell {
    position: relative;
    flex: 1 1 var(--mc-tab-basis, 0);
    min-width: 0;
    min-height: var(--mc-tab-height, 0);
  }
  mc-button {
    width: 100%;
    height: 100%;
  }
  .badge {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 14px;
    height: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    pointer-events: none;
  }
`;
// ../ui/src/components/mc-tab-rail/McTabRail.ts
/**
* # Tab rail
* A recessed strip of equal cells (`mc-button` kind `rail`), the chosen one an ink fill, with an optional count badge
* on a tab that has news. Pressed only by a tap, like every button. The chosen tab is named by the rail's `selected`
* id or by a tab's own `selected`; either marks the cell (`aria-selected`, `selected`).
*
* @element mc-tab-rail
* @prop tabs - The cells, in order (`TabRailTab`).
* @attr selected - The chosen tab's id.
* @attr prefix - Put before a tab's id in its cell's `data-key` and in the key `mc-activate` reports ("tab:").
* @attr size - The cells' label size in px (0 keeps the button's own).
* @fires mc-activate - A tap on an available cell: `detail.key` is `prefix + id`, `detail.id` the tab's id.
*/
var McTabRail = class extends i$3 {
	static styles = [ThemeStyles, McTabRailStyles];
	static properties = {
		tabs: { attribute: false },
		selected: {
			type: String,
			reflect: true
		},
		prefix: { type: String },
		size: { type: Number },
		label: { type: String }
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "";
		this.prefix = "tab:";
		this.size = 0;
		this.label = "";
	}
	connectedCallback() {
		super.connectedCallback();
		this.setAttribute("role", "tablist");
	}
	updated() {
		if (this.label) this.setAttribute("aria-label", this.label);
		else this.removeAttribute("aria-label");
	}
	/**
	* Brings the chosen tab's cell into view along `scroller` (the rail's own sideways-swiping container, which the host
	* owns): a bare scroll of `scroller`, never of the page. It waits for the rail's own render, so the cell it finds is
	* the one the current `selected` / tab flags drew, not the one before; nothing moves when the cell already shows or the
	* scroller does not overflow. Returns whether the scroller moved.
	*/
	async revealSelected(scroller) {
		await this.updateComplete;
		const chosen = this.tabs.find((tab) => tab.selected === true || this.selected !== "" && tab.id === this.selected);
		if (!chosen || scroller.scrollWidth <= scroller.clientWidth) return false;
		const cell = [...this.renderRoot.querySelectorAll("mc-button")].find((button) => button.dataset.key === this.prefix + chosen.id);
		if (!cell) return false;
		const from = scroller.getBoundingClientRect();
		const at = cell.getBoundingClientRect();
		const before = scroller.scrollLeft;
		if (at.left < from.left) scroller.scrollLeft += at.left - from.left;
		else if (at.right > from.right) scroller.scrollLeft += at.right - from.right;
		return scroller.scrollLeft !== before;
	}
	/** Resolves the id against the tabs as they are now: a tab removed or disabled since the last render takes no press. */
	#press(id) {
		const tab = this.tabs.find((candidate) => candidate.id === id);
		if (!tab || this.#unavailable(tab)) return;
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: {
				key: this.prefix + tab.id,
				id: tab.id
			},
			bubbles: true,
			composed: true
		}));
	}
	#unavailable(tab) {
		return tab.disabled !== void 0 && tab.disabled !== false;
	}
	render() {
		return b`${c(this.tabs, (tab) => tab.id, (tab) => {
			const chosen = tab.selected === true || this.selected !== "" && tab.id === this.selected;
			return b`<div class="cell">
          <mc-button
            data-key=${this.prefix + tab.id}
            data-stop=${this.prefix + tab.id}
            kind="rail"
            role="tab"
            aria-selected=${chosen ? "true" : "false"}
            style=${this.size ? `--mc-button-size:${this.size}px` : ""}
            .label=${tab.label}
            ?selected=${chosen}
            ?disabled=${this.#unavailable(tab)}
            .reason=${typeof tab.disabled === "string" ? tab.disabled : ""}
            @mc-press=${() => this.#press(tab.id)}
          ></mc-button>
          ${tab.badge && tab.badge > 0 && !chosen ? b`<span class="badge">${tab.badge > 9 ? "9+" : tab.badge}</span>` : A}
        </div>`;
		})}`;
	}
};
// ../ui/src/components/mc-tab-rail/mc-tab-rail.ts
if (!customElements.get("mc-tab-rail")) customElements.define("mc-tab-rail", McTabRail);
// ../ui/src/shared/crop.ts
/**
* A cover picture `object-position`. A plain focal point is a share of the overflow (CSS own `object-position`). A
* `centered` one puts the middle of the crop on the point and keeps the crop inside the picture (the client cover crop,
* as a hero `focus.json` means it), which needs the picture natural size: until it has loaded the point is used as a share.
*/
function objectPositionFor(subject, natural, box) {
	if (!subject.centered || !natural) return `${subject.x * 100}% ${subject.y * 100}%`;
	const scale = Math.max(box.width / natural.width, box.height / natural.height);
	const share = (length, extent, point) => {
		const crop = Math.min(length, extent / scale);
		const room = length - crop;
		return room <= 0 ? 50 : Math.max(0, Math.min(room, point * length - crop / 2)) / room * 100;
	};
	return `${share(natural.width, box.width, subject.x)}% ${share(natural.height, box.height, subject.y)}%`;
}
// ../ui/src/components/mc-picture-tile/mc-picture-tile.styles.ts
/** The box: a ground under the picture and an ink frame drawn inside its edge; no press of its own. */
var McPictureTileStyles = i$6`
  :host {
    display: block;
    pointer-events: none;
  }
  /* A tile that stands for a card listens for the mouse (the card hover popover and Inspect): it takes pointer events. */
  :host([card-id]:not([card-id=""])) {
    pointer-events: auto;
  }
  .tile {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-spent);
    color: var(--mc-text-paper);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    container-type: size;
  }
  :host([ground="ink"]) .tile {
    background: var(--mc-fill-ink);
  }
  :host([ground="parchment"]) .tile {
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    user-select: none;
  }
  img.dim {
    filter: grayscale(1);
    opacity: 0.3;
  }
  .missing {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    text-align: center;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .missing.letter {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 55cqh;
    letter-spacing: 0;
    opacity: 0.3;
  }
`;
// ../ui/src/components/mc-picture-tile/McPictureTile.ts
/**
* # Picture tile
* A picture in a frame and nothing else: the file loads when it scrolls near (`loading="lazy"`), fills the box cropped
* around a focal point (or fits whole with `fit="contain"`, a card scan), and says `missing` in a word when there is no
* picture or it fails to load, so a missing picture never reads as an empty box. Decorative: the part that holds it
* takes any press, hover and focus ring. Captions, chips and badges are compositions built from it
* (`mc-picture-card`, `mc-list-row`, `mc-media-row`).
*
* The picture comes either as separate properties (`src`, `missing`, `fit`, `subject`) or as one `picture`
* (`PictureSource`: src, fill, missing, cover with an optional centered crop, retry), which wins when set.
*
* @element mc-picture-tile
* @attr src - The picture's URL; empty for none.
* @attr missing - What the box says while there is no picture, already translated.
* @attr fit - cover (default) | contain.
* @prop subject - Where the subject sits (`PictureFocus`, 0 to 1 each way; centered by default). Used by `cover`.
* @prop picture - The picture as one value (`PictureSource`); overrides `src`, `missing`, `fit` and `subject`.
* @attr frame - The ink frame's width in px (2; 0 for none).
* @attr ground - spent (default) | ink | parchment: what shows behind and round the picture.
* @attr dim - A gray, faded ghost of the picture on its ground (a locked tile).
* @attr letter - `missing` is one letter drawn big and faint (a pack initial) rather than a small caption.
* @attr card-id - The card the picture stands for: with one it is a card picture (`watchCard`), a mouse over it raises
*   `mc-card-hover` and a hold `mc-card-inspect`. Read when the mouse arrives, so a re-render needs no rebinding.
* @prop cardFace - Which face, when not the card default (a villain stage, a hero side); sent with the card.
* @fires mc-card-hover - See `watchCard` (with a `card-id`).
* @fires mc-card-hover-end - See `watchCard`.
* @fires mc-card-inspect - See `watchCard`.
* @fires mc-image-load - The picture loaded.
* @fires mc-image-error - The picture failed to load; `detail.src` (`PictureErrorDetail`), and `detail.key` (the
*   `picture.retry`, once per key until one loads) when the picture names where its URL came from.
*/
var McPictureTile = class extends i$3 {
	static styles = [ThemeStyles, McPictureTileStyles];
	static properties = {
		src: { type: String },
		missing: { type: String },
		fit: {
			type: String,
			reflect: true
		},
		subject: { attribute: false },
		picture: { attribute: false },
		frame: { type: Number },
		ground: {
			type: String,
			reflect: true
		},
		dim: {
			type: Boolean,
			reflect: true
		},
		letter: { type: Boolean },
		cardId: {
			type: String,
			attribute: "card-id",
			reflect: true
		},
		cardFace: { attribute: false },
		failedSrc: { state: true }
	};
	/** Retry keys already asked about; cleared when one of their pictures loads. */
	#retried = /* @__PURE__ */ new Set();
	/** The natural size of each picture that has loaded, for a crop centered on a focal point. */
	#sizes = /* @__PURE__ */ new Map();
	constructor() {
		super();
		this.src = "";
		this.missing = "";
		this.fit = "cover";
		this.subject = {
			x: .5,
			y: .5
		};
		this.picture = null;
		this.frame = 2;
		this.ground = "spent";
		this.dim = false;
		this.letter = false;
		this.cardId = "";
		this.cardFace = void 0;
		this.failedSrc = "";
		new HostCardWatch(this, () => this.cardId ? this.cardFace === void 0 ? { cardId: this.cardId } : {
			cardId: this.cardId,
			face: this.cardFace
		} : null);
	}
	render() {
		const p = this.picture;
		const src = p ? p.src ?? "" : this.src;
		const missing = p ? p.missing ?? "" : this.missing;
		const fit = p ? p.cover ? "cover" : "contain" : this.fit;
		const subject = p?.cover ?? this.subject;
		const retry = p?.retry;
		const gone = src === "" || this.failedSrc === src;
		const outline = this.frame > 0 ? `outline-width:${this.frame}px` : "outline:none";
		return b`<div class="tile" style=${p?.fill ? `${outline};background:${p.fill}` : outline}>
      ${gone ? missing ? b`<span class=${this.letter ? "missing letter" : "missing"}>${missing}</span>` : A : b`<img
              class=${this.dim ? "dim" : ""}
              src=${src}
              alt=""
              loading="lazy"
              decoding="async"
              draggable="false"
              style=${fit === "cover" ? `object-fit:cover;object-position:${objectPositionFor(subject, this.#sizes.get(src), {
			width: this.clientWidth || 1,
			height: this.clientHeight || 1
		})}` : "object-fit:contain"}
              @load=${(event) => {
			if (retry !== void 0) this.#retried.delete(retry);
			const img = event.target;
			if (subject.centered && !this.#sizes.has(src) && img.naturalWidth > 0) {
				this.#sizes.set(src, {
					width: img.naturalWidth,
					height: img.naturalHeight
				});
				this.requestUpdate();
			}
			this.dispatchEvent(new CustomEvent("mc-image-load", {
				bubbles: true,
				composed: true
			}));
		}}
              @error=${() => {
			this.failedSrc = src;
			const detail = {
				src,
				...retry !== void 0 ? { key: retry } : {}
			};
			if (retry !== void 0) {
				if (this.#retried.has(retry)) return;
				this.#retried.add(retry);
			}
			this.dispatchEvent(new CustomEvent("mc-image-error", {
				detail,
				bubbles: true,
				composed: true
			}));
		}}
            />`}
    </div>`;
	}
};
// ../ui/src/components/mc-picture-tile/mc-picture-tile.ts
if (!customElements.get("mc-picture-tile")) customElements.define("mc-picture-tile", McPictureTile);
// ../ui/src/shared/fit-text.ts
/**
* One-line texts shrink to fit their width, as the client's Phaser `fitText` does: smaller down to the caption floor
* (8px, grown on desktop like every small size), after which the stylesheet cuts them with an ellipsis. Mark a text
* with `data-fit` (and `data-size`, its own size as CSS, when that is set inline); the element needs a width of its own and `overflow: hidden`.
*/
function fitTextWithin(root) {
	for (const element of root.querySelectorAll("[data-fit]")) {
		element.style.fontSize = element.dataset.size ?? "";
		const style = getComputedStyle(element);
		const floor = Number(element.dataset.floor) || parseFloat(style.getPropertyValue("--mc-small-8")) || 8;
		let size = parseFloat(style.fontSize);
		while (element.scrollWidth > element.clientWidth && size > floor) {
			size = Math.max(floor, size - .5);
			element.style.fontSize = `${size}px`;
		}
	}
}
// ../ui/src/shared/text-line.ts
/** A size as CSS: the small sizes follow the client's desktop type bump. */
var sizeCss = (size) => size <= 12 ? `var(--mc-small-${Math.round(size)}, ${size}px)` : `${size}px`;
/** A line as a template: a block `height` tall that `fitTextWithin` shrinks to its width. */
function lineOf(line) {
	const style = [
		`font-size:${sizeCss(line.size)}`,
		`height:${line.height}px`,
		`line-height:${line.height}px`,
		`font-weight:${line.weight ?? 400}`,
		line.opacity !== void 0 ? `opacity:${line.opacity}` : "",
		line.label ? "text-transform:uppercase;letter-spacing:1.2px" : ""
	].join(";");
	const floor = line.floor ?? A;
	return b`<div class="line" data-fit data-size=${sizeCss(line.size)} data-floor=${floor} style=${style}>${line.text}</div>`;
}
// ../ui/src/components/mc-picture-card/mc-picture-card.styles.ts
/** An ink-framed card: the picture tile on ink, a parchment caption under it, a 2px ink frame over both. */
var McPictureCardStyles = i$6`
  :host {
    display: block;
    position: relative;
    overflow: hidden;
    background: var(--mc-fill-parchment);
    pointer-events: none;
  }
  :host([paper]) {
    background: var(--mc-fill-paper);
  }
  .art {
    position: absolute;
    left: 0;
    top: 0;
    right: 0;
    background: var(--mc-fill-ink);
    overflow: hidden;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .initial {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--mc-font-display);
    color: var(--mc-text-paper);
    opacity: 0.18;
    line-height: 1;
  }
  .chip {
    position: absolute;
    left: 8px;
    top: 8px;
    padding: 4px 6px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    line-height: 1.2;
    white-space: nowrap;
    color: var(--mc-text-paper);
    background: var(--mc-fill-red);
  }
  .chip.locked {
    background: var(--mc-fill-ink);
    outline: 1px solid var(--mc-line-paper);
    outline-offset: -1px;
  }
  .tag {
    position: absolute;
    right: 8px;
    top: 8px;
    max-width: calc(100% - 16px);
    padding: 3px 6px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-paper);
    background: var(--mc-fill-ink);
    outline: 1px solid var(--mc-line-paper);
    outline-offset: -1px;
  }
  .plate {
    position: absolute;
    left: 6px;
    top: 6px;
    max-width: calc(100% - 12px);
    padding: 2px 5px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-paper);
    background: var(--mc-fill-ink);
    outline: 1.5px solid var(--mc-line-red);
    outline-offset: -1.5px;
  }
  .stamps {
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: 6px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    pointer-events: none;
  }
  .stamp {
    padding: 2px 5px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1.2;
    white-space: nowrap;
    box-shadow: inset 0 0 0 1px var(--mc-line-ink);
  }
  .caption {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 7px 8px 0;
    min-width: 0;
  }
  .title {
    font-weight: 800;
    font-size: 13px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-ink);
  }
  .title.display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .detail {
    margin-top: 7px;
    font-size: var(--mc-small-10);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-ink);
    opacity: 0.75;
  }
  /* A two-line detail wraps and clips at two lines instead of one cut line. */
  .detail.two {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
  }
  .detail.alert {
    color: var(--mc-text-red);
    opacity: 1;
  }
  .detail.caution {
    color: var(--mc-text-ink);
    opacity: 1;
    font-weight: 800;
  }
  .stripe {
    position: absolute;
    left: 0;
    right: 0;
    height: 7px;
    display: flex;
  }
  .stripe span {
    flex: 1;
  }
  .words {
    position: absolute;
    left: 8px;
    right: 8px;
  }
  .line {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .frame {
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 0 var(--mc-card-border, 2px) var(--mc-card-frame, var(--mc-line-ink));
    pointer-events: none;
  }
  .tap {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    appearance: none;
    background: none;
    border: 0;
    padding: 0;
    margin: 0;
    cursor: pointer;
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
  }
  .tap:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -6px;
  }
`;
// ../ui/src/components/mc-picture-card/McPictureCard.ts
/**
* # Picture card
* A shelf card: an `mc-picture-tile` over its words, in one ink frame. Two ways to fill it, which can be mixed:
*
* - a `model` (`McPictureCardModel`): the picture cropped around a focal point (a gray faded ghost when `dim`), a status
*   chip on it and a caption strip with a title and a detail line. With no picture, or one that fails to load, the
*   faint `initial` stands in. Decorative: the screen puts a tap area over it.
* - `picture` (`PictureSource`), `lines` (`TextLine`s under the picture, each shrinking to fit), an optional `stripe` of
*   colours across the picture foot, an `art-height`, and a `heavy` frame (selected, or the one in use). With an
*   `activate-key` the card takes its own tap and raises `mc-activate`; a swipe lift does not.
*
* `mc-image-load` and `mc-image-error` from the picture bubble up unchanged.
*
* @element mc-picture-card
* @prop model - A chip-and-caption card (`McPictureCardModel`).
* @prop picture - The picture as one value; overrides the model picture.
* @prop lines - Words under the picture.
* @prop stripe - Stripe colours across the picture foot (CSS colours), equal shares.
* @attr art-height - The picture height in px; 0 (default) fills the card above the model caption strip.
* @attr art-ratio - With no `art-height`: the picture's height as a share of the card's width (0.66), in CSS, so a grid
*   tile needs no measuring. The card's parent must be a size container (`container-type: inline-size`: `cqw` is its width).
* @attr heavy - The heavier frame.
* @attr paper - A paper ground instead of parchment.
* @attr selected - The chosen card: a 4px red frame (the screen also says so in words, in the chip).
* @attr activate-key - The key `mc-activate` carries; with none the card takes no press of its own.
* @attr stop-key - The screen focus stop for this card (`data-stop` on its press button, read by `focusStopsOf`); the
*   button also has an `inspect()` when there is an `inspect-key`.
* @attr card-id - The card the picture shows: the mouse over the card raises `mc-card-hover` and `mc-card-hover-end`
*   (`watchCard`); `card-face` (a property) is the face when it is not the card default.
* @attr inspect-key - With an `activate-key`: a press-and-hold or a right-click raises `mc-inspect` with this key (the
*   release that ended a hold is not a tap).
* @fires mc-activate - `detail.key`: the card was tapped.
* @fires mc-tile-focus - `detail.key`: the card's button took focus (the screen's keyboard route follows it).
* @fires mc-inspect - `detail.key`: the card was held or right-clicked.
*/
var McPictureCard = class extends i$3 {
	static styles = [ThemeStyles, McPictureCardStyles];
	static properties = {
		model: { attribute: false },
		picture: { attribute: false },
		lines: { attribute: false },
		stripe: { attribute: false },
		artHeight: {
			type: Number,
			attribute: "art-height"
		},
		artRatio: {
			type: Number,
			attribute: "art-ratio"
		},
		heavy: {
			type: Boolean,
			reflect: true
		},
		paper: {
			type: Boolean,
			reflect: true
		},
		selected: {
			type: Boolean,
			reflect: true
		},
		activateKey: {
			type: String,
			attribute: "activate-key"
		},
		stopKey: {
			type: String,
			attribute: "stop-key"
		},
		cardId: {
			type: String,
			attribute: "card-id"
		},
		cardFace: { attribute: false },
		inspectKey: {
			type: String,
			attribute: "inspect-key"
		},
		label: { type: String },
		failedSrc: { state: true }
	};
	constructor() {
		super();
		this.model = null;
		this.picture = null;
		this.lines = [];
		this.stripe = [];
		this.artHeight = 0;
		this.artRatio = 0;
		this.heavy = false;
		this.paper = false;
		this.selected = false;
		this.activateKey = "";
		this.stopKey = "";
		this.cardId = "";
		this.cardFace = void 0;
		this.inspectKey = "";
		this.label = "";
		this.failedSrc = "";
	}
	/** The picture element: where a card hover popover is wanted. */
	get artElement() {
		return this.renderRoot.querySelector("mc-picture-tile");
	}
	#detailClass(m) {
		return [
			"detail",
			m.detailTone !== "meta" ? m.detailTone : "",
			m.detailLines === 2 ? "two" : ""
		].filter(Boolean).join(" ");
	}
	#unwatch = null;
	connectedCallback() {
		super.connectedCallback();
		this.#unwatch = watchCard(this, () => this.cardId ? {
			cardId: this.cardId,
			face: this.cardFace
		} : null);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#unwatch?.();
		this.#unwatch = null;
	}
	updated() {
		fitTextWithin(this.renderRoot);
		const button = this.renderRoot.querySelector("button.tap");
		if (!button) return;
		if (this.inspectKey) button.inspect = () => this.dispatchEvent(new CustomEvent("mc-inspect", {
			detail: { key: this.inspectKey },
			bubbles: true,
			composed: true
		}));
		else delete button.inspect;
	}
	#pressing = false;
	#activate() {
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: this.activateKey },
			bubbles: true,
			composed: true
		}));
	}
	#nameOf() {
		const m = this.model;
		return m ? [
			m.title,
			m.detail,
			m.tag ?? "",
			...(m.stamps ?? []).map((stamp) => stamp.label),
			m.chip
		].filter((part) => part.length > 0).join(", ") : "";
	}
	render() {
		const m = this.model;
		if (!m && !this.picture) return A;
		const caption = m ? m.captionHeight ?? 52 : 0;
		const artSize = this.artHeight > 0 ? `${this.artHeight}px` : this.artRatio > 0 ? `calc(100cqw * ${this.artRatio})` : null;
		const art = artSize !== null ? `height:${artSize}` : `bottom:${caption}px`;
		const chosen = this.selected || m?.selected === true;
		this.style.setProperty("--mc-card-border", chosen ? "4px" : this.heavy ? "5px" : "2px");
		this.style.setProperty("--mc-card-frame", chosen ? "var(--mc-line-red)" : "var(--mc-line-ink)");
		const picture = this.picture ?? (m && m.src ? {
			src: m.src,
			cover: {
				x: .5,
				y: m.focusY
			}
		} : null);
		const gone = !picture?.src || picture.src === this.failedSrc;
		const stamps = m?.stamps ?? [];
		return b`
      <div class="art" style=${art}>
        ${picture ? b`<mc-picture-tile
                .picture=${picture}
                .frame=${this.picture ? 2 : 0}
                .dim=${m?.dim ?? false}
                ground="ink"
                @mc-image-error=${(event) => {
			this.failedSrc = event.detail.src;
		}}
              ></mc-picture-tile>` : A}
        ${m && gone ? b`<span class="initial" style=${`font-size:${Math.round(this.clientHeight * .3)}px`}
                >${m.initial}</span
              >` : A}
        ${m?.chip ? b`<span class=${m.chipTone === "locked" ? "chip locked" : "chip"}>${m.chip}</span>` : A}
        ${m?.plate ? b`<span class="plate" data-fit>${m.plate}</span>` : A}
        ${m?.tag ? b`<span class="tag">${m.tag}</span>` : A}
        ${stamps.length > 0 ? b`<span class="stamps"
                >${stamps.map((stamp) => b`<span class="stamp" style=${`background:${stamp.fill};color:${stamp.ink}`}
                      >${stamp.label}</span
                    >`)}</span
              >` : A}
      </div>
      ${this.stripe.length > 0 ? b`<div class="stripe" style=${`top:${artSize === null ? "0px" : `calc(${artSize} - 7px)`}`}>
              ${this.stripe.map((color) => b`<span style=${`background:${color}`}></span>`)}
            </div>` : A}
      ${m ? b`<div class="caption" style=${`height:${caption}px`}>
              <div
                class=${m.titleDisplay ? "title display" : "title"}
                style=${m.titleDisplay && m.titleSize ? `font-size:${m.titleSize}px` : ""}
                .textContent=${m.title}
              ></div>
              <div class=${this.#detailClass(m)} .textContent=${m.detail}></div>
            </div>` : A}
      ${this.lines.length > 0 ? b`<div class="words" style=${`top:${artSize === null ? "6px" : `calc(${artSize} + 6px)`}`}>${this.lines.map(lineOf)}</div>` : A}
      <div class="frame"></div>
      ${this.activateKey ? b`<button
              type="button"
              class="tap"
              data-stop=${this.stopKey || A}
              aria-label=${this.label || this.#nameOf() || A}
              aria-pressed=${this.selected || m?.selected === true ? "true" : "false"}
              @pointerdown=${() => {
			this.#pressing = true;
			setTimeout(() => this.#pressing = false, 0);
		}}
              @focus=${() => {
			if (this.#pressing) return;
			this.dispatchEvent(new CustomEvent("mc-tile-focus", {
				detail: { key: this.activateKey },
				bubbles: true,
				composed: true
			}));
		}}
              @click=${(event) => {
			if (event.detail === 0) this.#activate();
		}}
              ${tapped(() => this.#activate(), this.inspectKey ? () => this.dispatchEvent(new CustomEvent("mc-inspect", {
			detail: { key: this.inspectKey },
			bubbles: true,
			composed: true
		})) : void 0)}
            ></button>` : A}
    `;
	}
};
// ../ui/src/components/mc-picture-card/mc-picture-card.ts
if (!customElements.get("mc-picture-card")) customElements.define("mc-picture-card", McPictureCard);
// ../ui/src/components/mc-list-row/mc-list-row.styles.ts
/** A parchment row with a 2px ink outline and a round badge at the left; a picture row is 76px of absolute parts. */
var McListRowStyles = i$6`
  :host {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px 0 8px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -1px;
    color: var(--mc-text-ink);
    pointer-events: none;
  }
  :host(.closed) {
    outline-color: color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
  }
  :host(.active) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .badge {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    height: calc(100% - 16px);
    aspect-ratio: 1;
    border-radius: var(--mc-badge-radius, 50%);
    background: var(--mc-badge-fill, var(--mc-fill-red));
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: 14px;
  }
  .badge.closed {
    background: color-mix(in srgb, var(--mc-fill-ink) 25%, transparent);
  }
  .title-words {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-self: stretch;
    padding: 5px 0 4px;
  }
  .title {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host(.closed) .title {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  .detail {
    font-size: var(--mc-small-10);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 0.75;
  }
  .detail.alert {
    color: var(--mc-text-red);
    opacity: 1;
  }

  :host([rich]) {
    display: block;
    position: relative;
    height: 76px;
    padding: 0;
    background: var(--mc-fill-paper);
    outline: none;
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
  }
  :host([rich]) .border {
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 0 var(--mc-row-border, 2px) var(--mc-line-ink);
    pointer-events: none;
  }
  :host([rich]) mc-picture-tile {
    position: absolute;
    left: 10px;
    top: 10px;
    width: 56px;
    height: 56px;
  }
  :host([rich]) .words {
    position: absolute;
    left: 76px;
    right: 110px;
    top: 8px;
  }
  :host([rich]) .line {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([rich]) .tap {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    right: 108px;
    cursor: pointer;
  }
  :host([rich]) .trailing {
    position: absolute;
    right: 10px;
    top: 16px;
    width: 92px;
    height: 44px;
  }
  /* A badge row's own control (the trailing slot) keeps its size and takes its presses. */
  :host(:not([rich])) ::slotted(*) {
    flex: none;
    width: auto;
    height: auto;
    pointer-events: auto;
  }
  ::slotted(*) {
    display: block;
    width: 100%;
    height: 100%;
  }
`;
// ../ui/src/components/mc-list-row/McListRow.ts
/**
* # List row
* One row of a list, in one of two shapes:
*
* - **Badge row** (`model`, `McListRowModel`): a round badge, a title and a detail line. States read by more than
*   color: a closed row dims its title and prints its detail as the red "what opens it" line, the current row inverts
*   to ink. Decorative: the screen puts a tap area over it, or fills the `trailing` slot with a control at the right
*   end (a Rejoin button), which takes its own presses. `--mc-badge-fill` and `--mc-badge-radius` change the badge's
*   ground and shape (an ink square for a room's letter).
* - **Picture row** (`picture` and/or `lines`): 76px high, a square `mc-picture-tile`, up to three `TextLine`s and, at
*   the right, a control in the `trailing` slot (a Pick button, 92 by 44px). A `heavy` frame marks the selected row or
*   the one in use. With an `activate-key` a tap on the row (not on the control) raises `mc-activate`; a swipe lift
*   does not.
*
* @element mc-list-row
* @prop model - A badge row (`McListRowModel`).
* @prop picture - A picture row's picture (`PictureSource`).
* @prop lines - A picture row's words.
* @attr heavy - The heavier frame (picture row).
* @attr activate-key - The key `mc-activate` carries; with none the row takes no press of its own.
* @attr rich - Reflected: the row is a picture row.
* @slot trailing - The control at the right of a row: a picture row's Pick button, or a badge row's own control.
* @fires mc-activate - `detail.key`: the picture row was tapped.
*/
var McListRow = class extends i$3 {
	static styles = [ThemeStyles, McListRowStyles];
	static properties = {
		model: { attribute: false },
		picture: { attribute: false },
		lines: { attribute: false },
		heavy: {
			type: Boolean,
			reflect: true
		},
		activateKey: {
			type: String,
			attribute: "activate-key"
		},
		rich: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.picture = null;
		this.lines = [];
		this.heavy = false;
		this.activateKey = "";
		this.rich = false;
	}
	/** The picture element of a picture row: where a card hover popover is wanted. */
	get artElement() {
		return this.renderRoot.querySelector("mc-picture-tile");
	}
	willUpdate(_changed) {
		this.rich = this.picture !== null || this.lines.length > 0;
	}
	updated() {
		this.style.setProperty("--mc-row-border", this.heavy ? "5px" : "2px");
		fitTextWithin(this.renderRoot);
	}
	#activate = () => {
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: this.activateKey },
			bubbles: true,
			composed: true
		}));
	};
	render() {
		if (this.rich) {
			this.classList.remove("closed", "active");
			return b`<div class="border"></div>
        <mc-picture-tile .picture=${this.picture ?? { src: null }} .frame=${2}></mc-picture-tile>
        <div class="words">${this.lines.map(lineOf)}</div>
        ${this.activateKey ? b`<div class="tap" ${tapped(this.#activate)}></div>` : A}
        <div class="trailing"><slot name="trailing"></slot></div>`;
		}
		const m = this.model;
		if (!m) return A;
		this.classList.toggle("closed", !m.open);
		this.classList.toggle("active", m.active);
		return b`
      <span class=${m.open ? "badge" : "badge closed"}>${m.leading}</span>
      <span class="title-words">
        <span class="title">${m.title}</span>
        <span class=${m.open ? "detail" : "detail alert"}>${m.detail}</span>
      </span>
      <slot name="trailing"></slot>
    `;
	}
};
// ../ui/src/components/mc-list-row/mc-list-row.ts
if (!customElements.get("mc-list-row")) customElements.define("mc-list-row", McListRow);
// ../ui/src/components/mc-aspect-stamps/mc-aspect-stamps.styles.ts
var McAspectStampsStyles = i$6`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-width: 0;
  }
  .stamp {
    background: var(--stamp-fill);
    color: var(--stamp-ink);
    font-weight: 800;
    font-size: var(--mc-small-9);
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* The tag look: small tags with an inset outline. */
  :host([look="tag"]) .stamp {
    padding: 2px 5px;
    letter-spacing: 1px;
    line-height: 1.2;
    box-shadow: inset 0 0 0 1px var(--mc-line-ink);
  }

  /* The foot look: flush against each other along the picture's foot. */
  :host([look="foot"]) {
    gap: 0;
  }
  :host([look="foot"]) .stamp {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 2px 4px;
    /* Tight, so a long aspect word (LEADERSHIP, PROTECTION) fits a narrow picture whole. */
    letter-spacing: 0.3px;
    line-height: 1.1;
  }

  /* The fit look: one chip per aspect across the width, saying as much of its name as it has room for. */
  :host([look="fit"]) {
    flex-wrap: nowrap;
    gap: 0;
    height: 14px;
    pointer-events: none;
  }
  :host([look="fit"]) .stamp {
    flex: 1 1 0;
    min-width: 0;
    container-type: inline-size;
    display: flex;
    align-items: center;
    justify-content: center;
    outline: 1px solid var(--mc-line-ink);
    outline-offset: -0.5px;
    font-family: var(--mc-font-body);
    font-size: 9px;
    letter-spacing: 0.4px;
    line-height: 1;
    overflow: hidden;
  }
  .code,
  .full {
    display: none;
  }
  @container (min-width: 27px) {
    .letter {
      display: none;
    }
    .code {
      display: inline;
    }
  }
  @container (min-width: 41px) {
    .word[data-fit="short"] .code {
      display: none;
    }
    .word[data-fit="short"] .full {
      display: inline;
    }
  }
  @container (min-width: 55px) {
    .word[data-fit="mid"] .code {
      display: none;
    }
    .word[data-fit="mid"] .full {
      display: inline;
    }
  }
  @container (min-width: 76px) {
    .word[data-fit="long"] .code {
      display: none;
    }
    .word[data-fit="long"] .full {
      display: inline;
    }
  }
`;
// ../ui/src/components/mc-aspect-stamps/McAspectStamps.ts
/** How long a name is, by the room it needs: 41px for a short one, 55px for JUSTICE, 76px for the ten-letter aspects. */
var fitOf = (label) => label.length <= 5 ? "short" : label.length <= 7 ? "mid" : "long";
/**
* # Aspect stamps
* The aspect marks of a deck: the aspect's name on its printed frame colour, one stamp per aspect the deck uses, never
* colour alone. Decorative; the picture or row that holds it takes any press and hover. Three looks:
*
* - **tag** (default): wrapping tags with a small gap and an inset outline, in the words column of a deck row.
* - **foot**: flush stamps along the foot of a picture, wrapping, each cut with an ellipsis (the deck look of a media row).
* - **fit**: one chip per aspect side by side across the picture's width, 14px tall, each writing its whole name, else
*   its three-letter `code`, else its first `letter`, by the room it has (a container query per chip, so no width is
*   measured). Past games' hero pictures.
*
* @element mc-aspect-stamps
* @attr look - tag (default) | foot | fit.
* @prop stamps - The stamps (`McAspectStamp`): `label`, `fill`, `ink` as CSS colours, and for `fit` the short forms.
*/
var McAspectStamps = class extends i$3 {
	static styles = [ThemeStyles, McAspectStampsStyles];
	static properties = {
		stamps: { attribute: false },
		look: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.stamps = [];
		this.look = "tag";
	}
	render() {
		if (this.look === "fit") return b`${c(this.stamps, (stamp) => stamp.label, (stamp) => b`<span class="stamp" style=${`--stamp-fill:${stamp.fill};--stamp-ink:${stamp.ink}`}
            ><span class="word" data-fit=${fitOf(stamp.label)}
              ><span class="letter">${stamp.letter ?? stamp.label.slice(0, 1)}</span
              ><span class="code">${stamp.code ?? stamp.label.slice(0, 3)}</span
              ><span class="full">${stamp.label}</span></span
            ></span
          >`)}`;
		return b`${this.stamps.map((stamp) => b`<span class="stamp" style=${`--stamp-fill:${stamp.fill};--stamp-ink:${stamp.ink}`}>${stamp.label}</span>`)}`;
	}
};
// ../ui/src/components/mc-aspect-stamps/mc-aspect-stamps.ts
if (!customElements.get("mc-aspect-stamps")) customElements.define("mc-aspect-stamps", McAspectStamps);
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/style-map.js
/**
* @license
* Copyright 2018 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var n = "important";
var i = " !" + n;
var o = e$1(class extends i$1 {
	constructor(t) {
		if (super(t), t.type !== t$1.ATTRIBUTE || "style" !== t.name || t.strings?.length > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
	}
	render(t) {
		return Object.keys(t).reduce((e, r) => {
			const s = t[r];
			return null == s ? e : e + `${r = r.includes("-") ? r : r.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g, "-$&").toLowerCase()}:${s};`;
		}, "");
	}
	update(e, [r]) {
		const { style: s } = e.element;
		if (void 0 === this.ft) return this.ft = new Set(Object.keys(r)), this.render(r);
		for (const t of this.ft) r[t] ?? (this.ft.delete(t), t.includes("-") ? s.removeProperty(t) : s[t] = null);
		for (const t in r) {
			const e = r[t];
			if (null != e) {
				this.ft.add(t);
				const r = "string" == typeof e && e.endsWith(i);
				t.includes("-") || r ? s.setProperty(t, r ? e.slice(0, -11) : e, r ? n : "") : s[t] = e;
			}
		}
		return E;
	}
});
// ../ui/src/components/mc-media-row/mc-media-row.styles.ts
/**
* The pack look: a parchment ground, a 2px ink frame, a 5:7 picture at the left, then the text column. The deck look:
* a card ground with a heavier frame inset in the row, the picture and its stamps at the left, display type for the title.
*/
var McMediaRowStyles = i$6`
  :host {
    display: block;
    position: relative;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
  }
  :host([look="deck"]) {
    cursor: default;
    pointer-events: none;
  }
  /* The picture takes the pointer again, so a mouse over it can open the card popover (its taps still reach the row's own press target). */
  :host([look="deck"]) .art mc-picture-tile {
    pointer-events: auto;
  }
  .row {
    position: relative;
    display: flex;
    gap: 10px;
    width: 100%;
    height: 100%;
    padding: 6px 8px 6px 6px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    overflow: hidden;
  }
  .art {
    position: relative;
    flex: 0 0 auto;
    height: 100%;
    aspect-ratio: 5 / 7;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .text {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .heading {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 14px;
    line-height: 1.2;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-ink);
  }
  .meta,
  .summary {
    font-family: var(--mc-font-body);
    font-size: var(--mc-small-10, 10px);
    line-height: 1.25;
    color: var(--mc-text-ink);
  }
  .meta {
    margin-top: 4px;
    opacity: 0.6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .summary {
    margin-top: 3px;
    opacity: 0.9;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .footline {
    margin-top: auto;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .foot {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    opacity: 0.6;
    white-space: nowrap;
    color: var(--mc-text-ink);
  }
  .badge {
    flex: 0 1 auto;
    min-width: 0;
    padding: 4px 7px;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-ink);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .badge.solid {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    outline: none;
  }

  /* The deck look. */
  .group {
    position: absolute;
    left: 4px;
    top: 2px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  .row.deck {
    display: block;
    position: absolute;
    left: 4px;
    right: 4px;
    bottom: 4px;
    width: auto;
    height: auto;
    padding: 0;
    gap: 0;
    background: var(--mc-fill-card);
    outline: 2.5px solid var(--mc-line-ink);
    outline-offset: -1.25px;
    color: var(--mc-text-ink);
    overflow: visible;
    container-type: size;
  }
  .row.deck.selected {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    outline-width: 3px;
  }
  .row.deck.alert {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -1.5px;
  }
  .row.deck.dim .art,
  .row.deck.dim .heading {
    opacity: 0.55;
  }
  .row.deck .art {
    position: absolute;
    left: 6px;
    top: 6px;
    bottom: 6px;
    height: auto;
    aspect-ratio: auto;
    overflow: hidden;
    background: var(--mc-fill-parchment);
  }
  .art mc-aspect-stamps {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }
  .row.deck .text {
    position: absolute;
    top: 8px;
    bottom: 6px;
    right: 10px;
    left: calc(6px + var(--mc-art-width, 0px) + 10px);
    overflow: hidden;
  }
  .row.deck .heading {
    margin-top: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    letter-spacing: 0.6px;
    line-height: 1.05;
    text-transform: uppercase;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    color: inherit;
  }
  .row.deck.alert .heading {
    color: var(--mc-text-red);
  }
  .row.deck .meta {
    margin-top: 3px;
    font-size: var(--mc-small-11);
    font-weight: 600;
    line-height: 1.25;
    color: inherit;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .row.deck .text.has-foot .meta {
    -webkit-line-clamp: 1;
  }
  /* A short row (a phone's list) has no room for a two line title above the meta and the footer line. */
  @container (max-height: 78px) {
    .row.deck .text.has-foot .heading {
      -webkit-line-clamp: 1;
    }
  }
  .row.deck.selected .meta {
    opacity: 0.75;
  }
  .row.deck .foot {
    font-size: var(--mc-small-10);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    overflow: hidden;
    text-overflow: ellipsis;
    color: inherit;
  }
  .row.deck .badge.corner {
    position: absolute;
    right: 14px;
    bottom: 10px;
    padding: 2px 4px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    outline: none;
  }
`;
// ../ui/src/components/mc-media-row/McMediaRow.ts
/**
* # Media row
* A framed row led by a picture (an `mc-picture-tile`, or a letter on ink while it has none), in two looks:
*
* - **pack** (default): a portrait picture at the left, then a title, a meta line, a summary (two lines at most), and
*   along the foot a small note and a state badge at the right. A pack tile in the Mod Store. The row takes the press
*   (a tap) where its owner wires one.
* - **deck**: a deck with its hero. The picture carries aspect `stamps` along its foot, then a two line display title, a
*   meta line, a record `badge` in the corner and a `foot` line; an optional `group` label sits above the card. A
*   `selected` row inverts to ink; an `alert` row gets a heavier red outline and a red title; a `dim` row that is shown
*   but not open fades. Decorative: the screen puts a tap area over it (press, hold, hover and focus belong to it).
*
* It is not `mc-list-row` (a round badge, a title and one detail line, no picture). Everything it says is passed in,
* already translated. `mc-image-load` and `mc-image-error` from the picture bubble up.
*
* @element mc-media-row
* @attr heading - The title.
* @attr meta - The line under it.
* @attr summary - Up to two lines (pack look).
* @attr foot - A note at the foot, left.
* @attr badge - The state badge words (a mark and a word, never colour alone).
* @attr solid - The pack badge is the call to action (a red fill) rather than an outline.
* @attr src - The picture URL; empty for none.
* @attr letter - What the picture box says in big faint type while it has no picture (the pack initial).
* @attr focus-x - Where the subject sits across the picture, 0 to 1 (`fit="cover"`).
* @attr focus-y - Where the subject sits down the picture, 0 to 1 (`fit="cover"`).
* @attr focus-centered - The crop is centered on the focal point (a hero focus.json) instead of a share of the overflow.
* @attr fit - contain (default in the pack look) | cover (the deck look always crops).
* @attr look - pack (default) | deck.
* @attr art-width - The picture width in px (the pack look is 5:7 when 0).
* @prop stamps - Stamps along the foot of the picture (`McMediaRowStamp`, deck look).
* @attr card-id - The card the picture stands for: a mouse over the picture opens the card popover, a hold inspects.
* @prop cardFace - Which face of that card, when not the default.
* @attr group - A label above the card (deck look).
* @attr group-height - The height the group label takes from the top (16).
* @attr selected - The chosen row (deck look).
* @attr alert - A problem row (deck look).
* @attr dim - A faded row (deck look).
*/
var McMediaRow = class extends i$3 {
	static styles = [ThemeStyles, McMediaRowStyles];
	static properties = {
		heading: { type: String },
		meta: { type: String },
		summary: { type: String },
		foot: { type: String },
		badge: { type: String },
		solid: { type: Boolean },
		src: { type: String },
		letter: { type: String },
		retry: { type: String },
		focusX: {
			type: Number,
			attribute: "focus-x"
		},
		focusY: {
			type: Number,
			attribute: "focus-y"
		},
		focusCentered: {
			type: Boolean,
			attribute: "focus-centered"
		},
		fit: { type: String },
		look: {
			type: String,
			reflect: true
		},
		artWidth: {
			type: Number,
			attribute: "art-width"
		},
		stamps: { attribute: false },
		cardId: {
			type: String,
			attribute: "card-id"
		},
		cardFace: { attribute: false },
		group: { type: String },
		groupHeight: {
			type: Number,
			attribute: "group-height"
		},
		selected: { type: Boolean },
		alert: { type: Boolean },
		dim: { type: Boolean }
	};
	constructor() {
		super();
		this.heading = "";
		this.meta = "";
		this.summary = "";
		this.foot = "";
		this.badge = "";
		this.solid = false;
		this.src = "";
		this.letter = "";
		this.retry = "";
		this.focusX = .5;
		this.focusY = .3;
		this.focusCentered = false;
		this.fit = "contain";
		this.look = "pack";
		this.artWidth = 0;
		this.stamps = [];
		this.cardId = "";
		this.cardFace = void 0;
		this.group = "";
		this.groupHeight = 16;
		this.selected = false;
		this.alert = false;
		this.dim = false;
	}
	/** The picture element: where a card hover popover is wanted. */
	get artElement() {
		return this.renderRoot.querySelector("mc-picture-tile");
	}
	#art() {
		const deck = this.look === "deck";
		return b`<div class="art" style=${o(this.artWidth > 0 ? { width: `${this.artWidth}px` } : {})}>
      <mc-picture-tile
        .src=${this.src}
        .picture=${this.retry ? {
			src: this.src || null,
			retry: this.retry,
			cover: {
				x: this.focusX,
				y: this.focusY,
				centered: this.focusCentered
			}
		} : null}
        .missing=${this.letter}
        .letter=${true}
        .fit=${deck ? "cover" : this.fit}
        .subject=${{
			x: this.focusX,
			y: this.focusY,
			centered: this.focusCentered
		}}
        .cardId=${this.cardId}
        .cardFace=${this.cardFace}
        .frame=${0}
        .ground=${deck ? "parchment" : "spent"}
      ></mc-picture-tile>
      ${this.stamps.length > 0 ? b`<mc-aspect-stamps look="foot" .stamps=${this.stamps}></mc-aspect-stamps>` : A}
    </div>`;
	}
	render() {
		const deck = this.look === "deck";
		const classes = [
			"row",
			this.look,
			this.selected ? "selected" : "",
			this.alert ? "alert" : "",
			this.dim && !this.selected ? "dim" : ""
		];
		const top = deck ? this.group ? this.groupHeight : 2 : 0;
		return b`${deck && this.group ? b`<div class="group">${this.group}</div>` : A}
      <div
        class=${classes.filter(Boolean).join(" ")}
        style=${o(deck ? {
			top: `${top}px`,
			"--mc-art-width": `${this.artWidth}px`
		} : {})}
      >
        ${this.#art()}
        <div class=${deck && this.foot ? "text has-foot" : "text"}>
          <div class="heading">${this.heading}</div>
          <div class="meta">${this.meta}</div>
          ${this.summary ? b`<div class="summary">${this.summary}</div>` : A}
          <div class="footline">
            <span class="foot">${this.foot}</span>
            ${this.badge && !deck ? b`<span class="badge ${this.solid ? "solid" : ""}">${this.badge}</span>` : A}
          </div>
        </div>
        ${this.badge && deck ? b`<span class="badge corner">${this.badge}</span>` : A}
      </div>`;
	}
};
// ../ui/src/components/mc-media-row/mc-media-row.ts
if (!customElements.get("mc-media-row")) customElements.define("mc-media-row", McMediaRow);
// ../ui/src/components/mc-deck-row/mc-deck-row.styles.ts
var McDeckRowStyles = i$6`
  :host {
    display: block;
    min-width: 0;
  }
  .listing {
    position: relative;
    height: var(--mc-deck-row-height, 84px);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .listing mc-media-row {
    position: absolute;
    inset: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 98px;
    padding: 10px;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .row[data-open] {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .row[data-heavy] {
    border-width: 5px;
    padding: 7px;
  }
  .thumb {
    flex: none;
    align-self: stretch;
    width: 56px;
    min-height: 56px;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 15px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .source,
  .verdict {
    font-weight: 700;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .source {
    opacity: 0.75;
  }
  .verdict[data-status="ok"] {
    color: var(--mc-text-heal);
  }
  .verdict[data-status="blocked"] {
    color: var(--mc-text-red);
  }
  .act {
    flex: none;
    width: 96px;
    height: 44px;
  }
  .eyebrow {
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
  .name[data-dim] {
    opacity: 0.7;
  }

  /* The seat look: the deck part of a room's seat row, which has its own frame, so none here. */
  :host([look="seat"]) .row {
    align-items: flex-start;
    min-height: 0;
    padding: 0;
    background: none;
    border: 0;
    color: inherit;
  }
  :host([look="seat"]) .thumb {
    align-self: auto;
    display: block;
    width: 56px;
    height: 56px;
    min-height: 0;
  }
  .blank {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 45%, transparent);
    font-family: var(--mc-font-display);
    font-size: 30px;
    opacity: 0.6;
  }
  :host([look="seat"]) .words {
    gap: 2px;
  }
  :host([look="seat"]) .name {
    line-height: normal;
    white-space: normal;
    overflow: visible;
    overflow-wrap: anywhere;
  }
  :host([look="seat"]) .source {
    font-weight: 400;
    font-size: 12px;
    letter-spacing: 0;
    text-transform: none;
    white-space: normal;
    overflow: visible;
    opacity: 0.85;
    overflow-wrap: anywhere;
  }
  @media (max-width: 600px) {
    .act {
      width: 76px;
    }
  }
`;
// ../ui/src/components/mc-deck-row/McDeckRow.ts
var MARKS = {
	ok: "✓",
	warning: "!",
	blocked: "✕",
	locked: ""
};
var HAS_MARK = /^\s*[✓!✕]/u;
/** A deck's picture is its hero (not the alter-ego side), for the card popover. */
var HERO_FACE = { kind: "hero" };
/** The verdict as shown: with its mark in front, so a state is never only a colour. */
function verdictOf(model) {
	const status = model.status ?? (model.legal ? "ok" : "blocked");
	const mark = model.mark ?? MARKS[status];
	return {
		status,
		text: model.verdict === "" || HAS_MARK.test(model.verdict) || mark === "" ? model.verdict : `${mark} ${model.verdict}`
	};
}
/**
* # Deck row
* One deck on a list: its hero picture (a mouse over it opens the card popover, a hold inspects), its name, aspect stamps,
* where it came from, whether it is legal in words, and the action button. A disabled deck keeps its button, dimmed, with
* the reason as its tooltip; pressing it does nothing. The button is the row's one focus stop, `deck:<deck id>`.
*
* With `model.listing` it is a list entry instead (an `mc-media-row` deck look under one press target, the stop
* `deck:<deck id>`): a tap anywhere on it raises `mc-deck-pick`, a hold or Inspect `mc-deck-inspect`, and the picture still
* opens the card popover.
*
* With `look="seat"` it is the deck part of a seat of a room: frameless, a 56px picture (a "?" frame when `blank`), an `eyebrow`
* over the hero's name, the detail and `lines` under it, and the owner's own content in two slots, `words` (after the lines:
* who holds it, a note) and `actions` (its buttons, at the right, in place of the action button). No verdict, no stamps.
*
* @element mc-deck-row
* @attr look - row (default) | seat.
* @prop model - The deck (`McDeckRowModel`).
* @slot words - After the words (seat look).
* @slot actions - At the right, in place of the action button (seat look).
* @fires mc-deck-pick - `{ deckId }` (`DeckPickDetail`): the action button was pressed on an enabled row, or a listed row tapped.
* @fires mc-deck-inspect - `{ deckId }` (`DeckInspectDetail`): a listed row held, or Inspect on its stop.
* @fires mc-deck-open - `{ deckId }` (`DeckOpenDetail`): a row with `openStop` tapped anywhere but its button.
*/
var McDeckRow = class extends i$3 {
	static styles = [ThemeStyles, McDeckRowStyles];
	static properties = {
		model: { attribute: false },
		look: {
			type: String,
			reflect: true
		}
	};
	#unpress = null;
	#pressed = null;
	constructor() {
		super();
		this.model = null;
		this.look = "row";
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#unpress?.();
		this.#unpress = null;
		this.#pressed = null;
	}
	/** The route's Inspect on a listed row's stop. */
	inspect() {
		this.#say("mc-deck-inspect");
	}
	#say(name, extra = {}) {
		const deckId = this.model?.deckId;
		if (deckId === void 0) return;
		this.dispatchEvent(new CustomEvent(name, {
			detail: {
				deckId,
				...extra
			},
			bubbles: true,
			composed: true
		}));
	}
	/** A listed row's press target, bound once per element (`render` keeps it while the row is listed). */
	#bindListing() {
		const target = this.renderRoot.querySelector(".listing, .row[data-open]");
		if (target === this.#pressed) return;
		this.#unpress?.();
		this.#unpress = null;
		this.#pressed = target;
		if (!target) return;
		const opens = target.classList.contains("row");
		const stopTap = onTap(target, (event) => {
			if (opens && event.composedPath().some((node) => node instanceof Element && node.classList.contains("act"))) return;
			this.#say(opens ? "mc-deck-open" : "mc-deck-pick");
		});
		const stopHold = opens ? () => void 0 : onHold(target, () => this.#say("mc-deck-inspect"));
		const click = (event) => {
			if (event.detail === 0 && event.target === target) this.#say(opens ? "mc-deck-open" : "mc-deck-pick");
		};
		target.addEventListener("click", click);
		this.#unpress = () => {
			stopTap();
			stopHold();
			target.removeEventListener("click", click);
		};
	}
	updated() {
		this.#bindListing();
	}
	#press = (event) => {
		event.stopPropagation();
		const row = this.model;
		if (!row) return;
		if (row.disabled !== null) {
			if (row.pickWhenDisabled) this.#say("mc-deck-pick", { disabled: true });
			return;
		}
		this.#say("mc-deck-pick");
	};
	#listing(row) {
		const media = row.listing;
		return b`<div class="listing" role="button" tabindex="-1" data-stop=${`deck:${row.deckId}`}>
      <mc-media-row
        look="deck"
        .heading=${media.heading}
        .meta=${media.meta ?? ""}
        .foot=${media.foot ?? ""}
        .badge=${media.badge ?? ""}
        .src=${media.src ?? ""}
        .retry=${media.retry ?? ""}
        .focusX=${media.focusX ?? .5}
        .focusY=${media.focusY ?? .3}
        .focusCentered=${media.focusCentered ?? false}
        .artWidth=${media.artWidth ?? 0}
        .stamps=${media.stamps ?? []}
        .cardId=${row.cardId ?? ""}
        .cardFace=${HERO_FACE}
        .group=${media.group ?? ""}
        .groupHeight=${media.groupHeight ?? 16}
        .selected=${media.selected ?? false}
        .alert=${media.alert ?? false}
        .dim=${media.dim ?? false}
      ></mc-media-row>
    </div>`;
	}
	render() {
		const row = this.model;
		if (!row) return A;
		if (row.listing) return this.#listing(row);
		const verdict = verdictOf(row);
		const open = row.openStop !== void 0;
		const seat = this.look === "seat";
		return b`<div
      class="row"
      ?data-open=${open}
      ?data-heavy=${row.heavy === true}
      data-stop=${row.openStop ?? A}
      role=${open ? "button" : A}
      tabindex=${open ? "-1" : A}
    >
      ${row.blank ? b`<div class="thumb blank" aria-hidden="true">${row.blank}</div>` : b`<mc-picture-tile
              class="thumb"
              .picture=${row.picture}
              .ground=${seat ? "spent" : "parchment"}
              .cardId=${row.cardId ?? ""}
              .cardFace=${seat ? void 0 : HERO_FACE}
            ></mc-picture-tile>`}
      <div class="words">
        ${row.eyebrow ? b`<span class="eyebrow">${row.eyebrow}</span>` : A}
        <span class="name" ?data-dim=${row.dim === true}>${row.name}</span>
        ${row.stamps.length > 0 ? b`<mc-aspect-stamps .stamps=${row.stamps}></mc-aspect-stamps>` : A}
        ${row.source ? b`<span class="source">${row.source}</span>` : A}
        ${(row.lines ?? []).map((line) => b`<span class="source">${line}</span>`)}
        ${verdict.text === "" ? A : b`<span class="verdict" data-status=${verdict.status}>${verdict.text}</span>`}
        <slot name="words"></slot>
      </div>
      ${seat ? b`<slot name="actions"></slot>` : b`<mc-button
              class="act"
              kind=${row.disabled === null ? "primary" : "secondary"}
              label=${row.seatLabel}
              ?disabled=${row.disabled !== null}
              ?pressable=${row.disabled !== null && row.pickWhenDisabled === true}
              reason=${row.disabled ?? ""}
              data-stop=${row.pickStop ?? `deck:${row.deckId}`}
              @mc-press=${this.#press}
            ></mc-button>`}
    </div>`;
	}
};
// ../ui/src/components/mc-deck-row/mc-deck-row.ts
if (!customElements.get("mc-deck-row")) customElements.define("mc-deck-row", McDeckRow);
// ../ui/src/components/mc-empty-state/mc-empty-state.styles.ts
var McEmptyStateStyles = i$6`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  :host([align="center"]) {
    text-align: center;
  }
  :host([dim]) .message {
    opacity: 0.5;
  }
  .message {
    font-size: var(--mc-empty-size, 14px);
    line-height: 1.45;
    opacity: 0.75;
  }
  .detail {
    margin-top: 6px;
    font-size: var(--mc-small-10, 10px);
    line-height: 1.45;
    opacity: 0.6;
  }
`;
// ../ui/src/components/mc-empty-state/McEmptyState.ts
/**
* # Empty state
* What a list says when it has nothing to show: still reading, nothing yet, nothing matches. A message in the body role
* at 75% ink and an optional smaller second line, so a screen never leaves an unexplained blank.
*
* @element mc-empty-state
* @attr message - The sentence, already translated.
* @attr detail - An optional smaller line under it.
* @attr size - The message's font size in px (14).
* @attr align - start (default) | center.
* @attr dim - Fainter, for "loading" rather than "none".
*/
var McEmptyState = class extends i$3 {
	static styles = [ThemeStyles, McEmptyStateStyles];
	static properties = {
		message: { type: String },
		detail: { type: String },
		size: { type: Number },
		align: {
			type: String,
			reflect: true
		},
		dim: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.message = "";
		this.detail = "";
		this.size = 14;
		this.align = "start";
		this.dim = false;
	}
	willUpdate(changed) {
		if (changed.has("size")) this.style.setProperty("--mc-empty-size", `${this.size}px`);
	}
	render() {
		return b`<div class="message" role="status">${this.message}</div>
      ${this.detail ? b`<div class="detail">${this.detail}</div>` : A}`;
	}
};
// ../ui/src/components/mc-empty-state/mc-empty-state.ts
if (!customElements.get("mc-empty-state")) customElements.define("mc-empty-state", McEmptyState);
// ../ui/src/components/mc-first-player-token/mc-first-player-token.styles.ts
var McFirstPlayerTokenStyles = i$6`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    /* The seat under it is the control: the token takes no press. */
    pointer-events: none;
  }
  .token,
  .shadow {
    position: absolute;
    will-change: transform, opacity;
  }
  .token {
    inset: 0;
    display: grid;
    place-items: center;
  }
  .token img {
    width: 100%;
    height: 100%;
    display: block;
    user-select: none;
  }
  /* The ellipse on the table under the token: 80% of its width and 28% of its height, resting a third of its size lower. */
  .shadow {
    left: 10%;
    top: 72%;
    width: 80%;
    height: 28%;
    border-radius: 50%;
    background: var(--mc-token-shadow, rgb(0 0 0 / 35%));
  }
  .disc {
    width: calc(100% - 4px);
    height: calc(100% - 4px);
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--mc-fill-red);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-paper);
    font-weight: 700;
    font-size: 34cqw;
  }
  :host {
    container-type: size;
  }
`;
// ../ui/src/components/mc-first-player-token/token-motion.ts
/** The token's centre. */
var centreOf = (rect) => ({
	x: rect.x + rect.width / 2,
	y: rect.y + rect.height / 2
});
/**
* FLIP's "invert": where the token was, as an offset from where it rests now (the new place is placed first, then the
* token is moved back over this offset and eased to zero). Null when it did not move, or had no earlier place.
*/
function flipOffset(before, after) {
	if (!before) return null;
	const a = centreOf(before);
	const b = centreOf(after);
	const x = a.x - b.x;
	const y = a.y - b.y;
	return Math.abs(x) < .5 && Math.abs(y) < .5 ? null : {
		x,
		y
	};
}
/** The shadow shrinks and fades as the token rises. */
var shadowFade = (lift) => Math.max(.12, 1 - lift / 160);
/** The token's and its shadow's keyframes for a flight: transform and opacity only, so it never lays out. */
function flightKeyframes(flight) {
	const last = Math.max(1, flight.frames.length - 1);
	const token = [];
	const shadow = [];
	flight.frames.forEach((f, i) => {
		const offset = i / last;
		token.push({
			offset,
			transform: `translate(${f.x}px, ${f.y}px) rotate(${f.angle}deg) scale(${f.scaleX}, ${f.scaleY})`
		});
		const fade = shadowFade(f.lift);
		shadow.push({
			offset,
			transform: `translate(${f.x}px, ${f.y + f.lift}px) scale(${fade})`,
			opacity: fade
		});
	});
	return {
		token,
		shadow
	};
}
// ../ui/src/components/mc-first-player-token/McFirstPlayerToken.ts
/** A fade to the new place for the player who asks for less motion: short, and nothing else moves. */
var REDUCED_FADE_MS = 160;
/**
* # First player token
* The physical game's token, resting on whoever is first player, with a soft shadow on the table under it. It fills the box
* its owner places it in (the host's width and height are its size) and never takes a press: the seat under it is the control.
*
* When the owner moves the box to another seat it calls `fly(from, flight)` with where the token was (an offset from its new
* rest) and the sampled flight: the token is already at its new place and the animation (Web Animations, transform and
* opacity only) carries it from the old one, the way FLIP does. With reduced motion it fades in at the new place instead.
*
* @element mc-first-player-token
* @attr src - The token art's URL; with none, or one that fails, a red disc says "1st".
* @attr label - The disc's words ("1st"), already translated.
*/
var McFirstPlayerToken = class extends i$3 {
	static styles = [ThemeStyles, McFirstPlayerTokenStyles];
	static properties = {
		src: { type: String },
		label: { type: String },
		failed: { state: true }
	};
	#running = [];
	constructor() {
		super();
		this.src = "";
		this.label = "1st";
		this.failed = false;
	}
	/** Whether a flight is playing now. */
	get flying() {
		return this.#running.some((a) => a.playState === "running");
	}
	/** Stops any flight in progress; the token rests where it is placed. */
	rest() {
		for (const a of this.#running) a.cancel();
		this.#running = [];
	}
	/** Plays `flight` (null: place without a flight); `reduced` fades in at the new place instead of moving. */
	fly(flight, reduced) {
		this.rest();
		const token = this.renderRoot.querySelector(".token");
		const shadow = this.renderRoot.querySelector(".shadow");
		if (!token || !shadow || typeof token.animate !== "function") return;
		if (reduced) {
			for (const el of [token, shadow]) this.#running.push(el.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: REDUCED_FADE_MS,
				easing: "ease-out"
			}));
			return;
		}
		if (!flight || flight.frames.length < 2 || flight.durationMs <= 0) return;
		const keys = flightKeyframes(flight);
		const options = {
			duration: flight.durationMs,
			easing: "linear"
		};
		this.#running.push(token.animate(keys.token, options), shadow.animate(keys.shadow, options));
	}
	disconnectedCallback() {
		this.rest();
		super.disconnectedCallback();
	}
	render() {
		return b`<div class="shadow" aria-hidden="true"></div>
      <div class="token" role="img" aria-label=${this.label}>
        ${this.src && !this.failed ? b`<img src=${this.src} alt="" draggable="false" @error=${() => this.failed = true} />` : b`<span class="disc">${this.label}</span>`}
      </div>`;
	}
};
// ../ui/src/components/mc-first-player-token/mc-first-player-token.ts
if (!customElements.get("mc-first-player-token")) customElements.define("mc-first-player-token", McFirstPlayerToken);
// ../ui/src/components/mc-search-field/mc-search-field.styles.ts
/**
* A boxed field in the secondary skin (paper fill, 2.5px ink outline), the typed word in the body role. The size is 16px
* on a phone so a mobile browser never zooms the page on focus. A focused field shows the heavier ring (Hero Red) and
* never relies on color alone: its outline thickens.
*/
var McSearchFieldStyles = i$6`
  :host {
    display: flex;
    align-items: center;
    background: var(--mc-fill-paper);
    outline: 2.5px solid var(--mc-line-ink);
    outline-offset: -1.25px;
  }
  :host(:focus-within) {
    outline: 4px solid var(--mc-line-red);
    outline-offset: -2px;
  }
  input {
    all: unset;
    box-sizing: border-box;
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    padding: 0 10px;
    font-family: var(--mc-font-body);
    font-size: var(--mc-search-size, 16px);
    color: var(--mc-text-ink);
    -webkit-appearance: none;
  }
  input::placeholder {
    color: var(--mc-text-ink);
    opacity: 0.55;
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
  .clear {
    all: unset;
    box-sizing: border-box;
    flex: none;
    width: 36px;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-weight: 800;
    font-size: 16px;
    color: var(--mc-text-ink);
    -webkit-tap-highlight-color: transparent;
  }
`;
// ../ui/src/components/mc-search-field/McSearchField.ts
/**
* # Search field
* A real `<input>` in the panel for a screen search (a rulebook, a deck list, the deck builder): a placeholder, a clear
* button, and one debounced `mc-search` event with the text. The matching stays in the client (accent-free, fuzzy:
* `view/deck-search.ts`); this only says what was typed.
*
* - **Typing** raises `mc-search` after `debounce` ms of quiet. Nothing fires mid-IME-composition; the composed text
*   fires when the composition ends.
* - **Enter** raises `mc-search` at once and leaves the field (the mobile keyboard closes). **Escape** leaves the field,
*   keeps the text, and stops there, so the same key does not also back out of the screen; with `escape-clears` a
*   filled field is emptied first (at once, caret kept) and only an empty one is left. The clear button
*   (a tap, never a swipe lift) empties it, raises `mc-search` at once and keeps the caret.
* - **Focus** is the screen route own: a pad or keyboard stop calls `focusInput()` (A / Enter on the stop; on touch the
*   caret in the field opens the on-screen keyboard) and `blurInput()` (B takes the caret out). `mc-search-focus` says
*   when the caret moves so the route can stand aside while someone types.
* - **Controlled by the client without fighting the typist:** the `value` property is adopted only when it differs from
*   what the field already holds, so a redraw with the stale query never resets text or the caret.
*
* @element mc-search-field
* @attr value - The text.
* @attr placeholder - What it says while empty, already translated.
* @attr focus-placeholder - What it says while empty and focused (a Steam pad: "Steam + X opens the keyboard"); optional.
* @attr clear-label - The clear button accessible name, already translated.
* @attr clear-stop - The clear button focus stop key (`data-stop`); none when empty.
* @attr debounce - The typing pause in ms (200).
* @attr max-length - The longest text in characters (0: no limit).
* @attr clearable - Shows the clear button while there is text (on by default).
* @attr keep-focus - Enter does not take the caret out (a field that submits, like an import link).
* @attr escape-clears - Escape empties a filled field (firing `mc-search` at once) before it leaves an empty one.
* @attr size - The typed text px size (16: a phone browser zooms in on anything smaller).
* @fires mc-search - `McSearchDetail`.
* @fires mc-submit - `McSubmitDetail`: Enter (after the `mc-search` it raises at once).
* @fires mc-search-focus - `McSearchFocusDetail`.
*/
var McSearchField = class extends i$3 {
	static styles = [ThemeStyles, McSearchFieldStyles];
	static properties = {
		value: { type: String },
		placeholder: { type: String },
		focusPlaceholder: {
			type: String,
			attribute: "focus-placeholder"
		},
		clearLabel: {
			type: String,
			attribute: "clear-label"
		},
		clearStop: {
			type: String,
			attribute: "clear-stop"
		},
		debounce: { type: Number },
		size: { type: Number },
		escapeClears: {
			type: Boolean,
			attribute: "escape-clears"
		},
		maxLength: {
			type: Number,
			attribute: "max-length"
		},
		clearable: { type: Boolean },
		keepFocus: {
			type: Boolean,
			attribute: "keep-focus"
		},
		focused: { state: true }
	};
	/** What the field holds now (the typist own, ahead of the `value` property). */
	#text = "";
	#timer;
	/** A debounced `mc-search` is waiting. */
	#pending = false;
	/** The text the last `mc-search` carried, so the same text is not raised twice (an IME's compositionend and input). */
	#emitted = "";
	#composing = false;
	constructor() {
		super();
		this.value = "";
		this.placeholder = "";
		this.focusPlaceholder = "";
		this.clearLabel = "";
		this.clearStop = "";
		this.debounce = 200;
		this.size = 16;
		this.escapeClears = false;
		this.maxLength = 0;
		this.clearable = true;
		this.keepFocus = false;
		this.focused = false;
	}
	/** True while the caret is in the field. */
	get isFocused() {
		return this.focused;
	}
	/** What the field holds now: the typist own text, ahead of the `value` property a redraw may hand in stale. */
	get text() {
		return this.#text;
	}
	/**
	* Puts the field back to `text` and forgets what was typed since: a pending `mc-search` is dropped and `text` counts
	* as already told to the screen. For a host that refused an edit (a modal covered the screen), so the field never
	* shows text the screen did not take.
	*/
	restoreValue(text) {
		clearTimeout(this.#timer);
		this.#pending = false;
		this.#composing = false;
		this.#text = text;
		this.#emitted = text;
		const input = this.#input();
		if (input && input.value !== text) input.value = text;
		this.requestUpdate();
	}
	/** Same as `focusInput()`, so a screen that calls `element.focus()` lands in the field. */
	focus(options) {
		this.#input()?.focus(options);
	}
	/** Puts the caret in the field (a pad or keyboard user pressed A / Enter on its stop). */
	focusInput() {
		this.#input()?.focus();
	}
	/** Takes the caret out of the field. */
	blurInput() {
		this.#input()?.blur();
	}
	/** The caret leaves (a focus route pad helper takes this name). */
	blur() {
		this.blurInput();
	}
	#input() {
		return this.renderRoot.querySelector("input");
	}
	willUpdate(changed) {
		if (changed.has("value") && this.value !== this.#text) {
			this.#text = this.value;
			this.#emitted = this.value;
			clearTimeout(this.#timer);
			this.#pending = false;
		}
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		clearTimeout(this.#timer);
	}
	#emit(immediate) {
		clearTimeout(this.#timer);
		this.#pending = false;
		if (!immediate && this.#text === this.#emitted) return;
		this.#emitted = this.#text;
		const detail = {
			value: this.#text,
			immediate
		};
		this.dispatchEvent(new CustomEvent("mc-search", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#onInput = (event) => {
		this.#text = event.target.value;
		this.requestUpdate();
		if (this.#composing) return;
		clearTimeout(this.#timer);
		if (this.debounce <= 0) this.#emit(false);
		else {
			this.#pending = true;
			this.#timer = setTimeout(() => this.#emit(false), this.debounce);
		}
	};
	#onKey = (event) => {
		if (event.isComposing) return;
		if (event.key !== "Enter" && event.key !== "Escape") return;
		event.stopPropagation();
		if (event.key === "Escape" && this.escapeClears && this.#text !== "") {
			this.#clear();
			return;
		}
		if (event.key === "Enter") {
			this.#emit(true);
			const detail = { value: this.#text };
			this.dispatchEvent(new CustomEvent("mc-submit", {
				detail,
				bubbles: true,
				composed: true
			}));
			if (this.keepFocus) return;
		}
		this.blurInput();
	};
	#setFocus(focused) {
		if (this.focused === focused) return;
		this.focused = focused;
		const detail = { focused };
		this.dispatchEvent(new CustomEvent("mc-search-focus", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#clear = () => {
		this.#text = "";
		this.requestUpdate();
		this.#emit(true);
		this.focusInput();
	};
	updated() {
		this.style.setProperty("--mc-search-size", `${this.size}px`);
	}
	render() {
		const hint = this.focused && this.#text === "" && this.focusPlaceholder ? this.focusPlaceholder : this.placeholder;
		return b`
      <input
        type="text"
        inputmode="search"
        enterkeyhint=${this.keepFocus ? "go" : "search"}
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        aria-label=${this.placeholder}
        maxlength=${this.maxLength > 0 ? this.maxLength : A}
        placeholder=${hint}
        .value=${this.#text}
        @input=${this.#onInput}
        @keydown=${this.#onKey}
        @compositionstart=${() => {
			this.#composing = true;
		}}
        @compositionend=${(event) => {
			this.#composing = false;
			this.#text = event.target.value;
			this.#emit(false);
		}}
        @focus=${() => this.#setFocus(true)}
        @blur=${() => {
			if (this.#pending) this.#emit(false);
			this.#setFocus(false);
		}}
      />
      ${this.#text === "" || !this.clearable ? A : b`<button
              type="button"
              class="clear"
              tabindex="-1"
              aria-label=${this.clearLabel}
              data-stop=${this.clearStop || A}
              ${tapped(this.#clear)}
              @click=${(event) => {
			if (event.detail === 0) this.#clear();
		}}
            >
              ✕
            </button>`}
    `;
	}
};
// ../ui/src/components/mc-search-field/mc-search-field.ts
if (!customElements.get("mc-search-field")) customElements.define("mc-search-field", McSearchField);
// ../ui/src/components/mc-fact/mc-fact.styles.ts
var McFactStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .label {
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .text {
    font-size: 14px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  :host([size="compact"]) .label {
    font-size: var(--mc-small-9);
    opacity: 0.6;
  }
  :host([size="compact"]) .text {
    font-size: var(--mc-small-11);
    line-height: 1.45;
  }
`;
// ../ui/src/components/mc-fact/McFact.ts
/**
* # Fact
* A small tracked caption over its words, taking the colour of the panel it sits on: the hero detail's "OBLIGATION" over
* the obligation card name (regular), or the scenario panel's "ENCOUNTER SETS" over their names (`size="compact"`). Both
* arrive translated; the words wrap.
*
* @element mc-fact
* @attr label - The caption.
* @attr text - The words under it.
* @attr size - regular (default) | compact: a smaller caption and words, for a dense side panel.
*/
var McFact = class extends i$3 {
	static styles = [BaseStyles, McFactStyles];
	static properties = {
		label: { type: String },
		text: { type: String },
		size: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.text = "";
		this.size = "regular";
	}
	render() {
		return b`<span class="label">${this.label}</span><span class="text">${this.text}</span>`;
	}
};
// ../ui/src/components/mc-fact/mc-fact.ts
if (!customElements.get("mc-fact")) customElements.define("mc-fact", McFact);
// ../ui/src/components/mc-button-row/mc-button-row.styles.ts
/** Equal columns, one per child; `stacked` puts them in one column instead. */
var McButtonRowStyles = i$6`
  :host {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: var(--button-row-gap, 8px);
    min-width: 0;
    height: var(--button-row-height, auto);
  }
  :host([stacked]) {
    grid-auto-flow: row;
    grid-auto-columns: auto;
  }
  ::slotted(*) {
    min-width: 0;
  }
`;
// ../ui/src/components/mc-button-row/McButtonRow.ts
/**
* # Button row
* Buttons across one row in equal widths (a plus and a minus, a pair of choices, a confirm prompt Yes and No), or, with
* `stacked`, one under another. It is only the layout: the children keep their own presses and stops, and the row
* raises nothing.
*
* @element mc-button-row
* @attr stacked - One column instead of one row.
* @slot - The buttons.
* @cssprop --button-row-gap - The space between buttons (8px).
* @cssprop --button-row-height - The row height; unset, each button is as tall as it is.
*/
var McButtonRow = class extends i$3 {
	static styles = [BaseStyles, McButtonRowStyles];
	static properties = { stacked: {
		type: Boolean,
		reflect: true
	} };
	constructor() {
		super();
		this.stacked = false;
	}
	render() {
		return b`<slot></slot>`;
	}
};
// ../ui/src/components/mc-button-row/mc-button-row.ts
if (!customElements.get("mc-button-row")) customElements.define("mc-button-row", McButtonRow);
// ../ui/src/components/mc-search-bar/mc-search-bar.styles.ts
/** The row: start controls, the field (taking what is left), end controls; whatever sits under it goes in `below`. */
var McSearchBarStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--search-bar-below-gap, 6px);
    min-width: 0;
  }
  .bar {
    display: flex;
    align-items: var(--search-bar-align, stretch);
    gap: var(--search-bar-gap, 6px);
    min-width: 0;
  }
  :host([wrap]) .bar {
    flex-wrap: wrap;
  }
  .search {
    flex: 1 1 var(--search-bar-field-basis, 0%);
    min-width: 0;
    height: var(--search-bar-height, 44px);
  }
`;
// ../ui/src/components/mc-search-bar/McSearchBar.ts
/**
* # Search bar
* The row above a list: a search field with controls before and after it, and room under it for what narrows the list
* (filter chips, a second row). It is the one bar of the room deck picker (the Grid / List toggle, then a second bar for
* the import link), the Decks list (the Filters button) and Take your seats (the magnifier toggle, the Filters button,
* the Random / art buttons). The controls are the screen own: slot them, and they keep their own events and stops. The
* field raises `mc-search`, `mc-submit` and `mc-search-focus` itself (composed), and shows the text the screen has
* taken, never a live draft.
*
* @element mc-search-bar
* @attr value - The text the screen has taken.
* @attr placeholder - What the field says while empty, already translated.
* @attr focus-placeholder - What it says while empty and focused (a Steam pad); optional.
* @attr clear-label - The clear button accessible name, already translated.
* @attr max-length - The longest text in characters (80).
* @attr debounce - The typing pause in ms (140).
* @attr escape-clears - Escape empties a filled field before it leaves an empty one.
* @attr keep-focus - Enter does not take the caret out (a field that submits).
* @attr search-stop - The field focus stop key (`data-stop`).
* @attr clear-stop - The field's clear button focus stop key (`data-stop`); none while empty.
* @attr wrap - The row wraps.
* @attr hide-search - The field is out of the row; the other controls stay.
* @slot start - Controls before the field (a magnifier toggle, a Filters button).
* @slot - Controls after the field (a Filters button, a view toggle, action buttons).
* @slot below - What sits under the row (filter chips, a second row), `--search-bar-below-gap` apart.
* @cssprop --search-bar-height - The field height (44px).
* @cssprop --search-bar-gap - The space between the row controls (6px); `--search-bar-below-gap` under it (6px).
* @cssprop --search-bar-align - The row cross-axis alignment (stretch).
* @cssprop --search-bar-field-basis - The field flex basis when the row wraps (0%).
* @fires mc-search - `McSearchDetail`, from the field.
* @csspart search - The search field.
* @fires mc-submit - `McSubmitDetail`, from the field.
* @fires mc-search-focus - `McSearchFocusDetail`, from the field.
*/
var McSearchBar = class extends i$3 {
	static styles = [BaseStyles, McSearchBarStyles];
	static properties = {
		value: { type: String },
		placeholder: { type: String },
		focusPlaceholder: {
			type: String,
			attribute: "focus-placeholder"
		},
		clearLabel: {
			type: String,
			attribute: "clear-label"
		},
		maxLength: {
			type: Number,
			attribute: "max-length"
		},
		debounce: { type: Number },
		escapeClears: {
			type: Boolean,
			attribute: "escape-clears"
		},
		keepFocus: {
			type: Boolean,
			attribute: "keep-focus"
		},
		searchStop: {
			type: String,
			attribute: "search-stop"
		},
		clearStop: {
			type: String,
			attribute: "clear-stop"
		},
		wrap: {
			type: Boolean,
			reflect: true
		},
		hideSearch: {
			type: Boolean,
			reflect: true,
			attribute: "hide-search"
		}
	};
	constructor() {
		super();
		this.value = "";
		this.placeholder = "";
		this.focusPlaceholder = "";
		this.clearLabel = "";
		this.maxLength = 80;
		this.debounce = 140;
		this.escapeClears = false;
		this.keepFocus = false;
		this.searchStop = "";
		this.clearStop = "";
		this.wrap = false;
		this.hideSearch = false;
	}
	/** The search field, for the scene caret and text-field escape. */
	get field() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	render() {
		return b`<div class="bar">
        <slot name="start"></slot>
        ${this.hideSearch ? A : b`<mc-search-field
                class="search"
                part="search"
                data-stop=${this.searchStop || A}
                .value=${this.value}
                .placeholder=${this.placeholder}
                .clearLabel=${this.clearLabel}
                .clearStop=${this.clearStop}
                .focusPlaceholder=${this.focusPlaceholder}
                .maxLength=${this.maxLength}
                .debounce=${this.debounce}
                ?escape-clears=${this.escapeClears}
                ?keep-focus=${this.keepFocus}
              ></mc-search-field>`}
        <slot></slot>
      </div>
      <slot name="below"></slot>`;
	}
};
// ../ui/src/components/mc-search-bar/mc-search-bar.ts
if (!customElements.get("mc-search-bar")) customElements.define("mc-search-bar", McSearchBar);
// ../ui/src/components/mc-article/mc-article.styles.ts
/** Flowing reading text: it wraps and grows natively, so the screen never measures it. */
var McArticleStyles = i$6`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  .scroller {
    height: 100%;
    padding: 8px calc(var(--article-pad, 16px) + 8px) 24px var(--article-pad, 16px);
  }
  h2.title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    line-height: 1;
    text-transform: uppercase;
  }
  .rule {
    width: 120px;
    max-width: 100%;
    height: 3px;
    margin: 6px 0 16px;
    background: var(--mc-fill-red);
  }
  .block {
    margin: 0 0 10px;
    font-size: 15px;
    line-height: 1.45;
    opacity: 0.92;
    overflow-wrap: anywhere;
  }
  h3.block {
    margin-top: 16px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    line-height: 1.1;
    opacity: 1;
  }
  .bullet {
    position: relative;
    padding-left: 14px;
    margin-left: calc(var(--depth, 0) * 18px);
  }
  .bullet::before {
    content: "•";
    position: absolute;
    left: 0;
    color: var(--mc-text-red);
  }
  .bullet.deep::before {
    content: "–";
  }
  .quote {
    padding: 8px 12px 8px 16px;
    background: var(--mc-fill-parchment);
    border-left: 4px solid var(--mc-line-red);
    font-style: italic;
    font-size: 14px;
    opacity: 0.85;
    white-space: pre-line;
  }
  .picture {
    text-align: center;
    opacity: 1;
  }
  .picture img {
    max-width: 100%;
    max-height: var(--picture-max, 70vh);
    object-fit: contain;
  }
`;
// ../ui/src/components/mc-article/McArticle.ts
/**
* # Article
* Reading text that scrolls natively: a title with its red rule, then headings, paragraphs, bullets, quotes and page
* pictures that wrap and grow as the browser lays them out (the Phaser reader measured every block by hand). The
* element is the scroller (`scrollTop` and `scrollBy` work on `scroller`), with the lists ink scrollbar.
*
* @element mc-article
* @prop model - The title and blocks (`McArticleModel`).
* @attr picture-max - A page picture max height in px (so a page fits the reading area whole).
* @attr pad - The left and right padding in px (16; 28 on a wide screen).
*/
var McArticle = class extends i$3 {
	static styles = [ThemeStyles, McArticleStyles];
	static properties = {
		model: { attribute: false },
		pictureMax: {
			type: Number,
			attribute: "picture-max"
		},
		pad: { type: Number }
	};
	constructor() {
		super();
		this.model = null;
		this.pictureMax = 480;
		this.pad = 16;
	}
	/** The scrolling element (`scrollTop`, `scrollBy`, `scrollTo`). */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	#block(block) {
		switch (block.kind) {
			case "heading": return b`<h3 class="block">${block.text}</h3>`;
			case "paragraph": return b`<p class="block">${block.text}</p>`;
			case "bullet": return b`<p
          class=${block.depth > 0 ? "block bullet deep" : "block bullet"}
          style=${`--depth:${block.depth}`}
        >
          ${block.text}
        </p>`;
			case "quote": return b`<p class="block quote">${block.text}</p>`;
			case "picture": return block.src ? b`<p class="block picture"><img src=${block.src} alt="" loading="lazy" decoding="async" /></p>` : b`<p class="block">${block.fallback}</p>`;
		}
	}
	render() {
		const model = this.model;
		if (!model) return A;
		this.style.setProperty("--article-pad", `${this.pad}px`);
		this.style.setProperty("--picture-max", `${this.pictureMax}px`);
		return b`<div class="scroller" tabindex="-1">
      <h2 class="title">${model.title}</h2>
      <div class="rule"></div>
      ${model.blocks.map((block) => this.#block(block))}
    </div>`;
	}
};
// ../ui/src/components/mc-article/mc-article.ts
if (!customElements.get("mc-article")) customElements.define("mc-article", McArticle);
// ../ui/src/components/mc-filter-chip/McFilterChip.ts
/**
* # Filter chip
* A toggle chip: a tag (or a creator, or Clear) that narrows a list. Chosen it reads "✓ tag" and unchosen "tag 3" with
* the count of what it would leave, so the state never rests on colour alone. It is an `mc-button` with those words, so
* a press follows the tap rule; chosen is the ink fill, disabled is dashed.
*
* @element mc-filter-chip
* @attr label - The chip name, already translated.
* @attr count - How many items it matches (shown when it is not chosen; none when absent).
* @attr count-always - Show the count on a chosen chip too ("✓ tag 3").
* @attr selected - Chosen.
* @attr disabled - Unavailable; `reason` says why, as a tooltip.
* @attr mark - Puts "✓ " before a chosen chip name (on by default; off for a chip with its own mark, like "by X ✕").
* @attr size - The label size in px (11).
* @prop tint - Rest colors (`fill`, `ink`: CSS colors), an aspect chip in its printed frame color.
* @attr hug - The chip is as wide as its word (a row of chips that wrap), with room each side; the word is never shrunk.
* @attr value - What `mc-activate` reports as `detail.key`.
* @fires mc-activate - A tap on an available chip: `detail.key` is `value`.
*/
var McFilterChip = class extends i$3 {
	static styles = [ThemeStyles];
	static properties = {
		label: { type: String },
		count: { type: Number },
		countAlways: {
			type: Boolean,
			attribute: "count-always"
		},
		selected: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		reason: { type: String },
		mark: { type: Boolean },
		size: { type: Number },
		value: { type: String },
		hug: { type: Boolean },
		tint: { attribute: false }
	};
	constructor() {
		super();
		this.label = "";
		this.count = void 0;
		this.countAlways = false;
		this.selected = false;
		this.disabled = false;
		this.reason = "";
		this.mark = true;
		this.size = 11;
		this.value = "";
		this.hug = false;
		this.tint = void 0;
	}
	/** The words on the chip. */
	get text() {
		const check = this.selected && this.mark ? "✓ " : "";
		const count = this.count !== void 0 && (!this.selected || this.countAlways) ? ` ${this.count}` : "";
		return `${check}${this.label}${count}`;
	}
	/** A focus stop's `click()` presses the chip: the inner button takes the tap, and a pointer-less click has none. */
	click() {
		this.renderRoot.querySelector("mc-button")?.click();
	}
	render() {
		return b`<mc-button
      kind="secondary"
      style=${`--mc-button-size:${this.size}px;--mc-button-min-height:0px;display:block;width:100%;height:100%${this.tint ? `;--mc-tint-fill:${this.tint.fill};--mc-tint-ink:${this.tint.ink}` : ""}`}
      .label=${this.text}
      .reason=${this.reason}
      ?selected=${this.selected}
      ?hug=${this.hug}
      ?disabled=${this.disabled}
      aria-pressed=${this.selected ? "true" : "false"}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(new CustomEvent("mc-activate", {
				detail: { key: this.value },
				bubbles: true,
				composed: true
			}));
		}}
    ></mc-button>`;
	}
};
// ../ui/src/components/mc-filter-chip/mc-filter-chip.ts
if (!customElements.get("mc-filter-chip")) customElements.define("mc-filter-chip", McFilterChip);
// ../ui/src/components/mc-tip-chip/mc-tip-chip.styles.ts
/** The chip and its "i" side by side at one height (`--mc-chip-height`, a 44px touch target by default). */
var McTipChipStyles = i$6`
  :host {
    display: inline-flex;
    flex: 0 0 auto;
    max-width: 100%;
    height: var(--mc-chip-height, 44px);
  }
  .main {
    display: block;
    flex: 1 1 auto;
    min-width: 0;
  }
  .info {
    display: block;
    flex: 0 0 var(--mc-chip-info-width, 44px);
    width: var(--mc-chip-info-width, 44px);
  }
`;
// ../ui/src/components/mc-tip-chip/McTipChip.ts
/**
* # Tip chip
* A filter chip that may carry a second segment, a button of its own (the aspect chips' "i"), whose press opens a tip
* about the chip rather than filtering by it. The body is an `mc-filter-chip` (chosen reads "✓ name", unchosen "name 3"
* with its count, so state never rests on colour alone); the segment is an `mc-button` labelled "i", chosen while its tip
* is open. Both are pressed by a tap only, and each takes a focus-stop key, so Enter on a stop is a press.
*
* @element mc-tip-chip
* @attr label - The chip's name, already translated.
* @attr count - How many items it matches, shown while it is not chosen; none when absent.
* @attr selected - Chosen.
* @attr disabled - Unavailable; `reason` says why, as a tooltip.
* @attr reason - The tooltip of a disabled chip.
* @attr mark - A check before a chosen chip's name (on by default).
* @attr size - The label size in px (11).
* @attr value - What the events report as `detail.key`.
* @attr info-label - The "i" segment's accessible name; no segment while empty.
* @attr info-open - The "i" is chosen (its tip is open).
* @attr stop - The body's focus stop key (`data-stop`).
* @attr info-stop - The "i"'s focus stop key.
* @prop tint - Rest colors (`fill`, `ink`: CSS colors): an aspect chip in its printed frame color.
* @fires mc-activate - A tap on an available chip body: `detail.key` is `value`.
* @fires mc-info - A tap on the "i" segment: `detail.key` is `value`.
* @fires mc-info-hover - A mouse enters or leaves the "i" segment: `detail` is `{ key, over }`. A finger never hovers, so a touch
* raises nothing.
*/
var McTipChip = class extends i$3 {
	static styles = [ThemeStyles, McTipChipStyles];
	static properties = {
		label: { type: String },
		count: { type: Number },
		selected: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		reason: { type: String },
		mark: { type: Boolean },
		size: { type: Number },
		value: { type: String },
		infoLabel: {
			type: String,
			attribute: "info-label"
		},
		infoOpen: {
			type: Boolean,
			attribute: "info-open"
		},
		stop: { type: String },
		infoStop: {
			type: String,
			attribute: "info-stop"
		},
		tint: { attribute: false }
	};
	constructor() {
		super();
		this.label = "";
		this.count = void 0;
		this.selected = false;
		this.disabled = false;
		this.reason = "";
		this.mark = true;
		this.size = 11;
		this.value = "";
		this.infoLabel = "";
		this.infoOpen = false;
		this.stop = "";
		this.infoStop = "";
		this.tint = void 0;
	}
	/** The "i" segment, or null: where a tip points. */
	get infoElement() {
		return this.renderRoot.querySelector(".info");
	}
	/** A mouse over the "i" (declared on the segment itself, so it follows the segment through re-renders and re-attaching). */
	#hover(over, event) {
		if (event.pointerType !== "mouse") return;
		if (!over && this.#stillOver(event)) return;
		this.dispatchEvent(new CustomEvent("mc-info-hover", {
			detail: {
				key: this.value,
				over
			},
			bubbles: true,
			composed: true
		}));
	}
	/** Whether the pointer is, by its own coordinates, still inside the "i" (a leave that moved nothing). */
	#stillOver(event) {
		const rect = this.infoElement?.getBoundingClientRect();
		if (!rect || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return false;
		return event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom;
	}
	#emit(name) {
		this.dispatchEvent(new CustomEvent(name, {
			detail: { key: this.value },
			bubbles: true,
			composed: true
		}));
	}
	render() {
		const tint = this.tint;
		const body = {
			"--mc-button-size": `${this.size}px`,
			...tint ? {
				"--mc-tint-fill": tint.fill,
				"--mc-tint-ink": tint.ink
			} : {}
		};
		const info = tint ? {
			"--mc-button-min-height": "0px",
			"--mc-tint-fill": `color-mix(in srgb, ${tint.fill} 78%, black)`,
			"--mc-tint-ink": tint.ink
		} : { "--mc-button-min-height": "0px" };
		return b`<mc-filter-chip
        class="main"
        data-stop=${this.stop || A}
        style=${o(body)}
        .label=${this.label}
        .count=${this.count}
        .mark=${this.mark}
        .size=${this.size}
        .tint=${tint}
        .reason=${this.reason}
        ?selected=${this.selected}
        ?disabled=${this.disabled}
        @mc-activate=${(event) => {
			event.stopPropagation();
			this.#emit("mc-activate");
		}}
        @click=${(event) => {
			if (event.detail === 0 && event.composedPath()[0] === event.currentTarget && !this.disabled) this.#emit("mc-activate");
		}}
      ></mc-filter-chip>
      ${this.infoLabel ? b`<mc-button
              class="info"
              kind="secondary"
              label="i"
              data-stop=${this.infoStop || A}
              style=${o(info)}
              aria-label=${this.infoLabel}
              ?selected=${this.infoOpen}
              @pointerenter=${(event) => this.#hover(true, event)}
              @pointerleave=${(event) => this.#hover(false, event)}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.#emit("mc-info");
		}}
            ></mc-button>` : A}`;
	}
};
// ../ui/src/components/mc-tip-chip/mc-tip-chip.ts
if (!customElements.get("mc-tip-chip")) customElements.define("mc-tip-chip", McTipChip);
// ../ui/src/shared/anchored-plate.controller.ts
/** Whether two plain placement values (numbers, strings, booleans, nested objects) are equal, field by field. */
function samePlacement(a, b) {
	if (a === b) return true;
	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every((key) => samePlacement(a[key], b[key]));
}
/**
* The one lifecycle of an anchored plate (`mc-term-tip`, `mc-tip-plate`): it measures after every update and again when
* the window resizes, any scrollable ancestor scrolls (a capturing listener sees nested scrolling), or the geometry the
* placement depends on changes with no window event at all (a font or picture loading, text reflowing, the anchor
* resizing or moving with its parent): a `ResizeObserver` on the host, the anchor and the plate. It follows the anchor
* when it is replaced, and everything is released when the host disconnects and set up again when it is re-attached.
*
* What the controller does not decide is where the plate goes: the component's `measure()` does, in the coordinates it
* names (`mc-term-tip` in the viewport, `mc-tip-plate` in its own box), and compares with `samePlacement` before it writes
* the plate's style (never reactive state, which would cost a second render). The dismissal policy is the component's too (`mc-term-tip` has no backdrop: the text that holds it closes it;
* `mc-tip-plate` covers the screen so a tap elsewhere closes it).
*/
var AnchoredPlateController = class {
	#host;
	#options;
	#observer = null;
	#watched = /* @__PURE__ */ new Set();
	#frame = 0;
	#relayout = () => this.#options.measure();
	constructor(host, options) {
		this.#host = host;
		this.#options = options;
		host.addController(this);
	}
	/** The anchor's box now, or null when there is no anchor or it has left the page (the plate has nothing to point at). */
	anchorRect() {
		const anchor = this.#options.anchor();
		return anchor?.isConnected ? anchor.getBoundingClientRect() : null;
	}
	hostConnected() {
		window.addEventListener("resize", this.#relayout);
		window.addEventListener("scroll", this.#relayout, true);
		if (this.#host.isConnected && typeof ResizeObserver !== "undefined") {
			this.#observer = new ResizeObserver(() => {
				cancelAnimationFrame(this.#frame);
				this.#frame = requestAnimationFrame(() => {
					if (this.#host.isConnected) this.#options.measure();
				});
			});
			this.#watch();
		}
	}
	hostUpdated() {
		this.#watch();
		this.#options.measure();
	}
	hostDisconnected() {
		window.removeEventListener("resize", this.#relayout);
		window.removeEventListener("scroll", this.#relayout, true);
		cancelAnimationFrame(this.#frame);
		this.#observer?.disconnect();
		this.#observer = null;
		this.#watched = /* @__PURE__ */ new Set();
	}
	/** Observes the host, the anchor and the plate as they are now (the anchor may have been replaced). */
	#watch() {
		const observer = this.#observer;
		if (!observer) return;
		const wanted = /* @__PURE__ */ new Set([this.#host]);
		const anchor = this.#options.anchor();
		if (anchor) wanted.add(anchor);
		const plate = this.#options.plate();
		if (plate) wanted.add(plate);
		for (const element of this.#watched) if (!wanted.has(element)) observer.unobserve(element);
		for (const element of wanted) if (!this.#watched.has(element)) observer.observe(element);
		this.#watched = wanted;
	}
};
// ../ui/src/components/mc-tip-plate/mc-tip-plate.styles.ts
/**
* The plate fills the screen (a fixed host: inside a transformed ancestor it fills that ancestor, which is the panel) and
* holds a backdrop that takes the dismissing tap, and the plate itself, placed by `tipPlacement`.
*/
var McTipPlateStyles = i$6`
  :host {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: block;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    background: transparent;
    -webkit-tap-highlight-color: transparent;
  }
  .plate {
    position: absolute;
    box-sizing: border-box;
    padding: 10px 10px 13px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-bottom: 3px solid var(--mc-fill-caution, #f5c518);
    outline: 2px solid var(--mc-fill-ink);
    font-family: var(--mc-font-body);
  }
  .arrow {
    position: absolute;
    width: 0;
    height: 0;
    border-left: 7px solid transparent;
    border-right: 7px solid transparent;
  }
  .plate[data-above="false"] .arrow {
    top: -7px;
    border-bottom: 7px solid var(--mc-fill-ink);
  }
  .plate[data-above="true"] .arrow {
    bottom: -10px;
    border-top: 7px solid var(--mc-fill-ink);
  }
  .heading {
    margin: 0 0 6px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 16px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .tagline,
  .body {
    margin: 0 0 6px;
    font-size: 12px;
    line-height: 1.35;
  }
  .tagline {
    opacity: 0.8;
  }
  .link {
    all: unset;
    display: block;
    box-sizing: border-box;
    width: calc(100% + 20px);
    margin: 2px -10px -13px;
    padding: 10px 10px 13px;
    font-weight: 800;
    font-size: 10px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-caution, #f5c518);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .link.off {
    color: var(--mc-text-paper);
    opacity: 0.4;
    cursor: default;
  }
`;
var TIP_NARROW = 120;
var MARGIN = 4;
var GAP = 8;
/** The plate's width for a screen: wider where there is room (fewer lines), never wider than the screen less its margins. */
function tipWidthFor(viewportWidth) {
	return Math.max(TIP_NARROW, Math.min(300, viewportWidth - 8));
}
function tipPlacement(anchor, contentHeight, viewport, width) {
	const centerX = anchor.x + anchor.width / 2;
	const x = Math.max(viewport.x + MARGIN, Math.min(centerX - width / 2, viewport.x + viewport.width - width - MARGIN));
	const clearBelow = anchor.y + anchor.height;
	const spaceBelow = viewport.y + viewport.height - clearBelow;
	const spaceAbove = anchor.y - viewport.y;
	const need = contentHeight + GAP + 7;
	const above = spaceBelow < need && (spaceAbove >= need || spaceAbove > spaceBelow);
	const wantedY = above ? anchor.y - GAP - 7 - contentHeight : clearBelow + GAP + 7;
	const top = viewport.y + MARGIN;
	const bottom = viewport.y + viewport.height - MARGIN - contentHeight;
	const y = Math.max(top, Math.min(wantedY, Math.max(top, bottom)));
	const panel = {
		x,
		y,
		width,
		height: contentHeight
	};
	return {
		panel,
		arrowX: Math.max(panel.x + 7, Math.min(centerX, panel.x + panel.width - 7)),
		above,
		arrow: y === wantedY
	};
}
// ../ui/src/components/mc-tip-plate/McTipPlate.ts
/**
* # Tip plate
* An aspect's tip on an ink plate: its name, tagline and one-line tip, a caution rule and a link to its lesson, with an
* arrow toward the control it explains. It covers the screen with a transparent backdrop so it sits over everything and a
* tap anywhere else shuts it: that tap lands on the backdrop, never on the control beneath. Placement follows
* `tipPlacement` (below the anchor, above where there is no room, clamped inside the screen), measured in the host's own
* box, so a transformed ancestor does not move it.
*
* Mount it only while the tip is open: it measures on connect and again on a resize or a scroll.
*
* @element mc-tip-plate
* @prop anchor - The element the tip points at (a chip's "i"); null puts the plate at the middle of the screen.
* @attr heading - The aspect's name, already translated.
* @attr tagline - The line under the name.
* @attr body - The short tip.
* @attr link-label - The lesson link's words ("Aspects ▸").
* @attr link-reason - Why the link is not live ("Coming soon"), shown beside it; empty with a live link.
* @attr link-available - The link is live (a press raises `mc-tip-link`).
* @attr link-stop - The link's focus stop key (`data-stop`).
* @fires mc-tip-link - A tap, or Enter on its stop, on the live link.
* @fires mc-tip-hover - The mouse entered or left the region around the control and the plate: `detail.over`.
* @fires mc-tip-close - A tap on the backdrop (anywhere that is not the plate).
*/
var McTipPlate = class extends i$3 {
	static styles = [ThemeStyles, McTipPlateStyles];
	static properties = {
		anchor: { attribute: false },
		heading: { type: String },
		tagline: { type: String },
		body: { type: String },
		linkLabel: {
			type: String,
			attribute: "link-label"
		},
		linkReason: {
			type: String,
			attribute: "link-reason"
		},
		linkAvailable: {
			type: Boolean,
			attribute: "link-available"
		},
		linkStop: {
			type: String,
			attribute: "link-stop"
		}
	};
	/** Where the plate was last placed (null before the first measure). Not reactive: the plate is written straight to its style. */
	placement = null;
	constructor() {
		super();
		this.addEventListener("pointermove", this.#hover);
		this.addEventListener("pointerleave", this.#leftWindow);
		this.anchor = null;
		this.heading = "";
		this.tagline = "";
		this.body = "";
		this.linkLabel = "";
		this.linkReason = "";
		this.linkAvailable = false;
		this.linkStop = "";
	}
	/** The shared anchored-plate lifecycle (it measures on update, resize, scroll and any size change of host, anchor or plate). Coordinates here are this host's own box. */
	anchored = new AnchoredPlateController(this, {
		plate: () => this.renderRoot.querySelector(".plate"),
		anchor: () => this.anchor,
		measure: () => this.#place()
	});
	/** Measures the screen (this host fills it), the anchor and the plate, and settles the plate where `tipPlacement` says. */
	#place() {
		const plate = this.renderRoot.querySelector(".plate");
		if (!plate) return;
		const screen = this.getBoundingClientRect();
		const target = this.anchored.anchorRect();
		const anchor = target ? {
			x: target.x - screen.x,
			y: target.y - screen.y,
			width: target.width,
			height: target.height
		} : {
			x: screen.width / 2,
			y: screen.height / 2,
			width: 0,
			height: 0
		};
		const width = tipWidthFor(screen.width);
		plate.style.width = `${width}px`;
		const height = plate.offsetHeight;
		const next = tipPlacement(anchor, height, {
			x: 0,
			y: 0,
			width: screen.width,
			height: screen.height
		}, width);
		if (samePlacement(this.placement, next)) return;
		this.placement = next;
		plate.style.left = `${next.panel.x}px`;
		plate.style.top = `${next.panel.y}px`;
		plate.style.width = `${next.panel.width}px`;
		plate.style.visibility = "";
		plate.dataset.above = next.above ? "true" : "false";
		const arrow = this.renderRoot.querySelector(".arrow");
		if (arrow) {
			arrow.style.display = next.arrow ? "" : "none";
			arrow.style.left = `${next.arrowX - next.panel.x - 7}px`;
		}
	}
	/**
	* The control, the gap and the plate are one hover region: the screen keeps the tip open while a mouse is anywhere in
	* it, so the mouse can cross to the lesson link, and lets it close once the mouse has left it. The plate covers the
	* control from the moment it opens, so the region is read from where the mouse is (`pointermove` on the host), never
	* from the control's own enter and leave. A tip opened with the mouse resting elsewhere (a key, a pad) is not closed by
	* the mouse moving about until it has been inside the region once.
	*/
	#hover = (event) => {
		if (event.pointerType !== "mouse") return;
		const over = this.#inRegion(event.clientX, event.clientY);
		if (over) this.#armed = true;
		if (over === this.#over || !over && !this.#armed) return;
		this.#over = over;
		this.dispatchEvent(new CustomEvent("mc-tip-hover", {
			detail: { over },
			bubbles: true,
			composed: true
		}));
	};
	/** The mouse left the window: it is outside the region. */
	#leftWindow = (event) => {
		if (event.pointerType !== "mouse" || !this.#armed || this.#over === false) return;
		this.#over = false;
		this.dispatchEvent(new CustomEvent("mc-tip-hover", {
			detail: { over: false },
			bubbles: true,
			composed: true
		}));
	};
	/** Whether a point is inside the box around the control and the plate (the gap between them included). */
	#inRegion(x, y) {
		const plate = this.renderRoot.querySelector(".plate")?.getBoundingClientRect();
		const anchor = this.anchor?.getBoundingClientRect();
		if (!plate) return false;
		const left = Math.min(plate.left, anchor?.left ?? plate.left);
		const top = Math.min(plate.top, anchor?.top ?? plate.top);
		const right = Math.max(plate.right, anchor?.right ?? plate.right);
		const bottom = Math.max(plate.bottom, anchor?.bottom ?? plate.bottom);
		return x >= left && x <= right && y >= top && y <= bottom;
	}
	/** Whether the mouse has been seen in the region (or was resting on the control when the plate opened). */
	#armed = false;
	/** What the screen was last told (`null`: nothing yet). */
	#over = null;
	updated() {
		if (!this.#armed && this.anchor?.matches(":hover")) this.#armed = true;
	}
	#close = () => {
		this.dispatchEvent(new CustomEvent("mc-tip-close", {
			bubbles: true,
			composed: true
		}));
	};
	#link = () => {
		if (this.linkAvailable) this.dispatchEvent(new CustomEvent("mc-tip-link", {
			bubbles: true,
			composed: true
		}));
	};
	render() {
		return b`<div class="backdrop" aria-hidden="true" ${tapped(this.#close)}></div>
      <div class="plate" data-above="false" style="left: 0px; top: 0px; visibility: hidden">
        <span class="arrow" style="display: none"></span>
        <h3 class="heading">${this.heading}</h3>
        <p class="tagline">${this.tagline}</p>
        <p class="body">${this.body}</p>
        ${this.linkAvailable ? b`<button
                type="button"
                class="link"
                tabindex="-1"
                data-stop=${this.linkStop || A}
                ${tapped(this.#link, void 0, { click: true })}
              >
                ${this.linkLabel}
              </button>` : b`<span class="link off">${this.linkLabel}${this.linkReason ? ` · ${this.linkReason}` : ""}</span>`}
      </div>`;
	}
};
// ../ui/src/components/mc-tip-plate/mc-tip-plate.ts
if (!customElements.get("mc-tip-plate")) customElements.define("mc-tip-plate", McTipPlate);
// ../ui/src/components/mc-text-field/mc-text-field.styles.ts
/** A boxed field in the secondary skin (paper fill, 2.5px ink outline); focus thickens the outline in Hero Red. */
var McTextFieldStyles = i$6`
  :host {
    display: flex;
    background: var(--mc-fill-paper);
    outline: 2.5px solid var(--mc-line-ink);
    outline-offset: -1.25px;
  }
  :host(:focus-within) {
    outline: 4px solid var(--mc-line-red);
    outline-offset: -2px;
  }
  input,
  textarea {
    all: unset;
    box-sizing: border-box;
    flex: 1 1 auto;
    min-width: 0;
    width: 100%;
    height: 100%;
    padding: 0 10px;
    font-family: var(--mc-font-mono, monospace);
    font-size: var(--mc-field-size, 16px);
    color: var(--mc-text-ink);
  }
  textarea {
    padding: 8px 10px;
    white-space: pre-wrap;
    overflow-y: auto;
    resize: none;
  }
  input::placeholder,
  textarea::placeholder {
    color: var(--mc-text-ink);
    opacity: 0.55;
  }
`;
// ../ui/src/components/mc-text-field/McTextField.ts
/**
* # Text field
* A real `<input>` (one line) or `<textarea>` (`multiline`) in the panel, for a pasted decklist, a link or a name. Unlike
* `mc-search-field` it has no clear button and raises `mc-input` on every change (the screen keeps the text itself), and
* it is IME-safe: nothing fires mid-composition.
*
* - **Escape** leaves the field (keeps the text) and stops there, so it does not also back out of the screen. **Enter**
*   leaves a one-line field; in a multiline field it is a new line.
* - **Focus** belongs to the route: a stop calls `focusInput()` / `blurInput()`; `mc-field-focus` says when the caret moves.
* - The `value` property is adopted only when it differs from what the field holds, so a redraw never resets the caret.
*
* @element mc-text-field
* @attr value - The text.
* @attr placeholder - What it says while empty, already translated.
* @attr multiline - A textarea.
* @attr size - The typed text px size (16: a phone browser zooms in on anything smaller).
* @attr maxlength - The longest text in characters (0: no limit).
* @attr disabled - Inert: the native input is disabled (no typing, pasting or caret), the route cannot focus it and nothing it
*   raises reaches the screen. The text stays shown.
* @attr submits - Enter in a one-line field also raises `mc-submit` (a name or a code the screen acts on).
* @fires mc-input - `McInputDetail`.
* @fires mc-submit - `McTextSubmitDetail`: Enter in a `submits` field.
* @fires mc-field-focus - `McFieldFocusDetail`.
*/
var McTextField = class extends i$3 {
	static styles = [ThemeStyles, McTextFieldStyles];
	static properties = {
		value: { type: String },
		placeholder: { type: String },
		multiline: {
			type: Boolean,
			reflect: true
		},
		size: { type: Number },
		submits: { type: Boolean },
		disabled: {
			type: Boolean,
			reflect: true
		},
		maxLength: {
			type: Number,
			attribute: "maxlength"
		},
		focused: { state: true }
	};
	#text = "";
	#composing = false;
	constructor() {
		super();
		this.value = "";
		this.placeholder = "";
		this.multiline = false;
		this.size = 16;
		this.submits = false;
		this.disabled = false;
		this.maxLength = 0;
		this.focused = false;
	}
	get isFocused() {
		return this.focused;
	}
	focusInput() {
		if (this.disabled) return;
		this.#field()?.focus();
	}
	blurInput() {
		this.#field()?.blur();
	}
	/** Puts the field back to `text` (a host refused the edit, a modal covered the screen): it never shows text the screen did not take. */
	restoreValue(text) {
		this.#composing = false;
		this.#text = text;
		const field = this.#field();
		if (field && field.value !== text) field.value = text;
		this.requestUpdate();
	}
	#field() {
		return this.renderRoot.querySelector("input, textarea");
	}
	willUpdate(changed) {
		if (changed.has("value") && this.value !== this.#text) this.#text = this.value;
	}
	#emit() {
		if (this.disabled) return;
		const detail = { value: this.#text };
		this.dispatchEvent(new CustomEvent("mc-input", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#onInput = (event) => {
		if (this.disabled) {
			event.target.value = this.#text;
			return;
		}
		this.#text = event.target.value;
		if (!this.#composing) this.#emit();
	};
	#onKey = (event) => {
		if (event.isComposing || this.disabled) return;
		if (event.key === "Escape" || event.key === "Enter" && !this.multiline) {
			event.stopPropagation();
			if (event.key === "Enter" && this.submits) {
				const detail = { value: this.#text };
				this.dispatchEvent(new CustomEvent("mc-submit", {
					detail,
					bubbles: true,
					composed: true
				}));
			}
			this.blurInput();
		}
	};
	#setFocus(focused) {
		if (this.focused === focused) return;
		this.focused = focused;
		const detail = { focused };
		this.dispatchEvent(new CustomEvent("mc-field-focus", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	render() {
		this.style.setProperty("--mc-field-size", `${this.size}px`);
		return this.multiline ? b`<textarea
          aria-label=${this.placeholder}
          placeholder=${this.placeholder}
          spellcheck="false"
          autocapitalize="off"
          ?disabled=${this.disabled}
          .value=${this.#text}
          @input=${this.#onInput}
          @keydown=${this.#onKey}
          @compositionstart=${() => this.#composing = true}
          @compositionend=${(event) => {
			this.#composing = false;
			this.#text = event.target.value;
			this.#emit();
		}}
          @focus=${() => this.#setFocus(true)}
          @blur=${() => this.#setFocus(false)}
        ></textarea>` : b`<input
          type="text"
          enterkeyhint=${this.submits ? "go" : "done"}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          aria-label=${this.placeholder}
          ?disabled=${this.disabled}
          maxlength=${this.maxLength > 0 ? this.maxLength : A}
          placeholder=${this.placeholder}
          .value=${this.#text}
          @input=${this.#onInput}
          @keydown=${this.#onKey}
          @compositionstart=${() => this.#composing = true}
          @compositionend=${(event) => {
			this.#composing = false;
			this.#text = event.target.value;
			this.#emit();
		}}
          @focus=${() => this.#setFocus(true)}
          @blur=${() => this.#setFocus(false)}
        />`;
	}
};
// ../ui/src/components/mc-text-field/mc-text-field.ts
if (!customElements.get("mc-text-field")) customElements.define("mc-text-field", McTextField);
// ../ui/src/components/mc-action-bar/McActionBar.ts
var styles$2 = i$6`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 14px;
  }
  ::slotted(*) {
    flex: 1 1 0;
    min-width: 0;
  }
  ::slotted([data-wide]) {
    flex-basis: 100%;
  }
`;
/**
* # Action bar
* The row of actions that stays at the foot of a panel while its body scrolls: its children share a row's width, and a
* child marked `data-wide` takes a row of its own (a primary action over the secondary ones).
*
* @element mc-action-bar
* @slot - The buttons.
*/
var McActionBar = class extends i$3 {
	static styles = [ThemeStyles, styles$2];
	render() {
		return b`<slot></slot>`;
	}
};
// ../ui/src/components/mc-action-bar/mc-action-bar.ts
if (!customElements.get("mc-action-bar")) customElements.define("mc-action-bar", McActionBar);
// ../ui/src/components/mc-chart-bar/mc-chart-bar.styles.ts
var McChartBarStyles = i$6`
  :host {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  /* --chart-height is the whole chart (set by mc-bar-chart); --ratio is this bar's count over the largest. */
  .bar {
    height: max(2px, calc(var(--ratio, 0) * (var(--chart-height, 84px) - 18px)));
    background: var(--tint, var(--mc-fill-ink));
    box-shadow: 0 0 0 1px var(--mc-line-ink);
  }
  :host([highlight]) .bar {
    background: var(--tint, var(--mc-fill-red));
    box-shadow: none;
  }
  .axis {
    height: 18px;
    padding-top: 8px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 10px;
    opacity: 0.6;
  }
`;
// ../ui/src/components/mc-chart-bar/McChartBar.ts
/**
* # Chart bar
* One column of a bar chart: a bar as tall as its share of the largest count (never under 2px) over its label. The
* chart's own height comes from the CSS custom property `--chart-height` its parent sets.
*
* @element mc-chart-bar
*/
var McChartBar = class extends i$3 {
	static styles = [ThemeStyles, McChartBarStyles];
	static properties = {
		label: { type: String },
		count: { type: Number },
		max: { type: Number },
		highlight: {
			type: Boolean,
			reflect: true
		},
		tint: { type: String }
	};
	constructor() {
		super();
		this.label = "";
		this.count = 0;
		this.max = 1;
		this.highlight = false;
		this.tint = "";
	}
	render() {
		const ratio = this.count / Math.max(1, this.max);
		return b`<div class="bar" style=${o({
			"--ratio": String(ratio),
			...this.tint ? { "--tint": this.tint } : {}
		})}></div>
      <div class="axis">${this.label}</div>`;
	}
};
// ../ui/src/components/mc-chart-bar/mc-chart-bar.ts
if (!customElements.get("mc-chart-bar")) customElements.define("mc-chart-bar", McChartBar);
// ../ui/src/components/mc-bar-chart/mc-bar-chart.styles.ts
var McBarChartStyles = i$6`
  :host {
    display: flex;
    gap: 6px;
    height: var(--chart-height, 84px);
  }
`;
// ../ui/src/components/mc-bar-chart/McBarChart.ts
/**
* # Bar chart
* A row of bars (`mc-chart-bar`) with a label under each, as tall as their count against the largest (never under 2px);
* the bars marked `highlight` are red, the rest ink with an outline. `height` (px, default 84) is the whole chart,
* labels included.
*
* @element mc-bar-chart
*/
var McBarChart = class extends i$3 {
	static styles = [ThemeStyles, McBarChartStyles];
	static properties = {
		bars: { attribute: false },
		height: { type: Number }
	};
	constructor() {
		super();
		this.bars = [];
		this.height = 84;
	}
	willUpdate() {
		this.style.setProperty("--chart-height", `${this.height}px`);
	}
	render() {
		const max = Math.max(1, ...this.bars.map((bar) => bar.count));
		return b`${this.bars.map((bar) => b`<mc-chart-bar
          .label=${bar.label}
          .count=${bar.count}
          .max=${max}
          .highlight=${bar.highlight}
          .tint=${bar.tint ?? ""}
        ></mc-chart-bar>`)}`;
	}
};
// ../ui/src/components/mc-bar-chart/mc-bar-chart.ts
if (!customElements.get("mc-bar-chart")) customElements.define("mc-bar-chart", McBarChart);
// ../ui/src/components/mc-progress-bar/mc-progress-bar.styles.ts
var McProgressBarStyles = i$6`
  :host {
    display: block;
    height: var(--mc-progress-height, 10px);
    color: inherit;
  }
  /* The track is outlined in the words' colour, so it reads on an ink card and on a paper one. */
  .track {
    position: relative;
    height: 100%;
    border: var(--mc-progress-border, 1.5px) solid var(--mc-progress-line, currentColor);
  }
  .fill {
    position: absolute;
    top: var(--mc-progress-inset, 2px);
    bottom: var(--mc-progress-inset, 2px);
    left: var(--mc-progress-inset, 2px);
    width: calc((100% - 2 * var(--mc-progress-inset, 2px)) * var(--mc-progress, 0));
    min-width: 2px;
    background: var(--mc-progress-fill, var(--mc-fill-red));
  }
  :host([empty]) .fill {
    display: none;
  }
`;
// ../ui/src/components/mc-progress-bar/McProgressBar.ts
/**
* # Progress bar
* A thin outlined track with a Hero Red fill, for how far along something is (the rank toward the next, an
* achievement's count). The track takes the colour of the words around it. The width is the parent's, the height
* `--mc-progress-height` (10px). It carries no words: `label` is only what a screen reader hears.
*
* @element mc-progress-bar
* @attr fraction - 0 to 1.
* @attr label - The accessible description, already translated.
* @cssprop --mc-progress-height - The track's height.
* @cssprop --mc-progress-fill - The fill's colour (Hero Red; a heal green for an install, ink for a pack's status).
* @cssprop --mc-progress-line - The track's outline colour (the words' colour).
* @cssprop --mc-progress-border - The outline's width (1.5px).
* @cssprop --mc-progress-inset - The gap between the outline and the fill (2px).
*/
var McProgressBar = class extends i$3 {
	static styles = [McProgressBarStyles];
	static properties = {
		fraction: {
			type: Number,
			reflect: true
		},
		label: { type: String },
		empty: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.fraction = 0;
		this.label = "";
		this.empty = true;
	}
	connectedCallback() {
		super.connectedCallback();
		this.setAttribute("role", "progressbar");
		this.setAttribute("aria-valuemin", "0");
		this.setAttribute("aria-valuemax", "100");
	}
	willUpdate() {
		this.empty = !(this.fraction > 0);
	}
	updated() {
		const share = Math.min(1, Math.max(0, Number.isFinite(this.fraction) ? this.fraction : 0));
		this.style.setProperty("--mc-progress", String(share));
		this.setAttribute("aria-valuenow", String(Math.round(share * 100)));
		if (this.label) this.setAttribute("aria-label", this.label);
		else this.removeAttribute("aria-label");
	}
	render() {
		return b`<div class="track"><div class="fill"></div></div>`;
	}
};
// ../ui/src/components/mc-progress-bar/mc-progress-bar.ts
if (!customElements.get("mc-progress-bar")) customElements.define("mc-progress-bar", McProgressBar);
// ../ui/src/components/mc-segment-bar/mc-segment-bar.styles.ts
var McSegmentBarStyles = i$6`
  :host {
    display: block;
    height: var(--bar-height, 12px);
  }
  .bar {
    display: flex;
    height: 100%;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    overflow: hidden;
  }
  .part {
    flex: 0 0 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    padding: 0 6px;
    background: var(--part-color);
    color: var(--part-ink, var(--mc-text-ink));
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
  }
  /* A paper edge between parts, so two dark parts side by side still read as two. */
  .part + .part {
    border-left: 2px solid var(--mc-fill-paper);
  }
`;
// ../ui/src/components/mc-segment-bar/McSegmentBar.ts
/**
* # Segment bar
* A stacked bar: each part as wide as its share of the whole, in its own colour, with an ink frame. A part can carry its
* words (so a share is never told by colour alone). A bar with a `total` larger than its parts leaves the rest empty.
*
* The bar is one image to a screen reader, named by `summary` (already translated by the owner: this component carries
* no language). Without one it reads its parts' own words and counts ("Wins 3, Losses 1"), shown or not, so a bar with
* `labels` off is still told; a bar with nothing to say is left out of the accessibility tree.
*
* @element mc-segment-bar
* @attr summary - What a screen reader says for the whole bar.
*/
var McSegmentBar = class extends i$3 {
	static styles = [ThemeStyles, McSegmentBarStyles];
	static properties = {
		parts: { attribute: false },
		total: { type: Number },
		height: { type: Number },
		labels: { type: Boolean },
		summary: { type: String }
	};
	constructor() {
		super();
		this.parts = [];
		this.total = 0;
		this.height = 12;
		this.labels = false;
		this.summary = "";
	}
	/** The bar's accessible name: the owner's summary, else each part's words and count. */
	#name() {
		if (this.summary) return this.summary;
		return this.parts.filter((part) => part.count > 0 && part.label).map((part) => `${part.label} ${part.count}`).join(", ");
	}
	willUpdate() {
		this.style.setProperty("--bar-height", `${this.height}px`);
	}
	render() {
		const sum = this.parts.reduce((n, part) => n + part.count, 0);
		const whole = Math.max(1, this.total > 0 ? this.total : sum);
		const name = this.#name();
		return b`<div class="bar" role=${name ? "img" : "presentation"} aria-label=${o$3(name || void 0)}>
      ${this.parts.filter((part) => part.count > 0).map((part) => b`<div
              class="part"
              style=${o({
			width: `${part.count / whole * 100}%`,
			"--part-color": part.color,
			...part.ink ? { "--part-ink": part.ink } : {}
		})}
            >
              ${this.labels && part.label ? part.label : A}
            </div>`)}
    </div>`;
	}
};
// ../ui/src/components/mc-segment-bar/mc-segment-bar.ts
if (!customElements.get("mc-segment-bar")) customElements.define("mc-segment-bar", McSegmentBar);
// ../ui/src/components/mc-stat-tile/mc-stat-tile.styles.ts
/**
* The one frame and each variant over it. Every variant but `count` is a framed box laid out by its parent grid:
* parchment (ink with `dark`, and always for `record`), a 2px ink border, a column of words. `count` is a boxed count
* in a flex row of equal cells.
*/
var McStatTileStyles = i$6`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 16px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    outline: none;
  }
  :host([dark]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  @container (max-width: 520px) {
    :host {
      padding: 10px;
    }
  }

  /* count: one boxed count, sized by its parent (a flex row of equal cells). */
  :host([variant="count"]) {
    flex-direction: row;
    flex: 1;
    height: 44px;
    align-items: center;
    justify-content: center;
    gap: 0;
    padding: 0;
    background: var(--mc-fill-card);
    border: 0;
    box-shadow: inset 0 0 0 3px var(--mc-line-ink);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    white-space: nowrap;
    overflow: hidden;
  }

  /* small */
  .value {
    font-size: 24px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([variant="small"]) .body {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* figures */
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    font-weight: 800;
    font-size: 15px;
  }
  dt {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  dd {
    margin: 0;
    text-align: right;
  }

  /* split */
  mc-segment-bar {
    margin: 4px 0;
  }

  /* record: the ink headline. */
  :host([variant="record"]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    justify-content: space-between;
  }
  .top {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .record {
    font-size: clamp(40px, 5.2cqw, 58px);
    letter-spacing: 1px;
    white-space: nowrap;
  }
  mc-progress-bar {
    --mc-progress-height: 12px;
    --mc-progress-border: 2px;
    --mc-progress-inset: 1px;
    --mc-progress-line: var(--mc-text-paper);
  }

  /* portrait */
  :host([variant="portrait"]) {
    padding: 0;
    gap: 0;
    overflow: hidden;
  }
  mc-picture-tile {
    display: block;
    flex: none;
    min-height: 0;
  }
  .words {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 8px 16px 14px;
  }
  .name {
    font-size: 24px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .line {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A picture over the words: the picture takes the tile's height less the words. */
  :host([layout="stack"]) mc-picture-tile {
    flex: 1 1 0;
    min-height: 80px;
  }
  /* The hero: a banner in the ink headline tile, the picture at the left, the caption in the caution yellow. */
  :host([variant="portrait"][layout="hero"]) {
    flex-direction: row;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([layout="hero"]) mc-picture-tile {
    flex: 0 0 38%;
  }
  :host([layout="hero"]) .words {
    flex: 1;
    justify-content: center;
    padding: 12px 16px;
  }
  :host([layout="hero"]) .name {
    font-size: 32px;
  }
  :host([layout="hero"]) .caption {
    color: var(--mc-fill-caution);
  }
  :host([layout="hero"]) .extra {
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  /* On the wide Overview the hero stands tall: the art fills the tile and the words sit over an ink shade at its foot. */
  @container (min-width: 960px) {
    :host([variant="portrait"][layout="hero"]) {
      flex-direction: column;
      min-height: 320px;
    }
    :host([layout="hero"]) mc-picture-tile {
      position: absolute;
      inset: 2px;
    }
    :host([layout="hero"]) .words {
      position: relative;
      flex: none;
      margin-top: auto;
      justify-content: flex-start;
      padding: 70px 18px 18px;
      background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--mc-fill-ink) 92%, transparent) 70%);
    }
    :host([layout="hero"]) .name {
      font-size: 40px;
    }
  }

  @container (max-width: 520px) {
    .value,
    .name,
    :host([layout="hero"]) .name {
      font-size: 20px;
    }
    dl {
      font-size: 13px;
      gap: 4px 8px;
    }
  }
`;
// ../ui/src/components/mc-stat-tile/McStatTile.ts
/**
* # Stat tile
* One boxed fact, in six variants of the one frame. `count` (the default) is a boxed count sized by its parent (a flex
* row of equal cells: see `mc-stat-tiles`); the rest are the Stats Overview tiles: `small` (a caption, a Bangers
* headline, a line), `figures` (a caption over labelled figures), `split` (a caption over a stacked bar whose parts carry
* their own words, so a split is never read by colour alone), `record` (the ink headline: wins and losses in big letters,
* the rate, a track filled to the share won, the streak) and `portrait` (a picture with its words; `layout` `hero` is a
* banner, standing tall on a wide Overview, and `stack` a picture over the words).
*
* A tile with a `stop` is a focus stop with nothing to press (a pad or keyboard walks every tile).
*
* @element mc-stat-tile
* @attr variant - count | small | figures | split | record | portrait.
* @attr text - count: the words in the box.
* @attr label - The caption.
* @attr layout - portrait: hero | stack.
* @attr dark - The ink ground with paper words.
* @attr data-stop - The tile focus stop.
*/
var McStatTile = class extends i$3 {
	static styles = [
		BaseStyles,
		InkTextStyles,
		TextClipStyles,
		TileTypeStyles,
		McStatTileStyles
	];
	static properties = {
		variant: {
			type: String,
			reflect: true
		},
		text: { type: String },
		label: { type: String },
		value: { type: String },
		detail: { type: String },
		lines: { attribute: false },
		parts: { attribute: false },
		summary: { type: String },
		record: { type: String },
		rate: { type: String },
		fraction: { type: Number },
		name: { type: String },
		extra: { type: String },
		picture: { attribute: false },
		layout: {
			type: String,
			reflect: true
		},
		dark: {
			type: Boolean,
			reflect: true
		},
		stop: {
			type: String,
			reflect: true,
			attribute: "data-stop"
		}
	};
	constructor() {
		super();
		this.variant = "count";
		this.text = "";
		this.label = "";
		this.value = "";
		this.detail = "";
		this.lines = [];
		this.parts = [];
		this.summary = "";
		this.record = "";
		this.rate = "";
		this.fraction = 0;
		this.name = "";
		this.extra = "";
		this.picture = null;
		this.layout = "stack";
		this.dark = false;
		this.stop = "";
	}
	connectedCallback() {
		super.connectedCallback();
		if (this.stop && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
	}
	updated() {
		if (this.stop && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
	}
	render() {
		switch (this.variant) {
			case "small": return b`<span class="caption">${this.label}</span>
          <div class="value display" title=${this.value}>${this.value}</div>
          <div class="body" title=${this.detail}>${this.detail}</div>`;
			case "figures": return b`<span class="caption">${this.label}</span>
          <dl>
            ${this.lines.map((line) => b`<dt>${line.label}</dt>
                  <dd>${line.value}</dd>`)}
          </dl>`;
			case "split": return b`<span class="caption">${this.label}</span>
          <mc-segment-bar .parts=${this.parts} .summary=${this.summary} .height=${28} labels></mc-segment-bar>
          <div class="body">${this.detail}</div>`;
			case "record": return b`<div class="top">
            <span class="caption">${this.label}</span><span class="caption">${this.rate}</span>
          </div>
          <div class="record display">${this.record}</div>
          <mc-progress-bar .fraction=${this.fraction} .label=${`${this.label} ${this.rate}`}></mc-progress-bar>
          <div class="body">${this.detail}</div>`;
			case "portrait": return b`<mc-picture-tile
            .picture=${this.picture ?? { src: null }}
            .frame=${0}
            ground="parchment"
          ></mc-picture-tile>
          <div class="words">
            <span class="caption">${this.label}</span>
            <div class="name display" title=${this.name}>${this.name}</div>
            <div class="line body">${this.detail}</div>
            ${this.extra ? b`<div class="line extra body">${this.extra}</div>` : A}
          </div>`;
			default: return b`<span>${this.text}</span>`;
		}
	}
};
// ../ui/src/components/mc-stat-tile/mc-stat-tile.ts
if (!customElements.get("mc-stat-tile")) customElements.define("mc-stat-tile", McStatTile);
// ../ui/src/components/mc-stat-tiles/mc-stat-tiles.styles.ts
var McStatTilesStyles = i$6`
  :host {
    display: block;
  }
  .row {
    display: flex;
    gap: 6px;
    margin-bottom: 6px;
  }
  .wrap {
    flex-wrap: wrap;
  }
  .wrap mc-stat-tile {
    flex: 1 1 var(--mc-stat-tile-min, 96px);
  }
`;
// ../ui/src/components/mc-stat-tiles/McStatTiles.ts
/**
* # Stat tiles
* Boxed counts (`mc-stat-tile`) in rows of equal-width cells. The caller decides how they wrap (`rows`), since that
* depends on how much of each label has to fit. Or, with `tiles`, one flat list that wraps by CSS (flex-wrap, each tile
* at least `--mc-stat-tile-min` wide, 96px): nothing is measured, whatever the width.
*
* @element mc-stat-tiles
*/
var McStatTiles = class extends i$3 {
	static styles = [ThemeStyles, McStatTilesStyles];
	static properties = {
		rows: { attribute: false },
		tiles: { attribute: false }
	};
	constructor() {
		super();
		this.rows = [];
		this.tiles = [];
	}
	render() {
		if (this.tiles.length > 0) return b`<div class="row wrap">
        ${this.tiles.map((tile) => b`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
      </div>`;
		return b`${this.rows.map((row) => b`<div class="row">
          ${row.map((tile) => b`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
        </div>`)}`;
	}
};
// ../ui/src/components/mc-stat-tiles/mc-stat-tiles.ts
if (!customElements.get("mc-stat-tiles")) customElements.define("mc-stat-tiles", McStatTiles);
// ../ui/src/components/mc-line-list/McLineList.ts
var styles$1 = i$6`
  :host {
    display: block;
  }
  :host([dark]) {
    color: var(--mc-text-paper);
  }
  .group {
    padding-bottom: 4px;
  }
  .title {
    height: 14px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 12px;
    text-transform: uppercase;
    opacity: 0.5;
  }
  .entry {
    display: flex;
    height: 16px;
    font-size: var(--mc-small-11, 11px);
    line-height: 16px;
  }
  .name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .quantity {
    width: 40px;
    padding-right: 10px;
    text-align: right;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    opacity: 0.75;
  }
`;
/**
* # Line list
* Titled groups of one-line entries, each with its count at the right: a deck's cards by group. Read-only.
*
* @element mc-line-list
*/
var McLineList = class extends i$3 {
	static styles = [ThemeStyles, styles$1];
	static properties = {
		groups: { attribute: false },
		dark: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.groups = [];
		this.dark = false;
	}
	/** Each entry that names a card raises the card hover and Inspect events (`watchCard`). */
	#watched = /* @__PURE__ */ new Map();
	disconnectedCallback() {
		super.disconnectedCallback();
		for (const stop of this.#watched.values()) stop();
		this.#watched.clear();
	}
	updated() {
		const entries = new Set(this.renderRoot.querySelectorAll("[data-hover]"));
		for (const [entry, stop] of this.#watched) {
			if (entries.has(entry)) continue;
			stop();
			this.#watched.delete(entry);
		}
		for (const entry of entries) {
			if (this.#watched.has(entry)) continue;
			this.#watched.set(entry, watchCard(entry, () => entry.dataset.hover ? { cardId: entry.dataset.hover } : null));
		}
	}
	/** The entries that name a card, with their elements: where a hover popover is wanted. */
	hoverEntries() {
		return [...this.renderRoot.querySelectorAll("[data-hover]")].map((element) => ({
			cardId: element.dataset.hover,
			element
		}));
	}
	render() {
		return b`${this.groups.map((group) => b`<div class="group">
          <div class="title">${group.label}</div>
          ${group.entries.map((entry) => b`<div class="entry" data-hover=${entry.hover ?? A}>
                <span class="name">${entry.name}</span><span class="quantity">${entry.quantity}</span>
              </div>`)}
        </div>`)}`;
	}
};
// ../ui/src/components/mc-line-list/mc-line-list.ts
if (!customElements.get("mc-line-list")) customElements.define("mc-line-list", McLineList);
// ../ui/src/components/mc-deck-grid/mc-deck-grid.styles.ts
var McDeckGridStyles = i$6`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: var(--mc-fill-parchment);
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
  }
  .scroller {
    position: absolute;
    inset: 8px 4px 8px 10px;
    padding: 2px 6px 8px 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--mc-min-tile, 176px), 1fr));
    gap: 10px;
  }
  .cell {
    container-type: inline-size;
    min-width: 0;
  }
  mc-picture-card {
    display: block;
    width: 100%;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
// ../ui/src/components/mc-deck-grid/McDeckGrid.ts
/** A tile's picture is this share of its width tall; the words under it take `--mc-tile-words`. */
var ART_RATIO = .66;
/**
* # Deck grid
* A list of decks the player browses and picks from, as a grid of picture cards or a column of `mc-deck-row`s, scrolling in
* its own box. Layout is CSS: the grid packs as many tiles of at least `model.minTile` px as fit, and a tile's picture is
* a share of its width, so nothing here measures. A tap on a tile or a row raises `mc-activate` with `open:<id>`; a row's
* Pick button raises it with `pick:<id>` (`disabled` in the detail while it is dimmed: a dimmed Pick still raises, so the
* screen can say why). A swipe's lift raises neither. Focus stops: `deck:<id>` (tile or row) and, in a row, `pick:<id>`. The
* hero pictures raise the card hover and Inspect events (`watchCard`).
*
* @element mc-deck-grid
* @fires mc-activate - `detail.key`, and `detail.disabled` for a dimmed Pick.
*/
var McDeckGrid = class extends i$3 {
	static styles = [ThemeStyles, McDeckGridStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = {
			mode: "grid",
			minTile: 176,
			items: [],
			emptyText: null,
			loading: false
		};
	}
	/** The element that scrolls. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	#say(event, key, disabled = false) {
		event.stopPropagation();
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: disabled ? {
				key,
				disabled
			} : { key },
			bubbles: true,
			composed: true
		}));
	}
	#tile(item) {
		return b`<div class="cell">
      <mc-picture-card
        paper
        style=${`height:calc(100cqw * ${ART_RATIO} + var(--mc-tile-words, 66px))`}
        .picture=${item.picture}
        .lines=${item.lines}
        .stripe=${item.stripe}
        .artRatio=${ART_RATIO}
        .heavy=${item.heavy}
        .label=${item.lines[0]?.text ?? ""}
        card-id=${item.cardId}
        .cardFace=${{ kind: "hero" }}
        stop-key=${`deck:${item.id}`}
        activate-key=${`open:${item.id}`}
        @mc-activate=${(event) => this.#say(event, `open:${item.id}`)}
      ></mc-picture-card>
    </div>`;
	}
	#row(item) {
		if (!item.row) return A;
		return b`<mc-deck-row
      .model=${item.row}
      @mc-deck-open=${(event) => this.#say(event, `open:${event.detail.deckId}`)}
      @mc-deck-pick=${(event) => this.#say(event, `pick:${event.detail.deckId}`, event.detail.disabled === true)}
    ></mc-deck-row>`;
	}
	render() {
		const { mode, minTile, items, emptyText, loading } = this.model;
		return b`<div class="scroller">${emptyText !== null ? b`<mc-empty-state .message=${emptyText} ?dim=${loading}></mc-empty-state>` : mode === "grid" ? b`<div class="grid" style=${`--mc-min-tile:${minTile}px`}>
              ${c(items, (item) => item.id, (item) => this.#tile(item))}
            </div>` : b`<div class="rows">
              ${c(items, (item) => item.id, (item) => this.#row(item))}
            </div>`}</div>`;
	}
};
// ../ui/src/components/mc-deck-grid/mc-deck-grid.ts
if (!customElements.get("mc-deck-grid")) customElements.define("mc-deck-grid", McDeckGrid);
// ../ui/src/shared/press/press.types.ts
/** The event every pressable control raises: a tap, a press by the focus route, or a hold (Inspect). */
var PRESS_EVENT = "mc-pressed";
// ../ui/src/components/mc-card-art/mc-card-art.styles.ts
var McCardArtStyles = i$6`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
  }
  mc-picture-tile {
    width: 100%;
    height: 100%;
  }
`;
// ../ui/src/components/mc-card-art/McCardArt.ts
/**
* # Card art
* A card's picture (a scan fitted whole, or a hero's face cropped) that says "a card is here": a mouse over it raises the
* card hover events and a hold or right-click raises Inspect (`watchCard`), which the client wires to the popover and to
* the Inspect screen. It takes no press of its own: the part that holds it does (`onTap`, or a `McPress`).
*
* @element mc-card-art
* @prop picture - The picture (`PictureSource`); null draws the plain ground.
* @attr card-id - The card this stands for; empty: no hover and no Inspect.
* @prop face - Which face of the card to show when it is not the default one.
* @attr frame - The ink frame's width in px (2; 0 for none).
* @attr ground - spent | ink | parchment (parchment).
* @attr hover-only - Raise the hover events only: no `mc-card-inspect`, for a picture inside a part that owns the hold.
* @fires mc-card-hover - The mouse moved onto the picture (`watchCard`).
* @fires mc-card-hover-end - The mouse left it.
* @fires mc-card-inspect - A hold or a right-click.
* @fires mc-image-error - A picture that carries a retry key failed to load (from the tile).
*/
var McCardArt = class extends i$3 {
	static styles = [ThemeStyles, McCardArtStyles];
	static properties = {
		picture: { attribute: false },
		cardId: {
			type: String,
			attribute: "card-id"
		},
		face: { attribute: false },
		frame: { type: Number },
		ground: { type: String },
		hoverOnly: {
			type: Boolean,
			attribute: "hover-only"
		}
	};
	constructor() {
		super();
		this.picture = null;
		this.cardId = "";
		this.face = void 0;
		this.frame = 2;
		this.ground = "parchment";
		this.hoverOnly = false;
		new HostCardWatch(this, () => this.cardId ? {
			cardId: this.cardId,
			...this.face !== void 0 ? { face: this.face } : {}
		} : null, () => this.hoverOnly);
	}
	render() {
		return b`<mc-picture-tile
      .picture=${this.picture}
      .frame=${this.frame}
      .ground=${this.ground}
    ></mc-picture-tile>`;
	}
};
// ../ui/src/components/mc-card-art/mc-card-art.ts
if (!customElements.get("mc-card-art")) customElements.define("mc-card-art", McCardArt);
// ../ui/src/components/mc-pool-card/mc-pool-card.styles.ts
/**
* The card's size comes from its parent: `flat` takes `--cell-width`, `--art-height` and `--caption-height`; `boxed` fills
* its slot (the picture takes what the caption and the controls leave). `--pool-title-size`, `--pool-line-size` and
* `--pool-line-clamp` size the words.
*/
var McPoolCardStyles = i$6`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-ink);
    -webkit-tap-highlight-color: transparent;
  }
  :host([variant="flat"]) {
    width: var(--cell-width, 150px);
  }
  :host([variant="boxed"]) {
    height: 100%;
  }
  .frame {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  :host([variant="flat"]) .frame {
    outline: 2px solid transparent;
    outline-offset: -1px;
  }
  :host([variant="flat"][held]) .frame {
    outline: 3px solid var(--mc-line-red);
  }
  :host([variant="boxed"]) .frame {
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
  :host([variant="boxed"][held]) .frame {
    border: 4px solid var(--mc-fill-red);
  }
  /* Another aspect's card, found by a search: dimmed and dashed, so it reads without colour. */
  :host([dimmed]) .frame {
    border-style: dashed;
  }
  :host([dimmed]) .face {
    opacity: 0.55;
  }
  .face {
    display: flex;
    flex-direction: column;
    cursor: pointer;
  }
  :host([variant="boxed"]) .face {
    flex: 1 1 auto;
    min-height: 0;
  }
  .art {
    position: relative;
    background: var(--mc-fill-parchment);
  }
  :host([variant="flat"]) .art {
    flex: none;
    height: var(--art-height, 210px);
  }
  :host([variant="boxed"]) .art {
    flex: 1 1 auto;
    min-height: 0;
    padding: 3px;
    background: none;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
  }
  .cost {
    position: absolute;
    top: 4px;
    left: 4px;
    min-width: 18px;
    padding: 0 6px;
    line-height: 18px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-align: center;
  }
  :host([variant="flat"]) .cost {
    padding: 2px 5px;
    line-height: normal;
    font-family: var(--mc-font-display);
    font-size: 14px;
    letter-spacing: 0;
  }
  .caption {
    flex: none;
    height: var(--caption-height, 46px);
    padding: 4px 2px 0;
    overflow: hidden;
  }
  :host([variant="boxed"]) .caption {
    padding: 2px 6px 0;
  }
  .title {
    font-weight: 800;
    font-size: var(--pool-title-size, 12px);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([variant="boxed"]) .title {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 1px;
    text-transform: uppercase;
    font-size: var(--pool-title-size, var(--mc-small-11, 11px));
  }
  .line {
    margin-top: 2px;
    font-weight: 700;
    font-size: var(--pool-line-size, var(--mc-small-9, 9px));
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.2;
    opacity: 0.75;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--pool-line-clamp, 2);
    line-clamp: var(--pool-line-clamp, 2);
  }
  :host([variant="boxed"]) .line {
    opacity: 0.5;
  }
  :host([variant="boxed"]) .line.strong {
    opacity: 0.6;
  }
  /* The deck variant: an ink box with a header (pip, name, type), the scan, a strip of rules and a copies badge. */
  :host([variant="deck"]) {
    height: 100%;
  }
  :host([variant="deck"]) .frame {
    background: var(--mc-fill-card);
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
    overflow: hidden;
  }
  :host([variant="deck"]) .face {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
  }
  .top {
    display: flex;
    height: 46px;
    flex: none;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .pip {
    flex: none;
    width: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 13px;
    color: var(--mc-text-paper);
    background: var(--mc-fill-ink);
  }
  .who {
    min-width: 0;
    padding: 2px 32px 0 6px;
  }
  :host([variant="deck"]) .title {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 12px;
    line-height: 1.1;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  :host([variant="deck"]) .line {
    margin-top: 0;
    display: block;
    white-space: nowrap;
    text-overflow: ellipsis;
    letter-spacing: 1.2px;
    font-weight: 800;
    opacity: 0.6;
  }
  :host([variant="deck"]) .art {
    flex: 1;
    min-height: 0;
    margin: 2px;
    padding: 0;
    background: none;
  }
  .rules {
    flex: none;
    height: 34px;
    padding: 4px 6px 0;
    border-top: 2px solid var(--mc-line-ink);
    font-size: var(--mc-small-9, 9px);
    line-height: 1.25;
    opacity: 0.75;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  :host(:not([variant="deck"])) .rules,
  :host(:not([variant="deck"])) .top {
    display: none;
  }
  :host([variant="deck"]) .count {
    top: 0;
    right: 0;
    padding: 2px 5px;
    font-size: var(--mc-small-10, 10px);
    background: var(--mc-fill-heal);
  }
  .count {
    position: absolute;
    top: 4px;
    right: 4px;
    padding: 2px 6px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: 12px;
  }
`;
// ../ui/src/components/mc-pool-card/McPoolCard.ts
/**
* # Pool card
* One card of a card pool, as the Collection's grid and the deck builder's Card view both draw it: the scan fitted whole
* (`mc-card-art`: a mouse over it opens the card popover, a hold or right-click inspects), a cost pip, the name and a
* caption, a heavier red frame while the deck holds a copy, and a `controls` slot under the face for what a screen adds
* (the builder's minus and plus strip). A tap on the face (never on the controls) raises `mc-pressed` with the card id.
*
* @element mc-pool-card
* @prop picture - The scan (`PictureSource`).
* @attr card-id - The card; names the face's keys and the hover.
* @prop face - A non-default face of the card (what hover and Inspect open on).
* @attr title-text - The name, already fitted by the screen.
* @attr cost - The printed cost, or absent for none (no pip).
* @attr caption - The line under the name.
* @attr strong - The caption is a note to read (drawn stronger).
* @attr copies - Copies in the deck: any draws the heavier frame.
* @attr show-count - Also mark the copies as "x2" on the picture (the Collection; the builder's strip says it).
* @attr highlighted - The heavier frame with no copies (the card the stats pane shows).
* @attr dimmed - A card the deck cannot hold (another aspect's search match): dimmed, dashed frame.
* @attr rules - The `deck` variant's strip of rules under the scan.
* @attr cost-color - The `deck` variant's pip colour (a CSS colour).
* @attr variant - flat (default) | boxed | deck.
* @slot controls - Under the face, outside the tap area.
* @fires mc-pressed - `{ action: <card id>, hold: false }` (`PressDetail`).
*/
var McPoolCard = class extends i$3 {
	static styles = [ThemeStyles, McPoolCardStyles];
	static properties = {
		picture: { attribute: false },
		cardId: {
			type: String,
			attribute: "card-id"
		},
		face: { attribute: false },
		titleText: {
			type: String,
			attribute: "title-text"
		},
		cost: { type: Number },
		caption: { type: String },
		strong: { type: Boolean },
		copies: { type: Number },
		showCount: {
			type: Boolean,
			attribute: "show-count"
		},
		rules: { type: String },
		costColor: {
			type: String,
			attribute: "cost-color"
		},
		highlighted: { type: Boolean },
		dimmed: {
			type: Boolean,
			reflect: true
		},
		held: {
			type: Boolean,
			reflect: true
		},
		variant: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.picture = null;
		this.cardId = "";
		this.face = void 0;
		this.titleText = "";
		this.cost = null;
		this.caption = "";
		this.strong = false;
		this.copies = 0;
		this.showCount = false;
		this.rules = "";
		this.costColor = "";
		this.highlighted = false;
		this.dimmed = false;
		this.held = false;
		this.variant = "flat";
	}
	/** The scan: where a screen anchors the card popover. */
	get artBox() {
		return this.renderRoot.querySelector("mc-card-art");
	}
	/** The tappable face: where a screen anchors what a tap opens. */
	get faceBox() {
		return this.renderRoot.querySelector(".face");
	}
	/** The press: what a tap on the face does, and what the focus route's Enter does on a screen with no stop of its own. */
	press() {
		this.dispatchEvent(new CustomEvent(PRESS_EVENT, {
			detail: {
				action: this.cardId,
				hold: false
			},
			bubbles: true,
			composed: true
		}));
	}
	/** The card the finger went down on: a tap that lifts after the face was reused for another card presses nothing. */
	#armed = null;
	#tapped = () => {
		const armed = this.#armed;
		this.#armed = null;
		if (armed !== null && armed !== this.cardId) return;
		this.press();
	};
	click() {
		this.press();
	}
	willUpdate() {
		this.held = this.copies > 0 || this.highlighted;
	}
	#deck(id) {
		const hasCost = this.cost !== null && this.cost !== void 0;
		return b`<div class="frame">
      <div
        class="face"
        data-key=${`open:${id}`}
        ${tapped(this.#tapped)}
        @pointerdown=${() => this.#armed = this.cardId}
      >
        <div class="top">
          <div
            class="pip"
            data-key=${`cost:${id}`}
            style=${this.costColor && hasCost ? `background:${this.costColor}` : ""}
          >
            ${hasCost ? this.cost : ""}
          </div>
          <div class="who">
            <div class="title" data-key=${`name:${id}`}>${this.titleText}</div>
            <div class="line" data-key=${`caption:${id}`}>${this.caption}</div>
          </div>
        </div>
        <div class="art" data-key=${`art:${id}`}>
          <mc-card-art .picture=${this.picture} card-id=${id} .face=${this.face} .frame=${0}></mc-card-art>
        </div>
        <div class="rules">${this.rules}</div>
        <span class="count">×${this.copies}</span>
      </div>
    </div>`;
	}
	render() {
		const id = this.cardId;
		if (this.variant === "deck") return this.#deck(id);
		return b`<div class="frame">
      <div
        class="face"
        data-key=${`open:${id}`}
        ${tapped(this.#tapped)}
        @pointerdown=${() => this.#armed = this.cardId}
      >
        <div class="art" data-key=${`art:${id}`}>
          <mc-card-art
            .picture=${this.picture}
            card-id=${id}
            .face=${this.face}
            .frame=${this.variant === "boxed" ? 2 : 0}
          ></mc-card-art>
          ${this.cost !== null && this.cost !== void 0 ? b`<span class="cost" data-key=${`cost:${id}`}>${this.cost}</span>` : A}
          ${this.showCount && this.copies > 0 ? b`<span class="count">×${this.copies}</span>` : A}
        </div>
        <div class="caption">
          <div class="title" data-key=${`name:${id}`}>${this.titleText}</div>
          <div class="line ${this.strong ? "strong" : ""}" data-key=${`caption:${id}`}>${this.caption}</div>
        </div>
      </div>
      <slot name="controls"></slot>
    </div>`;
	}
};
// ../ui/src/components/mc-pool-card/mc-pool-card.ts
if (!customElements.get("mc-pool-card")) customElements.define("mc-pool-card", McPoolCard);
// ../ui/src/components/mc-card-sections/McCardSections.ts
var styles = i$6`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
  }
  .scroller {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
  }
  .head {
    height: 34px;
  }
  .faces,
  .cards {
    display: flex;
    flex-wrap: wrap;
    padding: 0 4px 10px;
  }
  .face {
    position: relative;
    flex: none;
    cursor: pointer;
  }
  .face mc-picture-tile {
    display: block;
  }
  .face .label {
    margin-top: 3px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .face .name {
    font-family: var(--mc-font-display);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cell {
    flex: none;
    margin: 2px 4px;
    cursor: pointer;
  }
  .note {
    padding: 10px;
    font-size: 14px;
    opacity: 0.75;
  }
`;
/**
* # Card sections
* A deck's own cards as a scrolling list of sections: a titled row of face tiles (an identity's faces, a multi-faced
* card's), a titled grid of card cells (each an `mc-pool-card`, `deck` variant: cost pip, name and type, the scan, a short strip of rules, a "x2" copies badge)
* and plain notes. A tap on a face (or the focus route's click) raises `mc-activate` with `face:<id>`, on a cell with `card:<id>`; there is no other
* press (the list's one action is "look at this"). `elementOf` finds each by key and `hoverFaces()` gives the pictures a
* card hover popover wants.
*
* @element mc-card-sections
* @prop model - What to draw (`CardSectionsModel`).
* @fires mc-activate - `detail.key`.
*/
var McCardSections = class extends i$3 {
	static styles = [ThemeStyles, styles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = {
			sections: [],
			contentWidth: 0,
			columns: 1,
			cellHeight: 200,
			gap: 0
		};
	}
	/** Each card picture's `watchCard` (hover and Inspect events), by the item that holds it. */
	#watched = /* @__PURE__ */ new Map();
	disconnectedCallback() {
		super.disconnectedCallback();
		for (const stop of this.#watched.values()) stop();
		this.#watched.clear();
	}
	/** Every card picture raises the card hover and Inspect events (`watchCard`); gone pictures are let go. */
	updated() {
		const items = new Set(this.renderRoot.querySelectorAll(".face[data-card]"));
		for (const [item, stop] of this.#watched) {
			if (items.has(item)) continue;
			stop();
			this.#watched.delete(item);
		}
		for (const item of items) {
			const picture = item.querySelector("mc-picture-tile");
			if (!picture || this.#watched.has(item)) continue;
			this.#watched.set(item, watchCard(picture, () => {
				const face = this.#faceOf(item.dataset.key ?? "");
				return {
					cardId: item.dataset.card,
					...face !== void 0 ? { face } : {}
				};
			}));
		}
	}
	/** The face a `face:<id>` item shows, when its tile names one. */
	#faceOf(key) {
		for (const section of this.model.sections) {
			if (section.kind !== "faces") continue;
			const tile = section.tiles.find((t) => `face:${t.id}` === key);
			if (tile) return tile.face;
		}
	}
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	elementOf(key) {
		return this.renderRoot.querySelector(`[data-key="${CSS.escape(key)}"]`);
	}
	/** The scans, with their cards: where a hover popover is wanted. */
	hoverFaces() {
		const found = [];
		for (const item of this.renderRoot.querySelectorAll("[data-card]")) {
			const element = item.querySelector("mc-picture-tile") ?? item.artBox;
			if (element) found.push({
				cardId: item.dataset.card,
				element,
				key: item.dataset.key
			});
		}
		return found;
	}
	#press(key) {
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key },
			bubbles: true,
			composed: true
		}));
	}
	#face(tile, width, height, gap) {
		return b`<div
      class="face"
      data-key=${`face:${tile.id}`}
      data-stop=${`face:${tile.id}`}
      data-card=${tile.cardId}
      style=${`width:${width}px;margin:0 ${gap}px ${gap}px 0`}
      ${tapped(() => this.#press(`face:${tile.id}`))}
      @click=${(event) => event.detail === 0 && this.#press(`face:${tile.id}`)}
    >
      <mc-picture-tile .picture=${tile.picture} style=${`height:${height}px`}></mc-picture-tile>
      <div class="label">${tile.label}</div>
      <div class="name">${tile.name}</div>
    </div>`;
	}
	#cell(cell, width, height) {
		return b`<mc-pool-card
      class="cell"
      variant="deck"
      data-key=${`card:${cell.id}`}
      data-stop=${`card:${cell.id}`}
      data-card=${cell.cardId}
      style=${`width:${width}px;height:${height}px`}
      card-id=${cell.cardId}
      .picture=${cell.picture}
      .cost=${cell.cost}
      cost-color=${cell.costColor}
      .titleText=${cell.name}
      .caption=${cell.typeWord}
      .rules=${cell.rules}
      .copies=${cell.quantity}
      @mc-pressed=${(event) => {
			event.stopPropagation();
			this.#press(`card:${cell.id}`);
		}}
    ></mc-pool-card>`;
	}
	#section(section) {
		const { contentWidth, columns, cellHeight, gap } = this.model;
		if (section.kind === "note") return b`<div class="note">${section.text}</div>`;
		const head = b`<mc-section-header
      class="head"
      .label=${section.title}
      .size=${19}
      .rule=${true}
    ></mc-section-header>`;
		if (section.kind === "faces") return b`${head}
        <div class="faces">
          ${section.tiles.map((tile) => this.#face(tile, section.tileWidth, section.tileHeight, gap))}
        </div>`;
		const cellWidth = Math.floor((contentWidth - 8) / Math.max(1, columns)) - 8;
		return b`${head}
      <div class="cards">
        ${c(section.cells, (cell) => cell.id, (cell) => this.#cell(cell, cellWidth, cellHeight))}
      </div>`;
	}
	render() {
		const { sections, contentWidth } = this.model;
		return b`<div class="scroller" style=${`width:${contentWidth + 8}px`}>
      <div style=${`width:${contentWidth}px`}>
        ${sections.length === 0 ? b`<mc-empty-state .message=${""}></mc-empty-state>` : A}
        ${sections.map((section) => this.#section(section))}
      </div>
    </div>`;
	}
};
// ../ui/src/components/mc-card-sections/mc-card-sections.ts
if (!customElements.get("mc-card-sections")) customElements.define("mc-card-sections", McCardSections);
var McShelfRosterStyles = i$6`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
  }
  .scroller {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
  }
  /* A fluid roster (card width 0): the box sizes everything, in CSS. The tile is up to 300px wide and as tall as the box
     leaves after a shelf header, its gaps and the next shelf's lip, between 220px and 440px. */
  :host([fluid]) {
    container-type: size;
  }
  :host([fluid]) .scroller {
    right: 0;
  }
  :host([fluid]) .content {
    width: calc(100% - ${8}px);
  }
  :host([fluid]) mc-picture-card {
    width: min(300px, calc(100cqw - 40px));
    height: clamp(220px, calc(100cqh - ${78}px), 440px);
  }
  .shelf {
    padding-bottom: 20px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
    height: ${44}px;
  }
  .title {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .title mc-picture-tile {
    flex: none;
    width: 34px;
    height: 34px;
  }
  .title mc-section-header {
    flex: 1;
    min-width: 0;
    height: 100%;
  }
  .tap {
    position: absolute;
    inset: 0;
    appearance: none;
    background: none;
    border: 0;
    padding: 0;
    margin: 0;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
  }
  .all {
    appearance: none;
    background: none;
    border: 0;
    margin: 0;
    font-family: var(--mc-font-body);
    flex: none;
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 6px;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--mc-text-red);
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
  }
  .head[data-clipped] .chevrons,
  .head[data-clipped] .all {
    visibility: hidden;
  }
  .chevrons {
    display: none;
    flex: none;
    gap: 4px;
  }
  /* Real buttons: a keyboard reaches them and Enter or Space presses them. */
  .chevrons button {
    appearance: none;
    width: 44px;
    height: 44px;
    padding: 0;
    margin: 0;
    font: 800 24px var(--mc-font-body);
    line-height: 1;
    color: var(--mc-text-ink);
    background: var(--mc-fill-paper);
    border: 2.5px solid var(--mc-line-ink);
    border-radius: 0;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  @media (hover: hover) {
    .chevrons button:hover {
      color: var(--mc-text-paper);
      background: var(--mc-fill-ink);
    }
  }
  .tap:focus-visible:not([data-route-ring]),
  .all:focus-visible:not([data-route-ring]),
  .chevrons button:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -3px;
  }
  @media (pointer: fine) {
    .chevrons {
      display: flex;
    }
  }
  .chevrons.hinted {
    display: flex;
  }
  .chevrons .hint {
    display: flex;
    align-items: center;
    pointer-events: none;
  }
  mc-picture-card[data-dim] {
    opacity: 0.5;
  }
  .row {
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 4px 4px 4px 0;
  }
  .row::-webkit-scrollbar {
    display: none;
  }
  .row mc-picture-card,
  .grid mc-picture-card {
    flex: none;
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
    padding: 4px 0 20px;
  }
`;
// ../ui/src/components/mc-shelf-roster/McShelfRoster.ts
/**
* How far outside the box a tile may be and still load its picture, px: a tile loads when a finger's flick or a few
* arrow presses away, so the first screen fetches the pictures it shows and not every shelf's.
*/
var NEAR = "160px 320px";
/** The key a tile reports: its own, or `entry:<id>`. */
var keyOf$1 = (item) => item.key ?? `entry:${item.id}`;
/** A tile key as the id `pageShelf` reports: `entry:<id>` gives the id, any other key itself. */
var idOfKey = (key) => key.replace(/^entry:/, "");
/** A page of a row, as a share of its width. */
var PAGE = .85;
/**
* # Shelf roster
* The pack shelves of a pick-one screen (Scenario select): one shelf per pack, each a header (a pack cover, the title with
* its rule, the count, a fold chevron, "See all") over a row of `mc-picture-card`s that scrolls sideways under a finger, a
* wheel or the row's ‹ › buttons, the whole stack scrolling down inside. In `grid` mode the first shelf's tiles wrap as a
* grid with no header (a pack opened to see all of it).
*
* A tap on a tile raises `mc-activate` with `entry:<id>`, a hold or a right-click `mc-inspect` with the same key; the header
* raises `fold:<shelf>`, its "See all" `all:<shelf>`, the empty state's button `clear` (a swipe's lift raises none).
* A tile's picture is fetched once the tile is near the box (`IntersectionObserver`, `NEAR`), then kept; before that the tile
* shows its plain ground. `elementOf` finds each by key, `hoverFaces()` gives the pictures a hover popover wants, `pageShelf` scrolls a row by a page.
*
* @element mc-shelf-roster
* @prop model - What to draw (`ShelfRosterModel`).
* @fires mc-activate - `detail.key`.
* @fires mc-inspect - `detail.key`.
*/
var McShelfRoster = class extends i$3 {
	static styles = [ThemeStyles, McShelfRosterStyles];
	static properties = { model: { attribute: false } };
	/** The tiles that have been near the box: their pictures load (and stay loaded). */
	#near = /* @__PURE__ */ new Set();
	/** The tiles the observer is watching: dropped when a tile leaves the page, so filtering and folding never pile them up. */
	#watched = /* @__PURE__ */ new Set();
	#observer = null;
	/** Watches the headers: one cut by the box's edge hides its buttons, so a sliver of them never peeks in. */
	#headObserver = null;
	#heads = /* @__PURE__ */ new Set();
	/** Without an `IntersectionObserver` every tile loads at once. */
	#windowed = typeof IntersectionObserver !== "undefined";
	constructor() {
		super();
		this.model = {
			mode: "shelves",
			shelves: [],
			cardWidth: 280,
			cardHeight: 320,
			gap: 12,
			contentWidth: 0,
			previousLabel: "",
			nextLabel: "",
			emptyText: null,
			clearLabel: ""
		};
	}
	willUpdate() {
		this.toggleAttribute("fluid", this.model.cardWidth === 0);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#observer?.disconnect();
		this.#observer = null;
		this.#watched.clear();
		this.#headObserver?.disconnect();
		this.#headObserver = null;
		this.#heads.clear();
	}
	updated() {
		if (!this.#windowed) return;
		const root = this.scroller;
		if (!root) return;
		this.#observer ??= new IntersectionObserver((entries) => {
			let fresh = false;
			for (const entry of entries) {
				const id = entry.target.dataset.key;
				if (!entry.isIntersecting || id === void 0 || this.#near.has(id)) continue;
				this.#near.add(id);
				this.#observer?.unobserve(entry.target);
				this.#watched.delete(entry.target);
				fresh = true;
			}
			if (fresh) this.requestUpdate();
		}, {
			root,
			rootMargin: NEAR
		});
		this.#headObserver ??= new IntersectionObserver((entries) => {
			for (const entry of entries) {
				const clipped = entry.intersectionRatio < .99;
				entry.target.toggleAttribute("data-clipped", clipped);
			}
		}, {
			root,
			threshold: [.99, 1]
		});
		for (const head of this.#heads) {
			if (head.isConnected && this.renderRoot.contains(head)) continue;
			this.#headObserver.unobserve(head);
			this.#heads.delete(head);
		}
		for (const head of this.renderRoot.querySelectorAll(".head")) {
			if (this.#heads.has(head)) continue;
			this.#heads.add(head);
			this.#headObserver.observe(head);
		}
		for (const card of this.#watched) {
			if (card.isConnected && this.renderRoot.contains(card)) continue;
			this.#observer.unobserve(card);
			this.#watched.delete(card);
		}
		for (const card of this.renderRoot.querySelectorAll("mc-picture-card")) {
			if (this.#watched.has(card) || this.#near.has(card.dataset.key ?? "")) continue;
			this.#watched.add(card);
			this.#observer.observe(card);
		}
	}
	/** How many tiles are being watched now (tests: it must follow the tiles on the page, not grow). */
	get watchedCount() {
		return this.#watched.size;
	}
	/** The tile's picture, or its plain ground until the tile has been near the box. */
	#pictureOf(item) {
		return !this.#windowed || this.#near.has(keyOf$1(item)) ? item.picture : {
			...item.picture,
			src: null
		};
	}
	/** The element that scrolls down. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** The element that scrolls a shelf's row sideways. */
	rowOf(shelfId) {
		return this.renderRoot.querySelector(`[data-row="${CSS.escape(shelfId)}"]`);
	}
	/** The element drawn for a key: `entry:<id>`, `fold:<shelf>`, `all:<shelf>` or `clear`. */
	elementOf(key) {
		return this.renderRoot.querySelector(`[data-key="${CSS.escape(key)}"]`);
	}
	/** The tile pictures, with their cards: where a hover popover is wanted. */
	hoverFaces() {
		const faces = [];
		for (const item of this.renderRoot.querySelectorAll("mc-picture-card")) {
			const element = item.artElement;
			const cardId = item.dataset.card;
			if (element && cardId) faces.push({
				cardId,
				element
			});
		}
		return faces;
	}
	/** Whether the row can go that way now (it has more tiles to show on that side). */
	canPageShelf(shelfId, direction) {
		const row = this.rowOf(shelfId);
		if (!row) return false;
		return direction < 0 ? row.scrollLeft > 1 : row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
	}
	/** Scrolls a shelf's row by a page; the id of the first tile at its start afterwards, or null when it cannot go that way. */
	pageShelf(shelfId, direction) {
		const row = this.rowOf(shelfId);
		if (!row || !this.canPageShelf(shelfId, direction)) return null;
		row.scrollBy({
			left: direction * row.clientWidth * PAGE,
			behavior: "instant"
		});
		const edge = row.getBoundingClientRect().left;
		for (const tile of row.querySelectorAll("[data-key]")) if (tile.getBoundingClientRect().right > edge + 1) return idOfKey(tile.dataset.key ?? "") || null;
		return null;
	}
	/** Every row's sideways position and the vertical one, to hand back to `restoreScroll` on a later visit. */
	readScroll() {
		const rows = {};
		for (const row of this.renderRoot.querySelectorAll("[data-row]")) if (row.scrollLeft > 0) rows[row.dataset.row] = row.scrollLeft;
		return {
			top: this.scroller?.scrollTop ?? 0,
			rows
		};
	}
	restoreScroll(state) {
		const scroller = this.scroller;
		if (scroller) scroller.scrollTop = state.top;
		for (const [id, left] of Object.entries(state.rows)) {
			const row = this.rowOf(id);
			if (row) row.scrollLeft = left;
		}
	}
	/**
	* A button's native `click` from the keyboard (Enter or Space: `detail` 0) acts; one from a pointer does not, as the
	* tap (`shared/tap.ts`) already took it, and the lift that ends a swipe is no press.
	*/
	#keyboardClick(act) {
		return (event) => {
			if (event.detail === 0) act();
		};
	}
	#emit(name, key) {
		this.dispatchEvent(new CustomEvent(name, {
			detail: { key },
			bubbles: true,
			composed: true
		}));
	}
	#tile(item) {
		const { cardWidth, cardHeight, stops } = this.model;
		const key = keyOf$1(item);
		return b`<mc-picture-card
      data-key=${key}
      ?data-dim=${item.dim === true}
      data-card=${item.cardId}
      style=${cardWidth === 0 ? A : `width:${cardWidth}px;height:${cardHeight}px`}
      .picture=${this.#pictureOf(item)}
      .model=${item.card}
      ?selected=${item.selected}
      activate-key=${key}
      card-id=${item.cardId}
      .cardFace=${item.face}
      stop-key=${stops ? `${stops.entry}${item.id}` : ""}
      inspect-key=${item.inspect ? key : ""}
    ></mc-picture-card>`;
	}
	/** A trigger glyph beside a chevron: LT before the previous one, RT before the next. */
	#hint(hint, direction) {
		const specs = direction < 0 ? hint.previous : hint.next;
		if (!specs) return A;
		return b`<span class="hint" data-key=${`hint:${direction < 0 ? "prev" : "next"}`}
      ><mc-glyph .specs=${specs} .height=${hint.height} .openness=${1} ground="paper" ?still=${hint.still}></mc-glyph
    ></span>`;
	}
	#head(shelf) {
		const { previousLabel, nextLabel, hint } = this.model;
		const hinted = hint?.shelfId === shelf.id;
		const folds = shelf.open !== void 0;
		const key = folds ? `fold:${shelf.id}` : `all:${shelf.id}`;
		return b`<div class="head">
      <div class="title">
        ${shelf.cover ? b`<mc-picture-tile .picture=${shelf.cover} .frame=${1.5}></mc-picture-tile>` : A}
        <mc-section-header .label=${shelf.title} .count=${shelf.count} .open=${shelf.open}></mc-section-header>
        <button
          type="button"
          class="tap"
          data-key=${key}
          data-stop=${folds && this.model.stops ? `${this.model.stops.fold}${shelf.id}` : A}
          aria-label=${shelf.title}
          aria-expanded=${folds ? String(shelf.open) : A}
          ${tapped(() => this.#emit("mc-activate", key))}
          @click=${this.#keyboardClick(() => this.#emit("mc-activate", key))}
        ></button>
      </div>
      ${shelf.seeAll ? b`<button
              type="button"
              class="all"
              aria-label=${`${shelf.seeAll}: ${shelf.title}`}
              data-key=${`all:${shelf.id}`}
              ${tapped(() => this.#emit("mc-activate", `all:${shelf.id}`))}
              @click=${this.#keyboardClick(() => this.#emit("mc-activate", `all:${shelf.id}`))}
            >
              ${shelf.seeAll}
            </button>` : A}
      ${shelf.open === false ? A : b`<div class=${hinted ? "chevrons hinted" : "chevrons"}>
              ${[-1, 1].map((direction) => b`${hinted ? this.#hint(hint, direction) : A}<button
                      type="button"
                      data-key=${`chev:${shelf.id}:${direction < 0 ? "prev" : "next"}`}
                      aria-label=${`${direction < 0 ? previousLabel : nextLabel}: ${shelf.title}`}
                      ${tapped(() => this.pageShelf(shelf.id, direction))}
                      @click=${this.#keyboardClick(() => this.pageShelf(shelf.id, direction))}
                    >
                      ${direction < 0 ? "‹" : "›"}
                    </button>`)}
            </div>`}
    </div>`;
	}
	#shelf(shelf) {
		const { gap } = this.model;
		return b`<section class="shelf">
      ${this.#head(shelf)}
      ${shelf.open === false ? A : b`<div class="row" data-row=${shelf.id} style=${`gap:${gap}px`}>
              ${c(shelf.items, (item) => item.id, (item) => this.#tile(item))}
            </div>`}
    </section>`;
	}
	render() {
		const { mode, shelves, contentWidth, emptyText, clearLabel, gap } = this.model;
		let body;
		if (emptyText !== null) body = b`<mc-empty-state .message=${emptyText}></mc-empty-state> ${clearLabel ? b`<mc-button
                kind="quiet"
                data-key="clear"
                data-stop=${this.model.stops?.clear ?? A}
                .label=${clearLabel}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.#emit("mc-activate", "clear");
		}}
              ></mc-button>` : A}`;
		else if (mode === "grid") body = b`<div class="grid" style=${`gap:${gap}px`}>
        ${c(shelves[0]?.items ?? [], (item) => item.id, (item) => this.#tile(item))}
      </div>`;
		else body = c(shelves, (shelf) => shelf.id, (shelf) => this.#shelf(shelf));
		const fluid = contentWidth === 0;
		return b`<div class="scroller" style=${fluid ? A : `width:${contentWidth + 8}px`}>
      <div class="content" style=${fluid ? A : `width:${contentWidth}px`}>${body}</div>
    </div>`;
	}
};
// ../ui/src/components/mc-shelf-roster/mc-shelf-roster.ts
if (!customElements.get("mc-shelf-roster")) customElements.define("mc-shelf-roster", McShelfRoster);
// ../ui/src/components/mc-deck-details/mc-deck-details.styles.ts
var McDeckDetailsStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: var(--mc-fill-paper);
    box-shadow: inset 0 0 0 3px var(--mc-line-ink);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: 14px 8px 0 14px;
  }
  .art {
    display: block;
    width: 100%;
    aspect-ratio: 2 / 1;
    min-height: 110px;
    max-height: 200px;
    margin-bottom: 10px;
  }
  .art mc-picture-tile {
    height: 100%;
  }
  .title {
    font-size: 20px;
    font-weight: 800;
    line-height: 1.2;
    overflow-wrap: anywhere;
    padding-bottom: 2px;
  }
  .who,
  .counts {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-bottom: 2px;
  }
  .who {
    font-size: 14px;
    line-height: 1.2;
    opacity: 0.75;
  }
  .counts {
    font-size: var(--mc-small-12, 12px);
    line-height: 1.2;
    opacity: 0.75;
  }
  .status {
    font-size: var(--mc-small-12, 12px);
    font-weight: 700;
    line-height: 1.2;
    padding-bottom: 2px;
  }
  .missing {
    font-size: var(--mc-small-12, 12px);
    line-height: 1.2;
    opacity: 0.75;
    padding-bottom: 2px;
  }
  .gap {
    height: 10px;
  }
  mc-section-header {
    height: 16px;
  }
  mc-bar-chart {
    margin-bottom: 10px;
  }
  mc-stat-tiles {
    margin-bottom: -4px;
  }
  .end {
    height: 6px;
  }
  mc-action-bar {
    flex: none;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  mc-button[data-wide] {
    height: 52px;
  }
`;
// ../ui/src/components/mc-deck-details/McDeckDetails.ts
/**
* # Deck details
* One deck's panel: a framed body that scrolls (the hero's picture, its names and standing in words, a cost chart,
* boxed counts and the cards by group) over a footer of "Use this deck", "Edit deck" and "Close". Built from
* `mc-picture-tile`, `mc-section-header`, `mc-bar-chart`, `mc-stat-tiles`, `mc-line-list`, `mc-action-bar` and `mc-button`.
* Layout is CSS: the panel fills its parent, the body takes the height the footer leaves, the picture keeps a ratio and
* the counts wrap. The three buttons are focus stops (`panel:use`, `panel:edit`, `panel:close`) and raise `mc-activate`
* with the same key (a dimmed one still does, so the screen can say why). The hero picture and every card line raise the
* card hover and Inspect events (`watchCard`).
*
* @element mc-deck-details
* @fires mc-activate - `detail.key`.
*/
var McDeckDetails = class extends i$3 {
	static styles = [ThemeStyles, McDeckDetailsStyles];
	static properties = { model: { attribute: false } };
	#unwatch = null;
	constructor() {
		super();
		this.model = null;
	}
	/** The element that scrolls. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#unwatch?.();
		this.#unwatch = null;
	}
	updated() {
		fitTextWithin(this.renderRoot);
		const art = this.renderRoot.querySelector(".art");
		if (art && !this.#unwatch) this.#unwatch = watchCard(art, () => {
			const cardId = this.model?.cardId;
			return cardId ? {
				cardId,
				face: { kind: "hero" }
			} : null;
		});
	}
	#button(key, action, wide = false) {
		return b`<mc-button
      data-stop=${key}
      ?data-wide=${wide}
      kind=${action.look}
      .label=${action.label}
      ?disabled=${action.disabled !== void 0}
      ?pressable=${action.disabled !== void 0}
      .reason=${typeof action.disabled === "string" ? action.disabled : ""}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(new CustomEvent("mc-activate", {
				detail: { key },
				bubbles: true,
				composed: true
			}));
		}}
    ></mc-button>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="body scroller">
        <div class="art"><mc-picture-tile .picture=${m.picture}></mc-picture-tile></div>
        <div class="title">${m.title}</div>
        <div class="who" data-fit>${m.who}</div>
        <div class="counts" data-fit>${m.counts}</div>
        ${m.status ? b`<div class="status">${m.status}</div>` : A}
        ${m.missing ? b`<div class="missing">${m.missing}</div>` : A}
        <div class="gap"></div>
        <mc-section-header level="caption" .rule=${false} .label=${m.statsHeading}></mc-section-header>
        <mc-bar-chart .bars=${m.bars}></mc-bar-chart>
        <mc-stat-tiles .tiles=${m.tiles}></mc-stat-tiles>
        <div class="end"></div>
        <mc-section-header level="caption" .rule=${false} .label=${m.cardsHeading}></mc-section-header>
        <mc-line-list .groups=${m.groups}></mc-line-list>
        <div class="end"></div>
      </div>
      <mc-action-bar>
        ${this.#button("panel:use", m.use, true)} ${m.edit ? this.#button("panel:edit", m.edit) : A}
        ${this.#button("panel:close", m.close, m.edit === null)}
      </mc-action-bar>`;
	}
};
// ../ui/src/components/mc-deck-details/mc-deck-details.ts
if (!customElements.get("mc-deck-details")) customElements.define("mc-deck-details", McDeckDetails);
// ../ui/src/shared/press/McPress.ts
/**
* The base of every pressable control: a tap on it (never the lift that ends a swipe) raises `mc-pressed` with its
* `action`; `stop` names its focus stop (`data-stop`); a press-and-hold (or the route's Inspect) raises `holdAction`
* where an element has one.
*
* Every way in goes through the one activation path (`PressController`, `shared/press/activation.ts`): a pointer tap, the
* focus route's `element.click()` or a click an assistive technology dispatches (no pointer behind it), Enter or Space on
* the host itself when it has focus, and a hold. A disabled control refuses all of them; a hold's Inspect is refused too
* unless the owner sets `inspect-when-disabled` (a read-only control that may still be looked at). It takes no keyboard
* focus by Tab: the route owns the keys, and a focus that lands on it (a screen reader) reaches the route through
* `bindStopFocus` in the client. What it is to assistive technology (role, checked, pressed, disabled) is
* `semantics()`, applied by the controller after every update.
*/
var McPress = class extends i$3 {
	static properties = {
		stop: {
			type: String,
			reflect: true,
			attribute: "data-stop"
		},
		disabled: {
			type: Boolean,
			reflect: true
		},
		inspectWhenDisabled: {
			type: Boolean,
			reflect: true,
			attribute: "inspect-when-disabled"
		},
		action: { attribute: false },
		holdAction: { attribute: false }
	};
	/** The one activation path (a subclass reads it only to ask; it never binds its own listeners). */
	activation = new PressController(this, {
		enabled: () => !this.disabled,
		inspectWhenDisabled: () => this.inspectWhenDisabled,
		onPress: () => this.press(),
		onHold: () => this.inspect(),
		wantsHold: () => this.holdAction !== null && this.holdAction !== void 0,
		keyboard: true,
		semantics: () => {
			const own = this.semantics();
			return {
				...own,
				disabled: this.disabled || own.disabled === true
			};
		}
	});
	constructor() {
		super();
		this.stop = "";
		this.disabled = false;
		this.inspectWhenDisabled = false;
		this.action = null;
		this.holdAction = null;
	}
	/** What a tap raises; a control that is sometimes inert (a locked row) overrides it. */
	tapAction() {
		return this.action;
	}
	/** What this control is to assistive technology: a button by default; a check row says `checkbox` and its state. */
	semantics() {
		return { role: "button" };
	}
	#say(action, hold) {
		if (action === null || action === void 0) return;
		this.dispatchEvent(new CustomEvent(PRESS_EVENT, {
			detail: {
				action,
				hold
			},
			bubbles: true,
			composed: true
		}));
	}
	/** What a tap, the route's Enter or Enter / Space on the host does. A disabled control does nothing. */
	press() {
		if (!this.disabled) this.#say(this.tapAction(), false);
	}
	/** The route's Inspect, or a hold. A disabled control does nothing unless it is `inspect-when-disabled`. */
	inspect() {
		if (this.disabled && !this.inspectWhenDisabled) return;
		this.#say(this.holdAction, true);
	}
	connectedCallback() {
		super.connectedCallback();
		if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
		this.addEventListener("focus", this.#letGoOfPointerFocus);
	}
	/**
	* A touch or a click presses and stops there: the focus a tap leaves on a `tabindex=-1` control is let go at once, so
	* it draws no ring and moves no route. A key or a screen reader (`:focus-visible`) keeps its focus.
	*/
	#letGoOfPointerFocus = () => {
		try {
			if (!this.matches(":focus-visible")) this.blur();
		} catch {}
	};
	disconnectedCallback() {
		this.removeEventListener("focus", this.#letGoOfPointerFocus);
		super.disconnectedCallback();
	}
};
// ../ui/src/shared/press/McSelectable.ts
/**
* The one selectable-control primitive: a pressable control with a `label` and a `selected` state, reported to assistive
* technology as a toggle button (`aria-pressed`) from one place, so no variant invents its own selected semantics. The
* visual variants (a chip, a segment cell, a segment tile with a line of detail) are subclasses that only draw it:
* `McChip` (a box or words), `McSegmentCell` (a cell, or a tile with `detail`). The visual state still reflects
* `selected` for the stylesheet, but the state the screen reads is the one `semantics()` publishes.
*/
var McSelectable = class extends McPress {
	static properties = {
		...McPress.properties,
		label: { type: String },
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.selected = false;
	}
	semantics() {
		return {
			role: "button",
			pressed: this.selected
		};
	}
};
// ../ui/src/shared/press/press.styles.ts
/** The look the pressable controls share, from the panel layer's design tokens (dark mode follows the variables). */
var PressBaseStyles = i$6`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([data-stop]) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  /* A name in Bangers, shrunk by its owner's width rather than wrapped. */
  .name {
    font-family: var(--mc-font-display);
    letter-spacing: 2px;
    text-transform: uppercase;
    font-size: var(--name-size, 15px);
    line-height: 1.15;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The small capitals line: counts, labels. */
  .label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.7;
    line-height: 1.2;
  }
  .meta {
    font-size: 13px;
    line-height: 1.2;
    opacity: 0.8;
  }
`;
/** A white card: a thin ink outline, or a 4px Hero Red border when chosen. Never a fill (red is spent on Deal). */
var CardFrameStyles = i$6`
  .frame {
    background: var(--mc-fill-card);
    border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 70%, transparent);
    position: relative;
  }
  :host([selected]) .frame,
  .frame.selected {
    border: 4px solid var(--mc-fill-red);
  }
  :host([dim]) .inner {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
`;
// ../ui/src/components/mc-keyword-card/mc-keyword-card.styles.ts
var McKeywordCardStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	i$6`
    :host {
      min-width: 0;
      color: var(--mc-text-ink);
    }
    .card {
      height: 100%;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px 10px;
      background: var(--mc-fill-card);
      border: 2px solid var(--mc-line-ink);
    }
    .term {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 16px;
      line-height: 1.15;
      letter-spacing: 2px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .definition {
      margin: 0;
      flex: 1;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.4;
    }
    .tail {
      align-self: flex-start;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      opacity: 0.6;
      text-decoration: underline dotted;
    }
    /* A status: its own colour as the fill, with an ink frame inside, and paper words. */
    :host([tone="stunned"]) .card,
    :host([tone="confused"]) .card,
    :host([tone="tough"]) .card {
      color: var(--mc-text-paper);
      border-color: transparent;
      outline: 3px solid var(--mc-text-ink-on-hue);
      outline-offset: -5px;
    }
    :host([tone="stunned"]) .card {
      background: var(--mc-fill-stunned);
    }
    :host([tone="confused"]) .card {
      background: var(--mc-fill-confused);
    }
    :host([tone="tough"]) .card {
      background: var(--mc-fill-tough);
    }
    :host([tone="stunned"]) .tail,
    :host([tone="confused"]) .tail,
    :host([tone="tough"]) .tail {
      opacity: 0.9;
    }
  `
];
// ../ui/src/components/mc-keyword-card/McKeywordCard.ts
/**
* # Keyword card
* One bordered keyword or status card (the Rules reference pane, a card's Inspect): the term, its definition, and "On <card>." for the first
* card that carries it. A status (Stunned, Confused, Tough) is a filled card in its own colour with paper text, the term
* always the plain word, never colour alone. The card is the control: a tap opens Rules reference on this term. A mouse
* over the card's name raises the card hover (`watchCard`), and a hold on it Inspects the card.
*
* @element mc-keyword-card
* @prop keyword - The card (`KeywordCardInput`).
* @attr tone - plain | stunned | confused | tough (reflected from the keyword).
* @fires mc-pressed - `PressDetail`, with `{ type: "keyword", id }` as its action.
*/
var McKeywordCard = class extends McPress {
	static styles = McKeywordCardStyles;
	static properties = {
		...McPress.properties,
		keyword: { attribute: false },
		tone: {
			type: String,
			reflect: true
		}
	};
	#watched = null;
	#unwatch = null;
	constructor() {
		super();
		this.keyword = null;
		this.tone = "plain";
	}
	willUpdate(changed) {
		if (!changed.has("keyword")) return;
		const keyword = this.keyword;
		this.stop = keyword ? `keyword:${keyword.id}` : "";
		this.action = keyword ? {
			type: "keyword",
			id: keyword.id
		} : null;
		this.tone = keyword?.tone ?? "plain";
	}
	updated(changed) {
		super.updated(changed);
		const tail = this.renderRoot.querySelector(".tail");
		if (tail === this.#watched) return;
		this.#unwatch?.();
		this.#watched = tail;
		this.#unwatch = tail ? watchCard(tail, () => {
			const id = this.keyword?.tail?.cardId;
			return id ? { cardId: id } : null;
		}) : null;
	}
	disconnectedCallback() {
		this.#unwatch?.();
		this.#unwatch = null;
		this.#watched = null;
		super.disconnectedCallback();
	}
	render() {
		const keyword = this.keyword;
		if (!keyword) return A;
		return b`<div class="card">
      <h4 class="term">${keyword.term}</h4>
      <p class="definition">${keyword.definition}</p>
      ${keyword.tail ? b`<span class="tail">${keyword.tail.text}</span>` : A}
    </div>`;
	}
};
// ../ui/src/components/mc-keyword-card/mc-keyword-card.ts
if (!customElements.get("mc-keyword-card")) customElements.define("mc-keyword-card", McKeywordCard);
// ../ui/src/components/mc-log-line/mc-log-line.styles.ts
var McLogLineStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	i$6`
    :host {
      display: block;
      color: inherit;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tag {
      flex: none;
      width: 40px;
      font-family: var(--mc-font-mono);
      font-size: var(--mc-small-9, 9px);
      opacity: 0.6;
    }
    .words {
      flex: 1;
      min-width: 0;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .undo {
      flex: none;
      font-size: 14px;
    }

    /* The log look with no Undo target: a flat line. */
    :host([look="log"]) .row {
      align-items: flex-start;
      padding: 3px 0;
    }
    /* An Undo target: outlined, marked at its right edge, and a full touch target tall. */
    :host([look="log"][data-stop]) {
      min-height: 44px;
    }
    :host([look="log"][data-stop]) .row {
      align-items: center;
      min-height: 44px;
      padding: 2px 10px 2px 8px;
      outline: 1px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
      outline-offset: -1px;
    }

    /* The history look: a ruled line, the tag in a column with the words hanging beside it. */
    :host([look="history"]) {
      margin-bottom: 4px;
      padding-left: 9px;
      border-left: 3px solid currentColor;
      font-size: 12px;
      line-height: 1.4;
    }
    :host([look="history"]) .row {
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr);
      gap: 0;
      align-items: start;
    }
    :host([look="history"]) .tag {
      width: auto;
      padding-top: 2px;
      font-family: inherit;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    :host([look="history"]) .words {
      font-size: inherit;
      line-height: inherit;
      opacity: 0.85;
    }
  `
];
// ../ui/src/components/mc-log-line/McLogLine.ts
/**
* # Log line
* One line of a log: a tag column (a beat such as "R3.2", or a round such as "2.04") and the words hanging beside it.
*
* - **log** (default): the pause log moment. With an Undo target (`action`, and its `stop`) it is outlined, marked ↶ at
*   its right edge, a full touch target tall, and a tap (never the lift that ends a swipe) or the route Enter raises
*   `mc-pressed` with the `action`. With none it is a flat line.
* - **history**: a ruled line of a card history (Inspect): the tag in a narrow column, the words in the body size.
*   `role="listitem"`, so its owner `role="list"` reads as a list.
*
* It is not `mc-game-log`, the table docked log panel (voice rules, status chips, follows the newest line). Every word
* is passed in, already translated.
*
* @element mc-log-line
* @attr tag - The beat or round, left.
* @attr text - The words.
* @attr look - log (default) | history.
* @attr data-stop - The Undo target focus stop key (log look); null (the default) reflects no attribute: no target.
* @prop action - What a tap on an Undo target raises (null: none).
* @fires mc-pressed - `PressDetail`, with the `action`, from a line with an Undo target.
*/
var McLogLine = class extends i$3 {
	static styles = McLogLineStyles;
	static properties = {
		tag: { type: String },
		text: { type: String },
		look: {
			type: String,
			reflect: true
		},
		stop: {
			type: String,
			reflect: true,
			attribute: "data-stop"
		},
		action: { attribute: false }
	};
	#untap = null;
	constructor() {
		super();
		this.tag = "";
		this.text = "";
		this.look = "log";
		this.stop = null;
		this.action = null;
	}
	/** Whether a tap does anything: an Undo target has an action. */
	get undoable() {
		return this.look === "log" && this.action !== null && this.action !== void 0;
	}
	/** The route Enter (or a tap): raises the Undo target action. */
	press() {
		if (!this.undoable) return;
		this.dispatchEvent(new CustomEvent(PRESS_EVENT, {
			detail: {
				action: this.action,
				hold: false
			},
			bubbles: true,
			composed: true
		}));
	}
	/** `element.click()` (what the focus route does to a stop) presses it, as a tap does. */
	click() {
		this.press();
	}
	connectedCallback() {
		super.connectedCallback();
		this.#untap = onTap(this, () => this.press(), { enabled: () => this.undoable });
	}
	disconnectedCallback() {
		this.#untap?.();
		this.#untap = null;
		super.disconnectedCallback();
	}
	willUpdate(changed) {
		if (changed.has("action") && !this.undoable) this.stop = null;
	}
	updated() {
		if (this.look === "history") this.setAttribute("role", "listitem");
		else if (this.undoable) this.setAttribute("role", "button");
		else this.removeAttribute("role");
		if (this.undoable) {
			if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
		} else this.removeAttribute("tabindex");
	}
	render() {
		return b`<div class="row">
      <span class="tag">${this.tag}</span>
      <span class="words">${this.text}</span>
      ${this.undoable ? b`<span class="undo" aria-hidden="true">↶</span>` : A}
    </div>`;
	}
};
// ../ui/src/components/mc-log-line/mc-log-line.ts
if (!customElements.get("mc-log-line")) customElements.define("mc-log-line", McLogLine);
// ../ui/src/components/controls/mc-chip/mc-chip.styles.ts
var McChipStyles = [PressBaseStyles, i$6`
    :host {
      min-width: 0;
      min-height: var(--chip-height, 44px);
    }
    .box {
      height: 100%;
      min-height: inherit;
      display: grid;
      place-items: center;
      /* An inside glyph slides the word over: half the shift each side. */
      padding: 0 var(--chip-pad, 4px) 0 calc(var(--chip-pad, 4px) + 2 * var(--mc-label-shift, 0px));
      background: var(--chip-fill, var(--mc-fill-card));
      color: var(--chip-color, inherit);
      border: 2px var(--chip-border, solid) var(--chip-line, var(--mc-line-ink));
      font-family: var(--chip-font, var(--mc-font-display));
      font-weight: var(--chip-weight, 400);
      letter-spacing: var(--chip-tracking, 2px);
      text-transform: uppercase;
      font-size: var(--chip-size, 20px);
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    :host([selected]) .box {
      background: var(--chip-on-fill, var(--mc-fill-ink));
      color: var(--chip-on-color, var(--mc-text-paper));
    }
    :host([disabled]) .box {
      opacity: var(--mc-disabled-alpha, 0.5);
      border-color: color-mix(in srgb, var(--mc-line-ink) 40%, transparent);
    }
    :host([link]) {
      min-height: 0;
    }
    :host([link]) .box {
      border: 0;
      background: none;
      font-family: var(--mc-font-body);
      font-size: var(--mc-small-10, 10px);
      font-weight: 700;
      letter-spacing: 0.14em;
      padding: 2px 0;
      place-items: start;
    }
  `];
// ../ui/src/components/controls/mc-chip/McChip.ts
/**
* # Chip
* A chip or segment: ink fill with paper words when chosen, paper with ink words otherwise (the state is the fill and
* the words, never colour alone); dimmed and inert when it cannot be pressed (a stepper at its end). A tap raises
* `mc-pressed` with its `action`. `link` draws it as words only ("Cards ▸").
*
* @element mc-chip
* @attr label - Its words, already translated.
* @attr selected - Chosen.
* @attr link - Words only, no box.
* @attr disabled - Dimmed; a press does nothing.
* @attr data-stop - Its focus stop's key.
* @cssprop --chip-fill - The box fill; --chip-color the words; --chip-line the border (a red Deal chip, an ink Reroll); --chip-pad the side padding; --chip-on-fill and --chip-on-color the chosen state (ink and paper); --chip-font, --chip-weight and --chip-tracking the lettering (Bangers, 2px by default: a small bold label sets the body font and a tighter tracking).
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
*/
var McChip = class extends McSelectable {
	static styles = [McChipStyles];
	static properties = {
		...McSelectable.properties,
		link: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.link = false;
	}
	/** A link chip is words that go somewhere, not a toggle: no pressed state. */
	semantics() {
		return this.link ? { role: "button" } : super.semantics();
	}
	render() {
		return b`<div class="box">${this.label}</div>`;
	}
};
// ../ui/src/components/controls/mc-chip/mc-chip.ts
if (!customElements.get("mc-chip")) customElements.define("mc-chip", McChip);
// ../ui/src/components/mc-answer-row/mc-answer-row.styles.ts
/**
* Three looks over one structure: a head (the picture and the words), a note, and the answers. The plain look is a flex
* column with a 6px gap; the boxed look is a framed block; the card look adds the picture beside the words.
*/
var McAnswerRowStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 10px;
  }
  .head {
    display: flex;
    gap: 10px;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .heading {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .detail {
    font-size: 12px;
    line-height: 1.3;
    opacity: 0.8;
  }
  .note {
    margin: 0;
    font-size: 12px;
    opacity: 0.8;
  }
  .answers {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  mc-chip {
    --chip-size: 13px;
    min-height: 44px;
  }
  mc-chip.alert {
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
  }

  /* The boxed look: a parchment card, the line over what has been answered, the answers side by side. */
  :host([look="boxed"]) {
    display: block;
    padding: 10px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  :host([look="boxed"]) .words {
    display: block;
  }
  :host([look="boxed"]) .heading {
    font-size: 15px;
  }
  :host([look="boxed"]) .detail {
    margin: 4px 0 8px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.25;
    opacity: 0.75;
  }
  :host([look="boxed"]) .detail[data-tone="done"] {
    opacity: 1;
    color: var(--mc-text-heal);
  }
  :host([look="boxed"]) .answers {
    flex-direction: row;
    gap: 8px;
  }
  :host([look="boxed"]) mc-chip {
    --chip-pad: 6px;
    flex: 1 1 0;
  }

  /* The card look: the picture at the left of the words, the chosen chip red. */
  :host([look="card"]) {
    padding-bottom: 8px;
  }
  .art {
    flex: none;
    width: 56px;
    height: 78px;
  }
  .art mc-picture-tile {
    height: 100%;
  }
  :host([look="card"]) .words {
    display: block;
    padding-top: 2px;
  }
  :host([look="card"]) .heading {
    font-size: 15px;
    line-height: 1.2;
  }
  :host([look="card"]) .detail {
    margin-top: 2px;
    opacity: 0.85;
  }
  :host([look="card"]) mc-chip {
    --chip-on-fill: var(--mc-fill-red);
  }
`;
// ../ui/src/components/mc-answer-row/McAnswerRow.ts
/** The card's front, for the card popover. */
var FRONT = { kind: "front" };
/**
* # Answer row
* A block of words with the chips that answer it: a bold heading, a line under it, an optional note, and a row or column
* of chips (`mc-chip`). A tap on a chip raises `mc-pressed` with the `action` its model gave (the screen relay turns it
* into its own event); the state of a chip is its words and fill, never colour alone.
*
* - **plain** (default): no frame. A table of a pod: its status, its info line and a Watch or Drop table button stacked.
* - **boxed**: a parchment card with an ink frame. A name clash: the line saying which card and why, what has been
*   answered so far in words (`tone="done"` is ticked green), and the answers side by side, equal width.
* - **card**: a card picture (`picture`, 56x78) beside the heading and detail, the `note` under it, the chips stacked.
*   With a `cardId` a mouse over the picture opens the card popover and a hold inspects (the tile's `card-id`).
*
* Every word is passed in, already translated. Needs nothing else defined.
*
* @element mc-answer-row
* @attr heading - The bold first line.
* @attr detail - The line under it.
* @attr tone - pending (default) | done: the detail reports an answer given (boxed look).
* @attr note - A line between the words and the chips (the card look: why no hero can).
* @attr look - plain (default) | boxed | card.
* @attr card-id - The card the picture stands for (card look).
* @prop picture - The picture (`PictureSource`, card look).
* @prop answers - The chips (`McAnswerChip`).
* @fires mc-pressed - `PressDetail`, from a chip, with its `action`.
* @fires mc-card-hover - See `watchCard`.
* @fires mc-card-hover-end - See `watchCard`.
* @fires mc-card-inspect - See `watchCard`.
* @cssprop --chip-size - The chips' lettering (13px).
*/
var McAnswerRow = class extends i$3 {
	static styles = [ThemeStyles, McAnswerRowStyles];
	static properties = {
		heading: { type: String },
		detail: { type: String },
		tone: {
			type: String,
			reflect: true
		},
		note: { type: String },
		look: {
			type: String,
			reflect: true
		},
		picture: { attribute: false },
		cardId: {
			type: String,
			attribute: "card-id"
		},
		answers: { attribute: false }
	};
	constructor() {
		super();
		this.heading = "";
		this.detail = "";
		this.tone = "pending";
		this.note = "";
		this.look = "plain";
		this.picture = null;
		this.cardId = "";
		this.answers = [];
	}
	render() {
		return b`<div class="head">
        ${this.picture ? b`<div class="art">
                <mc-picture-tile .picture=${this.picture} .cardId=${this.cardId} .cardFace=${FRONT}></mc-picture-tile>
              </div>` : A}
        <div class="words">
          <div class="heading">${this.heading}</div>
          ${this.detail ? b`<div class="detail" data-tone=${this.tone}>${this.detail}</div>` : A}
        </div>
      </div>
      ${this.note ? b`<p class="note">${this.note}</p>` : A}
      ${this.answers.length > 0 ? b`<div class="answers">
              ${c(this.answers, (chip) => chip.stop, (chip) => b`<mc-chip
                    class=${chip.tone ?? A}
                    data-stop=${chip.stop}
                    .label=${chip.label}
                    ?selected=${chip.selected === true}
                    ?disabled=${chip.disabled === true}
                    .action=${chip.action}
                  ></mc-chip>`)}
            </div>` : A}`;
	}
};
// ../ui/src/components/mc-answer-row/mc-answer-row.ts
if (!customElements.get("mc-answer-row")) customElements.define("mc-answer-row", McAnswerRow);
// ../ui/src/components/mc-windowed-list/mc-windowed-list.styles.ts
var McWindowedListStyles = i$6`
  :host {
    display: block;
    position: relative;
    overflow-x: clip;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: color-mix(in srgb, var(--mc-line-ink) 60%, transparent)
      color-mix(in srgb, var(--mc-line-ink) 12%, transparent);
    min-height: 0;
  }
  .space {
    position: relative;
    width: 100%;
  }
  .cell {
    position: absolute;
    display: grid;
    /* The width of one column; the percentages are of the list's width. */
    width: calc((100% - (var(--columns, 1) - 1) * var(--column-gap, 0px)) / var(--columns, 1));
    left: calc(
      var(--col, 0) *
        (((100% - (var(--columns, 1) - 1) * var(--column-gap, 0px)) / var(--columns, 1)) + var(--column-gap, 0px))
    );
  }
  .cell > * {
    min-width: 0;
    min-height: 0;
  }
`;
/** The largest scroll offset a list of `rowCount` rows can have (what the browser clamps `scrollTop` to). */
function clampScroll(rowHeight, rowCount, viewHeight, scrollTop) {
	return Math.max(0, Math.min(scrollTop, rowCount * rowHeight - viewHeight));
}
/**
* The rows to build for a scroll offset: `[start, end)`, or an empty window with nothing to show. A scroll that leaves
* both ends where they were needs no new rows.
*/
function windowOf(rowHeight, rowCount, viewHeight, scrollTop, overscan = 2) {
	if (rowHeight <= 0 || rowCount <= 0) return {
		start: 0,
		end: 0
	};
	const top = clampScroll(rowHeight, rowCount, viewHeight, scrollTop);
	return {
		start: Math.max(0, Math.floor(top / rowHeight) - overscan),
		end: Math.min(rowCount, Math.ceil((top + viewHeight) / rowHeight) + overscan)
	};
}
/**
* # Windowed list
* A native scroller as tall as every row, of which only the rows near the viewport are built, so a list of thousands of
* items costs what a screen of them does. Rows are `columns` items wide (a grid of cards) or one (a list). `renderItem`
* draws one item and is asked only for the items in the window. The list scrolls natively: a swipe over it presses
* nothing, since its items take presses through `onTap`.
*
* The list owns the one measurement of itself: its own resize observer, attached for as long as it is in the page, so a
* parent that swaps it for a placeholder and back, or detaches and reattaches it, never has a stale observer to
* reconcile. `mc-size` tells the parent the list's width and height (a parent that lays items out by width, such as a grid
* whose columns follow it, listens to that instead of observing the list again).
*
* `renderItem` is asked again whenever `version` changes, and whenever the window moves: a parent whose items read its own
* state (a model replaced with the same count, art loaded, a language switched) bumps `version` (any value; a new object
* is enough). Without it the list would keep the items it built until a scroll or resize rebuilt them.
*
* `itemKey(index)` names an item by what it is (a card id), not where it sits. Every built item is one keyed child of the
* list, placed by its own row and column, so a card keeps its element wherever it moves (the same row, another row after a
* resize changes the column count, a reorder): a press that began on a card ends on that card. Without `itemKey` an item
* is keyed by its index. Keys must be unique among the items.
*
* Every item keeps its place in the layout whether or not it is built, so `rectOfIndex` can say where any item is (a
* focus stop for a card that is scrolled away) and `scrollToIndex` brings it into view.
*
* @element mc-windowed-list
* @attr count - How many items.
* @attr row-height - One row's height in px (items in the same row share it).
* @attr columns - Items per row (1).
* @attr column-gap - The gap between items of a row, px.
* @attr row-gap - The empty space under each row, px, inside `row-height` (a row's items are `row-height - row-gap` tall;
*   rows are `row-height` apart).
* @prop renderItem - `(index) => TemplateResult`.
* @prop itemKey - `(index) => key`: an item's identity (its index when unset).
* @prop version - Any value; a changed one draws every built item again.
* @fires mc-size - `SizeDetail`: the list's width or height changed (also once when it first measures).
* @fires mc-window - `WindowDetail`: the rows built changed.
*/
var McWindowedList = class extends i$3 {
	static styles = [McWindowedListStyles];
	static properties = {
		count: { type: Number },
		rowHeight: {
			type: Number,
			attribute: "row-height"
		},
		columns: { type: Number },
		columnGap: {
			type: Number,
			attribute: "column-gap"
		},
		rowGap: {
			type: Number,
			attribute: "row-gap"
		},
		renderItem: { attribute: false },
		itemKey: { attribute: false },
		version: { attribute: false },
		scrolled: { state: true },
		viewHeight: { state: true },
		viewWidth: { state: true }
	};
	#resize = null;
	#told = "";
	#toldSize = "";
	constructor() {
		super();
		this.count = 0;
		this.rowHeight = 0;
		this.columns = 1;
		this.columnGap = 0;
		this.rowGap = 0;
		this.renderItem = null;
		this.itemKey = null;
		this.version = void 0;
		this.scrolled = 0;
		this.viewHeight = 0;
		this.viewWidth = 0;
	}
	/** How many rows the items fill. */
	get rows() {
		return Math.ceil(this.count / Math.max(1, this.columns));
	}
	/** The rows built now. */
	get window() {
		return windowOf(this.rowHeight, this.rows, this.viewHeight, this.scrolled);
	}
	connectedCallback() {
		super.connectedCallback();
		this.addEventListener("scroll", this.#onScroll, { passive: true });
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => this.#measure());
			this.#resize.observe(this);
		}
		this.#measure();
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.removeEventListener("scroll", this.#onScroll);
		this.#resize?.disconnect();
		this.#resize = null;
	}
	#measure() {
		this.viewHeight = this.clientHeight;
		this.viewWidth = this.clientWidth;
	}
	#onScroll = () => {
		this.scrolled = this.scrollTop;
	};
	willUpdate() {
		if (this.rowHeight <= 0) return;
		const limit = clampScroll(this.rowHeight, this.rows, this.viewHeight, this.scrolled);
		if (limit !== this.scrolled) this.scrolled = limit;
	}
	/** Back to the top (a new search or filter). */
	resetScroll() {
		this.scrollTop = 0;
		this.scrolled = 0;
	}
	/** Where item `index` is on screen now, in viewport px, whether or not it is built. */
	rectOfIndex(index) {
		const box = this.getBoundingClientRect();
		const columns = Math.max(1, this.columns);
		const row = Math.floor(index / columns);
		const column = index % columns;
		const cell = (Math.max(1, this.clientWidth) - (columns - 1) * this.columnGap) / columns;
		return {
			x: box.x + column * (cell + this.columnGap),
			y: box.y + row * this.rowHeight - this.scrollTop,
			width: cell,
			height: Math.max(0, this.rowHeight - this.rowGap)
		};
	}
	/** Scrolls so item `index` is wholly in view. */
	scrollToIndex(index) {
		const top = Math.floor(index / Math.max(1, this.columns)) * this.rowHeight;
		if (top < this.scrollTop) this.scrollTop = top;
		else if (top + this.rowHeight > this.scrollTop + this.clientHeight) this.scrollTop = top + this.rowHeight - this.clientHeight;
	}
	updated() {
		const size = `${this.viewWidth}x${this.viewHeight}`;
		if (size !== this.#toldSize) {
			this.#toldSize = size;
			this.dispatchEvent(new CustomEvent("mc-size", {
				detail: {
					width: this.viewWidth,
					height: this.viewHeight
				},
				bubbles: true,
				composed: true
			}));
		}
		const { start, end } = this.window;
		const key = `${start}-${end}-${this.rows}`;
		if (key === this.#told) return;
		this.#told = key;
		this.dispatchEvent(new CustomEvent("mc-window", {
			detail: {
				start,
				end
			},
			bubbles: true,
			composed: true
		}));
	}
	render() {
		const render = this.renderItem;
		const key = this.itemKey;
		if (!render || this.rowHeight <= 0 || this.count <= 0) return A;
		const { start, end } = this.window;
		const columns = Math.max(1, this.columns);
		const first = start * columns;
		const last = Math.min(this.count, end * columns);
		const indices = Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i);
		const height = `${Math.max(0, this.rowHeight - this.rowGap)}px`;
		return b`<div
      class="space"
      style=${o({
			height: `${this.rows * this.rowHeight}px`,
			"--columns": String(columns),
			"--column-gap": `${this.columnGap}px`
		})}
    >
      ${c(indices, (index) => key ? key(index) : index, (index) => b`<div
            class="cell"
            style=${o({
			top: `${Math.floor(index / columns) * this.rowHeight}px`,
			height,
			"--col": String(index % columns)
		})}
          >
            ${render(index)}
          </div>`)}
    </div>`;
	}
};
// ../ui/src/components/mc-windowed-list/mc-windowed-list.ts
if (!customElements.get("mc-windowed-list")) customElements.define("mc-windowed-list", McWindowedList);
// ../ui/src/components/mc-measured-list/mc-measured-list.styles.ts
/** The scrolling and the windowing are `mc-windowed-list`'s: this only gives it the host's height. */
var McMeasuredListStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-height: 0;
  }
  mc-windowed-list {
    flex: 1 1 auto;
    min-height: 0;
  }
`;
/**
* # Measured list
* The one measured, virtualized, keyed list of items that a pool of cards (the deck builder's, the Decks screen's) is made
* of: `mc-windowed-list` for the scrolling and the windowing, plus the measuring a grid of cards needs on top of it. The
* list measures its own width (`mc-size`), asks `layout(width)` how that width splits into columns and a row height, and
* draws only the items near the viewport. A screen that shows a pool is a thin consumer of this: it says how a width becomes
* a layout, what an item looks like and what names it, and nothing else.
*
* - **Identity.** An item's `key` names it by what it is (a card id). A search, a reorder or a column count that moves
*   cards under a press keeps each card's own control, so a press that began on a card ends on that card.
* - **Filtering while scrolled.** A list that shrinks under a deep scroll keeps a valid window (the windowed list clamps it).
*   `topKey` scrolls back to the top when it changes (a new search, filter or deck).
* - **Offscreen focus.** Every item keeps its place whether or not it is built: `rectOfIndex` says where item `index` is on
*   screen (a focus stop for a card scrolled away) and `scrollToIndex` brings it into view.
* - **Redraw.** Items read their owner's state when drawn; bump `version` (any value) when that state changes.
*
* @element mc-measured-list
* @prop count - How many items.
* @prop layout - `(width) => MeasuredLayout`: columns, row height, gaps and the CSS variables the items read.
* @prop itemAt - `(index) => { key, template }`: the item, asked only for the items in the window (once per draw).
* @prop version - Any value; a changed one draws every built item again.
* @prop topKey - A changed value scrolls to the top.
* @prop fallbackWidth - The width the layout is asked for before the first measure (640).
* @fires mc-size - From the list: its width or height changed.
* @fires mc-window - From the list: the rows built changed.
*/
var McMeasuredList = class extends i$3 {
	static styles = [McMeasuredListStyles];
	static properties = {
		count: { type: Number },
		layout: { attribute: false },
		itemAt: { attribute: false },
		version: { attribute: false },
		topKey: { attribute: false },
		fallbackWidth: {
			type: Number,
			attribute: "fallback-width"
		},
		width: { state: true }
	};
	#seenTop = void 0;
	/**
	* The items asked for since this list last drew, for the rows the list builds now: a card is asked for once, for its key
	* and for its look. It is pruned as the window moves (`mc-window`), so it holds the window and its overscan, never every
	* card a long scroll has passed.
	*/
	#drawn = /* @__PURE__ */ new Map();
	constructor() {
		super();
		this.count = 0;
		this.layout = null;
		this.itemAt = null;
		this.version = void 0;
		this.topKey = void 0;
		this.fallbackWidth = 640;
		this.width = 0;
	}
	/** The windowed list: the native scroller (what the pad's stick and paging move). */
	get scroller() {
		return this.renderRoot.querySelector("mc-windowed-list");
	}
	/** The layout now: measured once the list has a width, a stand-in for the first frame. */
	get measures() {
		return this.layout ? this.layout(this.width > 0 ? this.width : this.fallbackWidth) : null;
	}
	/** The layout of the measured width, or null until the list has measured itself. */
	get geometry() {
		return this.width > 0 ? this.measures : null;
	}
	/** Where item `index` is on screen now, in viewport px, whether or not it is built; null with nothing drawn. */
	rectOfIndex(index) {
		return this.scroller?.rectOfIndex(index) ?? null;
	}
	/** Scrolls so item `index` is wholly in view (nothing until the list has measured itself). */
	scrollToIndex(index) {
		if (this.width > 0) this.scroller?.scrollToIndex(index);
	}
	/** Back to the top. */
	resetScroll() {
		this.scroller?.resetScroll();
	}
	/** How many items the cache holds (the window and its overscan at most). */
	get cachedItems() {
		return this.#drawn.size;
	}
	/** The window moved: forget the items outside the rows it builds. */
	#windowed = (event) => {
		const columns = Math.max(1, this.scroller?.columns ?? 1);
		const first = event.detail.start * columns;
		const last = event.detail.end * columns;
		for (const index of this.#drawn.keys()) if (index < first || index >= last) this.#drawn.delete(index);
	};
	#sized = (event) => {
		this.width = event.detail.width;
	};
	#item(index) {
		let item = this.#drawn.get(index);
		if (!item) {
			item = this.itemAt(index);
			this.#drawn.set(index, item);
		}
		return item;
	}
	#keyOf = (index) => this.#item(index).key;
	#templateOf = (index) => this.#item(index).template;
	willUpdate() {
		this.#drawn.clear();
	}
	updated(changed) {
		if (changed.has("topKey") && this.topKey !== this.#seenTop) {
			const first = this.#seenTop === void 0;
			this.#seenTop = this.topKey;
			if (!first) this.resetScroll();
		}
	}
	render() {
		const measures = this.measures;
		if (!measures || !this.itemAt || this.count <= 0) return A;
		return b`<mc-windowed-list
      style=${o({ ...measures.vars })}
      .count=${this.count}
      .rowHeight=${measures.rowHeight}
      .rowGap=${measures.rowGap ?? 0}
      .columns=${measures.columns}
      .columnGap=${measures.columnGap ?? 0}
      .renderItem=${this.#templateOf}
      .itemKey=${this.#keyOf}
      .version=${[
			this.version,
			this.itemAt,
			this.count,
			this.layout
		]}
      @mc-size=${this.#sized}
      @mc-window=${this.#windowed}
    ></mc-windowed-list>`;
	}
};
// ../ui/src/components/mc-measured-list/mc-measured-list.ts
if (!customElements.get("mc-measured-list")) customElements.define("mc-measured-list", McMeasuredList);
// ../ui/src/components/controls/mc-icon-button/mc-icon-button.styles.ts
/** The chrome button of the table's top bar: ink with a paper rim; paper with an ink picture while hovered or lit. */
var McIconButtonStyles = [PressBaseStyles, i$6`
    :host {
      position: relative;
      display: block;
      width: var(--icon-button-width, var(--icon-button-size, 44px));
      height: var(--icon-button-size, 44px);
      --ib-fill: var(--mc-fill-ink);
      --ib-ink: var(--mc-text-paper);
    }
    .box {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 0 4px;
      background: var(--ib-fill);
      color: var(--ib-ink);
      outline: 2px solid var(--mc-line-paper);
      outline-offset: -2px;
    }
    svg {
      flex: none;
      width: var(--icon-size, 20px);
      height: var(--icon-size, 20px);
      overflow: visible;
    }
    .label {
      flex: none;
      font-weight: 800;
      font-size: var(--mc-small-11, 11px);
      letter-spacing: 1.2px;
      line-height: 1;
    }
    :host([lit]) {
      --ib-fill: var(--mc-fill-paper);
      --ib-ink: var(--mc-text-ink);
    }
    @media (hover: hover) {
      :host(:hover) {
        --ib-fill: var(--mc-fill-paper);
        --ib-ink: var(--mc-text-ink);
      }
    }
    .badge {
      position: absolute;
      right: -6px;
      top: -6px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 4px;
      border-radius: 9px;
      background: var(--mc-fill-red);
      outline: 2px solid var(--mc-line-paper);
      outline-offset: -1px;
      color: var(--mc-text-paper);
      font-weight: 800;
      font-size: 11px;
      line-height: 1;
      z-index: 3;
    }
    mc-glyph {
      position: absolute;
      left: 50%;
      top: calc(100% + 6px);
      transform: translateX(-50%);
      pointer-events: none;
      z-index: 6;
    }
  `];
// ../ui/src/components/controls/mc-icon-button/McIconButton.ts
var ICONS = {
	globe: w`<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.5" ry="9"/><path d="M3 12h18M12 3v18"/></g>`,
	bug: w`<g fill="currentColor" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="14" rx="4.6" ry="6.2"/><circle cx="12" cy="6.5" r="2.4"/><path fill="none" d="M10.6 4.6 8.6 2.4M13.4 4.6l2-2.2M7.4 12H3.6M7.6 15 4 16.6M7.8 18l-3 2.4M16.6 12h3.8M16.4 15l3.6 1.6M16.2 18l3 2.4"/><path fill="none" stroke="var(--ib-fill)" d="M12 10.5V20"/></g>`,
	note: w`<g fill="currentColor"><ellipse cx="7" cy="18" rx="3.5" ry="2.6"/><ellipse cx="17" cy="16" rx="3.5" ry="2.6"/><path d="M9.6 17V6.2L19.4 4v12h-2V7.6l-5.8 1.2V17z"/></g>`,
	moon: w`<path fill="currentColor" d="M20.5 14.2A9 9 0 1 1 9.8 3.5a7.2 7.2 0 0 0 10.7 10.7z"/>`,
	sun: w`<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></g>`,
	store: w`<g fill="currentColor" stroke="currentColor" stroke-width="1.6"><path d="M3 3h18v6H3z"/><path fill="var(--ib-fill)" d="M7.5 3h3v6h-3zM13.5 3h3v6h-3z"/><path fill="none" d="M5 9v12h14V9"/><path d="M10 21v-6h4v6z"/></g>`,
	discord: w`<g fill="currentColor"><path d="M3 12C3 7 6 4 12 4s9 3 9 8v4c0 1-.6 2-1.6 2H4.6C3.6 18 3 17 3 16z"/><rect x="5" y="16" width="4" height="5"/><rect x="15" y="16" width="4" height="5"/><ellipse cx="8.8" cy="12.6" rx="1.7" ry="2.4" fill="var(--ib-fill)"/><ellipse cx="15.2" cy="12.6" rx="1.7" ry="2.4" fill="var(--ib-fill)"/></g>`
};
/**
* # Icon button
* A square (or, with a short `label`, a little wider) chrome button: a picture on ink with a paper rim, paper while a
* mouse rests on it or the thing it opens is open (`lit`). A tap raises `mc-pressed` with its `action`; the focus route
* presses it through `click()`. The key or pad `glyph` hangs under it while it has focus. Size comes from
* `--icon-button-size` (and `--icon-button-width` for a wide one).
*
* @element mc-icon-button
* @attr icon - The picture.
* @attr label - Short words beside it.
* @attr name - Assistive text and tooltip.
* @attr lit - Drawn as hovered.
* @attr badge - A count hung on the top right corner ("3").
* @prop glyph - The hung press glyph.
* @fires mc-pressed - `PressDetail`.
*/
var McIconButton = class extends McPress {
	static styles = McIconButtonStyles;
	static properties = {
		...McPress.properties,
		icon: {
			type: String,
			reflect: true
		},
		label: { type: String },
		name: { type: String },
		lit: {
			type: Boolean,
			reflect: true
		},
		badge: { type: String },
		glyph: { attribute: false }
	};
	constructor() {
		super();
		this.icon = "globe";
		this.label = "";
		this.name = "";
		this.lit = false;
		this.badge = "";
		this.glyph = null;
	}
	willUpdate() {
		if (this.name) this.setAttribute("aria-label", this.name);
	}
	render() {
		const glyph = this.glyph;
		return b`<div class="box" title=${this.name}>
        <svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[this.icon]}</svg>
        ${this.label ? b`<span class="label">${this.label}</span>` : A}
        ${this.badge ? b`<span class="badge">${this.badge}</span>` : A}
      </div>
      ${glyph ? b`<mc-glyph
              .specs=${glyph.specs}
              .height=${glyph.height}
              .ground=${glyph.ground}
              .openness=${glyph.openness}
              ?still=${glyph.still ?? false}
            ></mc-glyph>` : A}`;
	}
};
// ../ui/src/components/controls/mc-icon-button/mc-icon-button.ts
if (!customElements.get("mc-icon-button")) customElements.define("mc-icon-button", McIconButton);
// ../ui/src/components/controls/mc-theme-tab/mc-theme-tab.styles.ts
/** The press area is the host; the drawn tab hangs from its top edge, and swaps to paper under a resting mouse. */
var McThemeTabStyles = [PressBaseStyles, i$6`
    :host {
      position: relative;
      display: block;
    }
    mc-icon-button {
      position: absolute;
      pointer-events: none;
    }
    @media (hover: hover) {
      :host(:hover) mc-icon-button {
        --ib-fill: var(--mc-fill-paper);
        --ib-ink: var(--mc-text-ink);
      }
    }
  `];
// ../ui/src/components/controls/mc-theme-tab/McThemeTab.ts
/**
* # Theme tab
* The dark mode toggle: a short ink tab with a paper rim hanging from the top edge, a moon while the screens are
* light and a sun while they are dark (where a tap goes). The host is the press area (a touch target, larger than
* the drawn tab on a phone); the tab is an `mc-icon-button` set into it. A tap raises `mc-pressed` with its
* `action`; the focus route presses it through `click()`.
*
* @element mc-theme-tab
* @prop tab - The drawn tab's box.
* @prop area - The press area's box, in the same px.
* @attr icon - moon | sun.
* @attr name - Assistive text and tooltip.
* @prop glyph - The hung press glyph.
* @fires mc-pressed - `PressDetail`.
*/
var McThemeTab = class extends McPress {
	static styles = McThemeTabStyles;
	static properties = {
		...McPress.properties,
		tab: { attribute: false },
		area: { attribute: false },
		icon: {
			type: String,
			reflect: true
		},
		name: { type: String },
		glyph: { attribute: false }
	};
	constructor() {
		super();
		this.tab = null;
		this.area = null;
		this.icon = "moon";
		this.name = "";
		this.glyph = null;
	}
	willUpdate() {
		if (this.name) this.setAttribute("aria-label", this.name);
	}
	render() {
		const { tab: slot, area: press } = this;
		if (!slot || !press) return A;
		return b`<mc-icon-button
      role="presentation"
      style=${o({
			left: `${slot.x - press.x}px`,
			top: `${slot.y - press.y}px`,
			"--icon-button-width": `${slot.width}px`,
			"--icon-button-size": `${slot.height}px`,
			"--icon-size": `${Math.min(18, Math.round(slot.height * .55))}px`
		})}
      icon=${this.icon}
      name=${this.name}
      .glyph=${this.glyph}
    ></mc-icon-button>`;
	}
};
// ../ui/src/components/controls/mc-theme-tab/mc-theme-tab.ts
if (!customElements.get("mc-theme-tab")) customElements.define("mc-theme-tab", McThemeTab);
// ../ui/src/components/mc-chrome-layer/mc-chrome-layer.styles.ts
/** One layer over every screen's page: it takes no press itself, only its buttons do. */
var McChromeLayerStyles = i$6`
  :host {
    position: absolute;
    inset: 0;
    display: block;
    pointer-events: none;
    z-index: 2000;
  }
  .slot {
    position: absolute;
    pointer-events: auto;
  }
`;
// ../ui/src/components/mc-toast/chrome-toast.styles.ts
/**
* The chrome toasts (`variant` other than `note`): the layer sets a toast's place, size, opacity and slide on the
* element; everything inside is placed in px from the toast's own top-left corner, as the canvas drew it.
*/
var ChromeToastStyles = i$6`
  :host([variant]:not([variant="note"])) {
    position: absolute;
    bottom: auto;
    transform: none;
    max-width: none;
    width: auto;
    z-index: auto;
    pointer-events: none;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
    -webkit-font-smoothing: antialiased;
  }
  :host([variant="now-playing"]) {
    overflow: hidden;
  }
  :host([variant="achievement-motion"]),
  :host([variant="achievement-list"]) {
    inset: 0;
  }
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  .hit {
    position: absolute;
    inset: 0;
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
  }
  .panel {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-paper);
  }
  .panel.round {
    border-radius: 10px;
  }
  .panel.backfill {
    background: color-mix(in srgb, var(--mc-fill-ink) 96%, transparent);
  }
  .panel > *:not(.control),
  .np > * {
    position: absolute;
  }
  .control {
    position: absolute;
    pointer-events: auto;
  }
  .heading,
  .notice-heading,
  .a-heading,
  .count,
  .note-line,
  .np-label,
  .row-detail {
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .heading,
  .notice-heading,
  .a-heading,
  .np-label {
    font-size: 11px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
  }
  .controller {
    left: 14px;
    top: 6px;
    width: 52px;
    height: 52px;
  }
  .detail {
    font-size: 12px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stripe {
    width: 4px;
    border-radius: 2px;
  }
  .stripe.joined {
    background: var(--mc-fill-caution);
  }
  .stripe.left {
    background: var(--mc-fill-paper);
  }
  .line {
    font-size: 15px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .note-line,
  .count {
    font-size: 11px;
    color: var(--mc-text-caution);
  }
  .count {
    font-size: 12px;
  }
  .title {
    font-size: 15px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .track {
    height: 10px;
    border: 1.5px solid var(--mc-line-paper);
  }
  .fill {
    position: absolute;
    left: 2px;
    top: 2px;
    height: calc(100% - 4px);
    background: var(--mc-fill-caution);
  }
  .fine {
    font-size: 11px;
    line-height: 1.45;
    opacity: 0.85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .panel.notice {
    background: color-mix(in srgb, var(--mc-fill-ink) 97%, transparent);
  }
  .stripe-edge {
    left: -2px;
    top: -2px;
    bottom: -2px;
    width: 6px;
    background: var(--mc-fill-paper);
  }
  .notice.caution .stripe-edge {
    background: var(--mc-fill-caution);
  }
  .battery {
    color: var(--mc-text-paper);
  }
  .notice.caution .battery,
  .notice.caution .notice-heading {
    color: var(--mc-text-caution);
  }
  .notice:not(.caution) .notice-heading {
    color: var(--mc-text-paper);
  }
  .panel.notice {
    position: relative;
    inset: auto;
    height: 100%;
    padding: 12px 12px 14px var(--tx, 22px);
  }
  .panel.notice > .notice-text {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .notice-heading {
    font-size: 9px;
  }
  .notice-body {
    font-size: 14px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .notice-body.phone {
    font-size: 13px;
  }
  .line-note {
    padding: 8px 14px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .monogram {
    position: absolute;
    font-family: var(--mc-font-display);
    color: var(--mc-text-caution);
    line-height: 1;
    white-space: nowrap;
  }
  .a-title,
  .a-reward {
    position: absolute;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .a-heading {
    position: absolute;
  }
  .a-title {
    font-weight: 800;
    line-height: 1.25;
  }
  .a-reward {
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
  }
  .dim {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-void);
    pointer-events: none;
  }
  .dim.list-dim {
    pointer-events: auto;
  }
  .motion-panel,
  .list-panel {
    position: absolute;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-caution);
  }
  .list-panel {
    pointer-events: auto;
  }
  .list-heading {
    position: absolute;
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
  }
  .list-row {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-paper) 18%, transparent);
  }
  .row-title {
    font-size: 15px;
    font-weight: 800;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .row-detail {
    flex: none;
    font-size: 9px;
    color: var(--mc-text-caution);
  }
  .list-more {
    position: absolute;
    display: flex;
    align-items: center;
    font-size: 11px;
    font-weight: 700;
    opacity: 0.75;
  }
  .np {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-paper);
  }
  .np.banner {
    background: color-mix(in srgb, var(--mc-fill-ink) 96%, transparent);
  }
  .np-note {
    left: 14px;
    top: 50%;
    translate: 0 -50%;
    color: var(--mc-text-paper);
  }
  .np-name {
    font-size: 13px;
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-paper);
  }
  .np-name.phone {
    font-size: 15px;
  }
  .np-words {
    top: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .one-line .np-words {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }
`;
// ../ui/src/components/mc-toast/mc-toast.styles.ts
var McToastStyles = i$6`
  :host {
    position: absolute;
    left: 50%;
    bottom: var(--mc-toast-bottom, 16px);
    transform: translateX(-50%);
    z-index: 30;
    width: max-content;
    max-width: min(640px, calc(100% - 32px));
    pointer-events: none;
  }
  :host([hidden]) {
    display: none;
  }
  .note {
    padding: 8px 16px;
    background: color-mix(in srgb, var(--mc-fill-ink) 95%, transparent);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
    font-size: 14px;
    line-height: 1.3;
    text-align: center;
    overflow-wrap: anywhere;
  }
`;
// ../ui/src/components/mc-toast/templates/achievement.ts
var px$2 = (n) => `${n}px`;
var clamp01 = (n) => Math.min(1, Math.max(0, n));
/** An ink trophy filling a badge of radius 1 at the origin: bowl, two handles, stem and foot. */
function trophy(r) {
	return w`<g fill="var(--mc-fill-ink-on-hue)" stroke="none">
    <polygon points="-0.32,-0.36 0.32,-0.36 0.32,-0.08 0.22,0.08 0.08,0.16 -0.08,0.16 -0.22,0.08 -0.32,-0.08" />
    <rect x="-0.05" y="0.15" width="0.1" height="0.12" />
    <rect x="-0.2" y="0.26" width="0.4" height="0.1" />
  </g>
  <g fill="none" stroke="var(--mc-line-ink-on-hue)" stroke-width=${Math.max(2 / r, .06)}>
    <path d="M-0.32 -0.11A0.11 0.11 0 0 1 -0.32 -0.33" />
    <path d="M0.32 -0.33A0.11 0.11 0 0 1 0.32 -0.11" />
  </g>`;
}
/** The note the music badge draws, in a 24-unit box centred on the origin. */
var NOTE$1 = w`<g fill="var(--mc-fill-ink-on-hue)" transform="translate(-12 -12)">
  <ellipse cx="7" cy="18" rx="3.5" ry="2.6" /><ellipse cx="17" cy="16" rx="3.5" ry="2.6" />
  <path d="M9.6 17V6.2L19.4 4v12h-2V7.6l-5.8 1.2V17z" />
</g>`;
/** A five-pointed star's corners around the origin, in units of the badge's radius. */
var STAR = Array.from({ length: 10 }, (_, index) => {
	const radius = index % 2 === 0 ? .62 : .27;
	const angle = -Math.PI / 2 + index * Math.PI / 5;
	return `${Math.cos(angle) * radius},${Math.sin(angle) * radius}`;
}).join(" ");
function achievementTemplate(toast) {
	const { box, bar, badge, badgeScale, open } = toast;
	const radius = badge.r * badgeScale;
	const textAlpha = clamp01((open - .8) / .2);
	const words = (top) => ({
		top: px$2(top - box.y),
		opacity: String(textAlpha)
	});
	const textWidth = box.x + box.width - toast.textX - (box.width - (toast.rightX - box.x));
	return b`<svg class="art" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" aria-hidden="true">
      ${open > 0 ? w`<rect x=${bar.x} y=${bar.y} width=${bar.width} height=${bar.height} rx=${bar.height / 2}
              fill="var(--mc-fill-ink)" />
            <rect x=${bar.x + 1} y=${bar.y + 1} width=${bar.width - 2} height=${bar.height - 2}
              rx=${bar.height / 2 - 1} fill="none" stroke="var(--mc-line-caution)" stroke-width="2" />` : null}
      ${radius > .5 ? w`<circle cx=${badge.cx} cy=${badge.cy} r=${radius} fill="var(--mc-fill-caution)" />
            <circle cx=${badge.cx} cy=${badge.cy} r=${radius - 1.5} fill="none" stroke="var(--mc-line-ink-on-hue)"
              stroke-width="3" />
            <g transform="translate(${badge.cx} ${badge.cy}) scale(${radius})">
              ${toast.badgeKind === "trophy" ? trophy(radius) : toast.badgeKind === "music" ? w`<g transform="scale(${1.1 / 24})">${NOTE$1}</g>` : w`<polygon points=${STAR} fill="var(--mc-fill-ink)" />`}
            </g>` : null}
    </svg>
    ${toast.monogram && radius > 4 && toast.badgeKind === "trophy" ? b`<div
            class="monogram"
            style=${o({
		left: px$2(toast.monogram.cx - box.x),
		top: px$2(toast.monogram.cy - box.y),
		"font-size": px$2(toast.monogram.size),
		transform: `translate(-50%, -50%) scale(${badgeScale})`
	})}
          >
            MC
          </div>` : null}
    <div
      class="a-heading"
      style=${o({
		...words(toast.headingY),
		left: px$2(toast.textX - box.x),
		"font-size": px$2(toast.labelSize),
		"max-width": px$2(Math.max(40, textWidth - 60))
	})}
    >
      ${toast.heading}
    </div>
    <div
      class="a-title"
      style=${o({
		...words(toast.titleY),
		left: px$2(toast.textX - box.x),
		"font-size": px$2(toast.titleSize),
		"max-width": px$2(textWidth)
	})}
    >
      ${toast.title}
    </div>
    <div
      class="a-reward"
      style=${o({
		...words(toast.headingY),
		right: px$2(box.x + box.width - toast.rightX),
		"font-size": px$2(toast.labelSize)
	})}
    >
      ${toast.reward}
    </div>`;
}
/** The panel of a stack on its way to or from its list, with the screen dimming in step. */
function achievementMotionTemplate(toast) {
	const { panel, dim } = toast;
	return b`<div class="dim" style=${o({ opacity: String(.6 * dim) })}></div>
    <div
      class="motion-panel"
      style=${o({
		left: px$2(panel.x),
		top: px$2(panel.y),
		width: px$2(panel.width),
		height: px$2(panel.height)
	})}
    ></div>`;
}
/** An opened stack: every line, with Collapse and Dismiss. */
function achievementListTemplate(toast, say) {
	const at = (b) => ({
		left: px$2(b.x),
		top: px$2(b.y),
		width: px$2(b.width),
		height: px$2(b.height)
	});
	return b`<div class="dim list-dim" data-tap="scrim" style=${o({ opacity: "0.6" })}></div>
    <div class="list-panel" style=${o(at(toast.panel))}></div>
    <div class="list-heading" style=${o(at(toast.heading.box))}>${toast.heading.text}</div>
    ${toast.rows.map((row) => b`<div class="list-row" style=${o(at(row.box))}>
          <span class="row-title">${row.title}</span><span class="row-detail">${row.detail}</span>
        </div>`)}
    ${toast.more ? b`<div class="list-more" style=${o(at(toast.more.box))}>${toast.more.text}</div>` : null}
    <mc-button
      class="control"
      kind="secondary"
      plain
      .label=${toast.collapse.label}
      style=${o(at(toast.collapse.box))}
      @mc-press=${() => say("collapse")}
    ></mc-button>
    <mc-button
      class="control"
      kind="primary"
      plain
      .label=${toast.dismiss.label}
      style=${o(at(toast.dismiss.box))}
      @mc-press=${() => say("dismiss")}
    ></mc-button>`;
}
// ../ui/src/components/mc-toast/templates/now-playing.ts
var px$1 = (n) => `${n}px`;
var NOTE = w`<g fill="currentColor"><ellipse cx="7" cy="18" rx="3.5" ry="2.6" /><ellipse cx="17" cy="16" rx="3.5" ry="2.6" />
  <path d="M9.6 17V6.2L19.4 4v12h-2V7.6l-5.8 1.2V17z" /></g>`;
/** "Now playing": the pill that opens out to the left of the note, or the banner that slides down on a phone. */
function nowPlayingTemplate(toast) {
	if (toast.phone) return b`<div class="np banner">
      <svg class="np-note" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${NOTE}</svg>
      <div class="np-label" style=${o({
		left: px$1(50),
		top: px$1(10)
	})}>${toast.label}</div>
      <div class="np-name phone" style=${o({
		left: px$1(50),
		top: px$1(27),
		right: px$1(14)
	})}>
        ${toast.name}
      </div>
    </div>`;
	const words = Math.min(1, Math.max(0, (toast.progress - .55) / .45));
	const room = toast.finalWidth - 18;
	return b`<div class="np pill ${toast.oneLine ? "one-line" : ""}">
    <div class="np-words" style=${o({
		right: px$1(6),
		width: px$1(room),
		opacity: String(words)
	})}>
      <span class="np-label">${toast.label}</span><span class="np-name">${toast.name}</span>
    </div>
  </div>`;
}
// ../ui/src/components/mc-toast/templates/panels.ts
var px = (n) => `${n}px`;
/** A controller outline in paper strokes: body, D-pad and buttons. Slashed through when `off`. */
function controller(off) {
	const size = 52;
	const w$1 = size;
	const h = size * .62;
	const top = 19.759999999999998 / 2;
	const dx = w$1 * .26;
	const dy = 24.387999999999998;
	return b`<svg class="controller" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    ${w`<g fill="none" stroke="var(--mc-line-paper)" stroke-width="2">
      <rect x=${w$1 * .04} y=${top} width=${w$1 * .92} height=${h} rx=${h * .42} />
      <path d="M${9.0064} ${dy}H${18.0336}M${dx} ${19.874399999999998}V${28.9016}" />
      <circle cx=${w$1 * .76} cy=${dy - h * .12} r=${h * .07} />
      <circle cx=${w$1 * .67} cy=${26.9672} r=${h * .07} />
      <circle cx=${w$1 * .55} cy=${32.448} r=${h * .1} />
    </g>`}
    ${off ? w`<path d="M2 ${48}L${50} 4" stroke="var(--mc-line-caution)" stroke-width="3" />` : null}
  </svg>`;
}
function padTemplate(toast, say) {
	const { width, height } = toast.box;
	const button = toast.button;
	const right = 14 + (button && !button.stacked ? 106 : 0);
	const area = button ? button.stacked ? {
		left: 14,
		top: height - 14 - 40,
		width: width - 28,
		height: 40
	} : {
		left: width - 14 - 96,
		top: (height - 40) / 2,
		width: 96,
		height: 40
	} : null;
	return b`<div class="panel round">
    ${controller(toast.off)}
    <div class="heading" style=${o({
		left: px(80),
		top: px(13),
		right: px(right)
	})}>${toast.heading}</div>
    ${toast.detail ? b`<div class="detail" style=${o({
		left: px(80),
		top: px(31),
		right: px(right)
	})}>
            ${toast.detail}
          </div>` : null}
    ${button && area ? b`<mc-button
            class="control"
            kind="secondary"
            plain
            .label=${button.label}
            style=${o({
		left: px(area.left),
		top: px(area.top),
		width: px(area.width),
		height: px(area.height)
	})}
            @mc-press=${() => say("controls")}
          ></mc-button>` : null}
  </div>`;
}
function roomTemplate(toast, say) {
	const { width, height } = toast.box;
	const size = 44;
	const textRight = 58;
	return b`<div class="panel round">
    <div
      class="stripe ${toast.joined ? "joined" : "left"}"
      style=${o({
		left: px(6),
		top: px(10),
		height: px(height - 20)
	})}
    ></div>
    <div class="line" style=${o({
		left: px(22),
		top: px(toast.detail ? 10 : 20),
		right: px(textRight)
	})}>
      ${toast.line}
    </div>
    ${toast.detail ? b`<div class="note-line" style=${o({
		left: px(22),
		top: px(32),
		right: px(textRight)
	})}>
            ${toast.detail}
          </div>` : null}
    <mc-button
      class="control"
      kind="onInk"
      plain
      label="×"
      title=${toast.closeName}
      aria-label=${toast.closeName}
      style=${o({
		left: px(width - size - 8),
		top: px((height - size) / 2),
		width: px(size),
		height: px(size)
	})}
      @mc-press=${() => say("dismiss")}
    ></mc-button>
  </div>`;
}
function backfillTemplate(toast, say) {
	const { width } = toast.box;
	const pad = 14;
	const size = 44;
	const inner = width - 28 - size - 8;
	const track = width - 28;
	return b`<div class="panel square backfill">
    <div class="title" style=${o({
		left: px(pad),
		top: px(10),
		width: px(inner)
	})}>${toast.title}</div>
    <div class="count" style=${o({
		left: px(pad),
		top: px(32),
		width: px(inner)
	})}>${toast.count}</div>
    <div class="track" style=${o({
		left: px(pad),
		top: px(52),
		width: px(track)
	})}>
      ${toast.fraction > 0 ? b`<div class="fill" style=${o({ width: px(Math.max(2, (track - 4) * toast.fraction)) })}></div>` : null}
    </div>
    <div class="fine" style=${o({
		left: px(pad),
		top: px(68),
		width: px(track)
	})}>${toast.note}</div>
    <mc-button
      class="control"
      kind="onInk"
      plain
      label="✕"
      title=${toast.closeName}
      aria-label=${toast.closeName}
      style=${o({
		left: px(width - pad - size + 6),
		top: px(4),
		width: px(size),
		height: px(size)
	})}
      @mc-press=${() => say("dismiss")}
    ></mc-button>
  </div>`;
}
/** A battery on its side, low (one bar) while saving, full otherwise. */
function battery(low) {
	const w$2 = 24;
	const h = w$2 * .52;
	const inner = 15;
	return b`<svg
    class="battery"
    viewBox="0 0 ${w$2} ${h}"
    width=${w$2}
    height=${h}
    aria-hidden="true"
    style=${o({
		left: px(34 - w$2 / 2),
		top: "50%",
		translate: `0 -50%`
	})}
  >
    ${w`<rect x="1" y="1" width=${19} height=${10.48} fill="none" stroke="currentColor" stroke-width="2" />
      <rect x=${21} y=${h / 2 - h / 5} width="3" height=${h * 2 / 5} fill="currentColor" />
      <rect x="3" y="3" width=${low ? inner / 4 : inner} height=${6.48} fill="currentColor" />`}
  </svg>`;
}
function noticeTemplate(toast) {
	const icon = toast.icon;
	const textX = icon ? 60 : 22;
	return b`<div class="panel square notice ${toast.accent}" style=${o({ "--tx": px(textX) })}>
    <div class="stripe-edge"></div>
    ${icon ? battery(icon === "battery-low") : null}
    <div class="notice-text">
      <div class="notice-heading">${toast.heading}</div>
      <div class="notice-body ${toast.phone ? "phone" : ""}">${toast.body}</div>
    </div>
  </div>`;
}
function lineTemplate(toast) {
	return b`<div class="line-note">${toast.text}</div>`;
}
// ../ui/src/components/mc-toast/McToast.ts
/**
* # Toast
* A short note at the foot of the screen (a link copied, why an action failed). It stands over its positioned parent,
* takes no press and says nothing while `text` is empty; the screen decides how long it stays. Announced politely.
*
* With a `variant` other than `note` it is one of the chrome toasts the client lays over every screen (the achievement
* popup, the controller, room and stats toasts, the power saving and sync notes, "Now playing"): `model` says what it
* shows, the chrome layer says where it stands and how far its entrance has got, and a press on it (or a button of it)
* raises `mc-toast-action`. A toast takes a press only where its model says so; elsewhere a press lands on what is
* under it.
*
* @element mc-toast
* @attr text - What it says, already translated.
* @attr variant - note | pad | room | backfill | notice | line | achievement | achievement-motion | achievement-list | now-playing.
* @prop model - The chrome toast's content (`ChromeToast`).
* @cssprop --mc-toast-bottom - How far it floats above the parent's bottom edge (16px).
* @fires mc-toast-action - `ToastActionDetail`.
*/
var McToast = class extends i$3 {
	static styles = [McToastStyles, ChromeToastStyles];
	static properties = {
		text: { type: String },
		hidden: {
			type: Boolean,
			reflect: true
		},
		variant: {
			type: String,
			reflect: true
		},
		model: { attribute: false }
	};
	/** The elements already listening for a tap, so a redraw that keeps one does not listen twice. */
	#tapped = /* @__PURE__ */ new WeakMap();
	constructor() {
		super();
		this.text = "";
		this.hidden = true;
		this.variant = "note";
		this.model = null;
	}
	connectedCallback() {
		super.connectedCallback();
		this.setAttribute("role", "status");
		this.setAttribute("aria-live", "polite");
	}
	willUpdate() {
		this.hidden = this.variant === "note" ? this.text === "" : this.model === null;
	}
	updated() {
		for (const element of this.renderRoot.querySelectorAll("[data-tap]")) {
			if (this.#tapped.has(element)) continue;
			this.#tapped.set(element, onTap(element, () => this.#say(element.dataset.tap ?? "tap")));
		}
	}
	disconnectedCallback() {
		for (const element of this.renderRoot.querySelectorAll("[data-tap]")) this.#tapped.get(element)?.();
		super.disconnectedCallback();
	}
	#say = (action) => {
		const model = this.model;
		if (!model) return;
		this.dispatchEvent(new CustomEvent("mc-toast-action", {
			detail: {
				key: model.key,
				action
			},
			bubbles: true,
			composed: true
		}));
	};
	#chrome(model) {
		switch (model.variant) {
			case "pad": return padTemplate(model, this.#say);
			case "room": return roomTemplate(model, this.#say);
			case "backfill": return backfillTemplate(model, this.#say);
			case "notice": return noticeTemplate(model);
			case "line": return lineTemplate(model);
			case "achievement": return achievementTemplate(model);
			case "achievement-motion": return achievementMotionTemplate(model);
			case "achievement-list": return achievementListTemplate(model, this.#say);
			case "now-playing": return nowPlayingTemplate(model);
		}
	}
	render() {
		if (this.variant === "note") return this.text === "" ? A : b`<div class="note">${this.text}</div>`;
		const model = this.model;
		if (!model) return A;
		return b`${model.tap ? b`<div class="hit" data-tap=${model.tap}></div>` : model.shield ? b`<div class="hit"></div>` : A}${this.#chrome(model)}`;
	}
};
// ../ui/src/components/mc-toast/mc-toast.ts
if (!customElements.get("mc-toast")) customElements.define("mc-toast", McToast);
// ../ui/src/components/mc-chrome-layer/McChromeLayer.ts
var PICTURE = {
	language: "globe",
	music: "note",
	report: "bug"
};
var place = (box) => ({
	left: `${box.x}px`,
	top: `${box.y}px`,
	width: `${box.width}px`,
	height: `${box.height}px`
});
/**
* # Chrome layer
* The dark mode tab and the music, language and report buttons, mounted once above every screen's page: one element,
* so no panel is cut away to let a canvas button show through. The client says which buttons are up and where
* (`input`; a hidden one is null); a press raises `mc-pressed` with the button's key (`theme`, `language`, `music`,
* `report`) as its action. Each button is a focus stop, `chrome:<key>`.
*
* @element mc-chrome-layer
* @prop input - The buttons (`McChromeLayerInput`).
* @fires mc-pressed - `PressDetail`, its `action` a `ChromeKey`.
*/
var McChromeLayer = class extends i$3 {
	static styles = McChromeLayerStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#button(key, button) {
		if (!button) return A;
		const { slot } = button;
		return b`<mc-icon-button
      class="slot"
      style=${o({
			...place(slot),
			"--icon-button-width": `${slot.width}px`,
			"--icon-button-size": `${slot.height}px`
		})}
      .stop=${`chrome:${key}`}
      .action=${key}
      icon=${PICTURE[key]}
      name=${button.name}
      label=${button.label ?? ""}
      ?lit=${button.lit}
      .glyph=${button.glyph ?? null}
    ></mc-icon-button>`;
	}
	/** A toast: placed by its anchor, slid and faded by its frame; its content is its model's. */
	#toast(toast) {
		const { box, anchor = "box", dx, dy, alpha } = toast;
		const where = anchor === "box" ? {
			...place(box),
			transform: `translate(${dx}px, ${dy}px)`
		} : anchor === "bottom" ? {
			left: `${box.x}px`,
			width: `${box.width}px`,
			bottom: `${toast.bottom ?? 0}px`,
			top: "auto",
			height: "auto"
		} : {
			left: "50%",
			bottom: `${toast.bottom ?? 0}px`,
			top: "auto",
			width: "auto",
			height: "auto",
			transform: `translate(calc(-50% + ${dx}px), ${dy}px)`
		};
		const slid = anchor === "bottom" ? {
			...where,
			transform: `translate(${dx}px, ${dy}px)`
		} : where;
		return b`<mc-toast
      variant=${toast.variant}
      .model=${toast}
      style=${o({
			...slid,
			opacity: String(alpha)
		})}
    ></mc-toast>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const theme = input.theme;
		return b`${theme ? b`<mc-theme-tab
            class="slot"
            style=${o(place(theme.press))}
            .stop=${"chrome:theme"}
            .action=${"theme"}
            .tab=${theme.slot}
            .area=${theme.press}
            icon=${theme.icon}
            name=${theme.name}
            .glyph=${theme.glyph ?? null}
          ></mc-theme-tab>` : A}${this.#button("language", input.language)}${this.#button("music", input.music)}${this.#button("report", input.report)}${c(input.toasts, (toast) => toast.key, (toast) => this.#toast(toast))}`;
	}
};
// ../ui/src/components/mc-chrome-layer/mc-chrome-layer.ts
if (!customElements.get("mc-chrome-layer")) customElements.define("mc-chrome-layer", McChromeLayer);
// ../ui/src/components/controls/mc-check-row/mc-check-row.styles.ts
var McCheckRowStyles = [PressBaseStyles, i$6`
    :host {
      min-height: var(--mc-check-row-height, 60px);
    }
    .row {
      height: 100%;
      min-height: var(--mc-check-row-height, 60px);
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 0 var(--mc-check-row-end, 10px) 0 11px;
      background: var(--mc-fill-card);
      border: 2.5px solid var(--mc-line-ink);
    }
    :host([locked]) .row {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
    }
    .box {
      flex: none;
      width: 24px;
      height: 24px;
      border: 2px solid currentColor;
      display: grid;
      place-items: center;
      font-size: 13px;
      font-weight: 700;
    }
    :host([checked]) .box {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      border-color: var(--mc-line-ink);
    }
    :host([locked]) .box {
      background: var(--mc-fill-red);
      border-color: var(--mc-text-paper);
      color: var(--mc-text-paper);
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .name {
      --name-size: 13px;
    }
    .text .label {
      margin-top: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .text .label:empty {
      display: none;
    }
    :host([onink]) .row {
      background: transparent;
      border: 0;
      color: var(--mc-text-paper);
    }
    :host([onink]) .box,
    :host([onink][checked]) .box {
      background: transparent;
      border-color: var(--mc-text-paper);
      color: var(--mc-text-paper);
    }
    :host([locked]) .label {
      opacity: 0.8;
    }
  `];
// ../ui/src/components/controls/mc-check-row/McCheckRow.ts
/**
* # Check row
* A checkbox row (a candidate modular set, a Hood set, Tower Defense's toggle, a watch toggle): a paper card with a
* ticked box when on (the tick and the words say the state, never colour alone), the name over a line of detail, and an
* optional picture at the end (slotted). `locked` is a required choice: ink-filled, a red ticked box, no press.
*
* @element mc-check-row
* @attr name - The row's name, already translated.
* @attr meta - The line under it.
* @attr checked - Ticked.
* @attr locked - Required: ink fill, never pressable.
* @attr onink - On an ink ground: no card, paper words and box (a watch toggle in a sidebar).
* @prop action - What a tap raises.
* @prop holdAction - What a hold raises.
* @slot end - A picture at the row's end.
* @fires mc-pressed - `PressDetail`.
*/
var McCheckRow = class extends McPress {
	static styles = [McCheckRowStyles];
	static properties = {
		...McPress.properties,
		name: { type: String },
		meta: { type: String },
		checked: {
			type: Boolean,
			reflect: true
		},
		locked: {
			type: Boolean,
			reflect: true
		},
		onink: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.name = "";
		this.meta = "";
		this.checked = false;
		this.locked = false;
		this.onink = false;
	}
	tapAction() {
		return this.locked ? null : this.action;
	}
	/** A checkbox: ticked when on or locked (a required choice), inert when locked. */
	semantics() {
		return {
			role: "checkbox",
			checked: this.checked || this.locked,
			disabled: this.locked
		};
	}
	render() {
		return b`<div class="row">
      <span class="box" aria-hidden="true">${this.checked || this.locked ? "✓" : ""}</span>
      <div class="text">
        <div class="name">${this.name}</div>
        <div class="label">${this.meta}</div>
      </div>
      <slot name="end"></slot>
    </div>`;
	}
};
// ../ui/src/components/controls/mc-check-row/mc-check-row.ts
if (!customElements.get("mc-check-row")) customElements.define("mc-check-row", McCheckRow);
// ../ui/src/components/controls/mc-press-card/mc-press-card.styles.ts
var McPressCardStyles = [
	PressBaseStyles,
	CardFrameStyles,
	i$6`
    :host {
      min-width: 0;
    }
    .frame {
      height: 100%;
      padding: var(--press-card-pad, 8px 10px);
    }
    .inner {
      height: var(--press-card-inner-height, auto);
    }
  `
];
// ../ui/src/components/controls/mc-press-card/McPressCard.ts
/**
* # Press card
* A framed white card that is itself a control (a difficulty, Tower Defense's toggle, a modular set): a thin outline,
* or a 4px red border when chosen. Its content is slotted; a tap raises `action`, a hold raises `holdAction`.
*
* @element mc-press-card
* @attr selected - Chosen: the red border, and `aria-pressed` (the shared `McSelectable` semantics, so a chosen card is announced).
* @attr dim - Unavailable: faded.
* @prop action - What a tap raises.
* @prop holdAction - What a hold or Inspect raises, or none.
* @slot - The card's content.
* @cssprop --press-card-inner-height - The content's height (auto; 100% for content that fills a card of a set height).
* @cssprop --press-card-pad - The padding round the content (8px 10px; 0 for art that runs to the frame).
* @fires mc-pressed - `PressDetail`.
*/
var McPressCard = class extends McSelectable {
	static styles = [McPressCardStyles];
	static properties = {
		...McSelectable.properties,
		dim: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.dim = false;
	}
	render() {
		return b`<div class="frame">
      <div class="inner"><slot></slot></div>
    </div>`;
	}
};
// ../ui/src/components/controls/mc-press-card/mc-press-card.ts
if (!customElements.get("mc-press-card")) customElements.define("mc-press-card", McPressCard);
// ../ui/src/components/controls/mc-hit-area/mc-hit-area.styles.ts
var McHitAreaStyles = [PressBaseStyles, i$6`
    :host {
      position: absolute;
      z-index: 1;
      cursor: pointer;
    }
  `];
// ../ui/src/components/controls/mc-hit-area/McHitArea.ts
/**
* # Hit area
* An invisible press area laid over part of a control (a set's picture and its "Cards" tab, over the tile that
* otherwise toggles the set): a sibling of the control rather than a child, so a tap on it is not also a tap on the
* control under it. Size and place it with CSS; `stop` is left out when it is only a second area of a control that has
* one.
*
* @element mc-hit-area
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
*/
var McHitArea = class extends McPress {
	static styles = [McHitAreaStyles];
	render() {
		return b``;
	}
};
// ../ui/src/components/controls/mc-hit-area/mc-hit-area.ts
if (!customElements.get("mc-hit-area")) customElements.define("mc-hit-area", McHitArea);
// ../ui/src/components/controls/mc-stepper/mc-stepper.styles.ts
var McStepperStyles = i$6`
  :host {
    display: flex;
    gap: 8px;
    min-width: 0;
  }
  .arrow {
    position: relative;
    flex: none;
    width: var(--arrow-width, 78px);
  }
  .arrow mc-chip {
    height: 100%;
  }
  ::slotted(*) {
    height: 100%;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
  }
  .value {
    font-family: var(--mc-font-display);
    letter-spacing: 2px;
    font-size: 20px;
    min-width: 56px;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    align-self: center;
    opacity: var(--value-opacity, 1);
  }
  mc-chip {
    --chip-height: 44px;
    --chip-size: 18px;
  }
  :host([variant="button"]) {
    display: grid;
    grid-template-columns: var(--stepper-arrow, 44px) minmax(0, 1fr) var(--stepper-arrow, 44px);
    gap: var(--stepper-gap, 6px);
    height: var(--stepper-height, 44px);
  }
  mc-button {
    width: 100%;
    height: 100%;
  }
`;
// ../ui/src/components/controls/mc-stepper/McStepper.ts
/**
* # Stepper
* Previous, what is chosen, next, in two variants of the one control.
* - `chip` (default): two arrow chips either side of a chip that says the choice (a hero of several, a villain of a
*   list). The arrows are fixed width and the middle takes the rest, so the three never wrap.
* - `button`: three equal-height `mc-button`s, a value that steps through choices (a pack, a trait, a draw count). The
*   middle is chosen (`selected`) while a value is picked; each part is dimmed on its own (`prev-disabled`,
*   `name-disabled`, `next-disabled`) and has its own words (`prev-label`, `next-label`).
*
* Either way every part is a press control raising `mc-pressed`, with the part's `prevAction` / `nameAction` /
* `nextAction` or, when the owner set none, the part's name ("prev" | "name" | "next"). The middle is a stop only when
* it has one. An owner whose arrows are not plain chips (a "-" and a "+" that say why they are off) fills the `prev` and
* `next` slots instead; the slotted control takes the arrow's box (chip variant).
*
* `prev-aria-label` and `next-aria-label` are what a screen reader says for the arrows (both variants), translated by the
* owner: the visible words are symbols, and this component carries no language of its own. `plain` (chip variant) shows
* the choice as words, not a chip (a value between a minus and a plus).
*
* @slot prev - Replaces the previous arrow (chip variant).
* @slot next - Replaces the next arrow (chip variant).
*
* @element mc-stepper
* @attr variant - chip | button.
* @attr label - The middle's words, already translated.
* @attr selected - The middle is chosen: on by default in the chip variant, off by default in the button variant.
* @cssprop --arrow-width - Chip variant: the arrows' width (78px).
* @cssprop --stepper-arrow - Button variant: the arrows' width (44px); `--stepper-gap` the gap (6px); `--stepper-height` (44px).
* @fires mc-pressed - From a part: `{ action, hold: false }`.
*/
var McStepper = class extends i$3 {
	static styles = [ThemeStyles, McStepperStyles];
	static properties = {
		label: { type: String },
		variant: {
			type: String,
			reflect: true
		},
		selected: { type: Boolean },
		prevLabel: {
			type: String,
			attribute: "prev-label"
		},
		nextLabel: {
			type: String,
			attribute: "next-label"
		},
		prevDisabled: {
			type: Boolean,
			attribute: "prev-disabled"
		},
		nameDisabled: {
			type: Boolean,
			attribute: "name-disabled"
		},
		nextDisabled: {
			type: Boolean,
			attribute: "next-disabled"
		},
		prevStop: {
			type: String,
			attribute: "prev-stop"
		},
		nextStop: {
			type: String,
			attribute: "next-stop"
		},
		nameStop: {
			type: String,
			attribute: "name-stop"
		},
		prevAction: { attribute: false },
		nextAction: { attribute: false },
		nameAction: { attribute: false },
		prevGlyph: { attribute: false },
		nextGlyph: { attribute: false },
		several: { type: Boolean },
		plain: {
			type: Boolean,
			reflect: true
		},
		prevAria: {
			type: String,
			attribute: "prev-aria-label"
		},
		nextAria: {
			type: String,
			attribute: "next-aria-label"
		}
	};
	constructor() {
		super();
		this.label = "";
		this.variant = "chip";
		this.selected = void 0;
		this.prevLabel = "<";
		this.nextLabel = ">";
		this.prevDisabled = false;
		this.nameDisabled = false;
		this.nextDisabled = false;
		this.prevStop = "";
		this.nextStop = "";
		this.nameStop = "";
		this.prevAction = null;
		this.nextAction = null;
		this.nameAction = null;
		this.prevGlyph = void 0;
		this.nextGlyph = void 0;
		this.several = true;
		this.plain = false;
		this.prevAria = "";
		this.nextAria = "";
	}
	/** Each part's action (the owner's, else the part's name) and whether it is off, worked out once for both variants. */
	#config(part) {
		const own = {
			prev: this.prevAction,
			name: this.nameAction,
			next: this.nextAction
		}[part];
		const off = {
			prev: this.prevDisabled,
			name: this.nameDisabled,
			next: this.nextDisabled
		}[part];
		return {
			action: own ?? part,
			disabled: off
		};
	}
	#arrow(part, glyph, aria) {
		const { action, disabled } = this.#config(part);
		return b`<div class="arrow" style=${o({ "--mc-label-shift": `${glyphLabelShift(glyph)}px` })}>
      <slot name=${part}>
        <mc-chip
          label=${part === "prev" ? "◂" : "▸"}
          .stop=${part === "prev" ? this.prevStop : this.nextStop}
          .action=${action}
          ?disabled=${disabled}
          aria-label=${o$3(aria || void 0)}
        ></mc-chip>
      </slot>
      <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
    </div>`;
	}
	/** A button part's tap: `mc-pressed` with the part's action. */
	#press(part, event) {
		event.stopPropagation();
		this.dispatchEvent(new CustomEvent(PRESS_EVENT, {
			detail: {
				action: this.#config(part).action,
				hold: false
			},
			bubbles: true,
			composed: true
		}));
	}
	#button(part, label, stop, selected, aria = "") {
		return b`<mc-button
      data-stop=${stop}
      .label=${label}
      ?selected=${selected}
      ?disabled=${this.#config(part).disabled}
      accessible-label=${aria}
      @mc-press=${(e) => this.#press(part, e)}
    ></mc-button>`;
	}
	render() {
		if (this.variant === "button") return b`${this.#button("prev", this.prevLabel, this.prevStop, false, this.prevAria)}
      ${this.#button("name", this.label, this.nameStop, this.selected === true)}
      ${this.#button("next", this.nextLabel, this.nextStop, false, this.nextAria)}`;
		const name = this.#config("name");
		return b`${this.several ? this.#arrow("prev", this.prevGlyph, this.prevAria) : A}
    ${this.plain ? b`<span class="name value">${this.label}</span>` : b`<mc-chip
            class="name"
            label=${this.label}
            ?selected=${this.selected !== false}
            .stop=${this.nameStop}
            .action=${name.action}
            ?disabled=${name.disabled}
          ></mc-chip>`}
    ${this.several ? this.#arrow("next", this.nextGlyph, this.nextAria) : A}`;
	}
};
// ../ui/src/components/controls/mc-stepper/mc-stepper.ts
if (!customElements.get("mc-stepper")) customElements.define("mc-stepper", McStepper);
// ../ui/src/components/controls/mc-option-card/mc-option-card.styles.ts
var McOptionCardStyles = [
	PressBaseStyles,
	CardFrameStyles,
	i$6`
    :host {
      container-type: inline-size;
    }
    .frame {
      padding: 8px 10px;
      display: flex;
      gap: 10px;
      align-items: center;
      min-height: 60px;
    }
    :host([compact]) .frame {
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
    }
    .names {
      flex: 0 0 var(--names, 170px);
      max-width: 40%;
      min-width: 0;
    }
    :host([compact]) .names {
      flex: none;
      max-width: none;
    }
    .name {
      --name-size: 18px;
    }
    .off .name {
      opacity: 0.6;
    }
    .off mc-stepper {
      --value-opacity: 0.6;
    }
    .controls {
      flex: 1;
      display: flex;
      gap: 6px;
      justify-content: flex-end;
      align-items: center;
      min-width: 0;
    }
    :host([compact]) .controls {
      justify-content: flex-start;
    }
    .controls mc-chip {
      flex: 1 1 0;
      max-width: 84px;
    }
    :host([compact]) .controls mc-chip {
      max-width: 120px;
    }
    .step mc-stepper.wide {
      flex: 1;
    }
    .step mc-stepper {
      --arrow-width: 48px;
      gap: 6px;
    }
    .groups {
      display: grid;
      grid-template-columns: repeat(var(--per-row, 4), minmax(0, 1fr));
      gap: 6px 12px;
      flex: 1;
    }
    .group .label {
      margin-bottom: 2px;
    }
    .pair {
      display: flex;
      gap: 4px;
    }
    .pair mc-chip {
      flex: 1;
    }
    mc-press-card {
      display: block;
    }
    /* Narrower than this the name sits over its controls, as the compact attribute forces. */
    @container (max-width: 300px) {
      .frame {
        flex-direction: column;
        align-items: stretch;
        gap: 6px;
      }
      .names {
        flex: none;
        max-width: none;
      }
      .controls {
        justify-content: flex-start;
      }
      .controls mc-chip {
        max-width: 120px;
      }
      .groups {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `
];
// ../ui/src/components/controls/mc-option-card/McOptionCard.ts
/**
* # Option card
* One option the owner offers (a threat count, a pair of sides, a level, a villain pick): a framed card with its name (and
* a line under it) and its controls: the whole card for a toggle, an `mc-stepper` (its two buttons slotted, so the one stepper layout and focus contract) around its value, or chips in
* one or several labeled groups. Every control raises `mc-pressed` with the option's own action string; the card
* decides nothing. The focus stop of a control is `<stop-prefix><action>`.
*
* Chips are keyed by their action and groups by `id` (or label), so a model change between a press and its release
* never moves the press to another action.
*
* Its own pieces (`mc-chip`, `mc-press-card`, `mc-stepper`) are defined by the ui entry.
*
* @element mc-option-card
* @prop row - The option (`McOptionRow`).
* @attr compact - The phone's stacked arrangement (name over its controls).
* @attr stop-prefix - What a control's stop key starts with (`option:`).
* @fires mc-pressed - `PressDetail` whose `action` is the option's action string.
*/
var McOptionCard = class extends i$3 {
	static styles = [McOptionCardStyles];
	static properties = {
		row: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		},
		stopPrefix: {
			type: String,
			attribute: "stop-prefix"
		}
	};
	constructor() {
		super();
		this.row = null;
		this.compact = false;
		this.stopPrefix = "option:";
	}
	#chip(chip, slot = "") {
		return b`<mc-chip
      slot=${slot || A}
      aria-label=${chip.ariaLabel || A}
      .stop=${chip.enabled ? `${this.stopPrefix}${chip.action}` : ""}
      label=${chip.label}
      ?selected=${chip.selected}
      ?disabled=${!chip.enabled}
      .action=${chip.action}
    ></mc-chip>`;
	}
	/** Keyed by action: a choice that moves or goes between a press and its release keeps its own control. */
	#chips(chips) {
		return c(chips, (chip) => chip.action, (chip) => this.#chip(chip));
	}
	render() {
		const row = this.row;
		if (!row) return A;
		const control = row.control;
		if (control.kind === "toggle") return b`<mc-press-card
        .stop=${`${this.stopPrefix}${control.action}`}
        ?selected=${row.active}
        .action=${control.action}
      >
        <div class="name big">${row.name}</div>
        <div class="meta">${row.meta}</div>
      </mc-press-card>`;
		const names = b`<div class="names">
      <div class="name">${row.name}</div>
      ${row.meta && !this.compact ? b`<div class="meta">${row.meta}</div>` : A}
    </div>`;
		const state = `${row.active ? "selected" : ""} ${row.active ? "" : "off"}`;
		if (control.kind === "stepper") return b`<div class="frame ${state} ${control.wide ? "wide-value" : ""}">
        ${names}
        <div class="controls step">
          <mc-stepper plain label=${control.valueLabel} class=${control.wide ? "wide" : ""}>
            ${this.#chip(control.down, "prev")}${this.#chip(control.up, "next")}
          </mc-stepper>
        </div>
      </div>`;
		const groups = control.groups;
		return b`<div class="frame ${state}">
      ${names}
      ${groups.length === 1 ? b`<div class="controls">${this.#chips(groups[0].chips)}</div>` : b`<div class="groups" style=${`--per-row:${this.compact ? 2 : groups.length}`}>
              ${c(groups, (group, at) => group.id ?? group.label ?? at, (group) => b`<div class="group">
                    <div class="label">${group.label ?? ""}</div>
                    <div class="pair">${this.#chips(group.chips)}</div>
                  </div>`)}
            </div>`}
    </div>`;
	}
};
// ../ui/src/components/controls/mc-option-card/mc-option-card.ts
if (!customElements.get("mc-option-card")) customElements.define("mc-option-card", McOptionCard);
// ../ui/src/components/controls/mc-switch-row/mc-switch-row.styles.ts
var McSwitchRowStyles = [PressBaseStyles, i$6`
    :host {
      color: var(--mc-text-paper);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 6px 0;
    }
    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .title {
      font-size: var(--mc-small-12, 12px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .detail {
      font-size: var(--mc-small-10, 10px);
      line-height: 1.3;
      opacity: 0.8;
    }
    .switch {
      flex: none;
      width: 84px;
      height: 36px;
      display: grid;
      place-items: center;
      background: var(--mc-fill-paper);
      color: var(--mc-text-ink);
      outline: 2px solid var(--mc-line-paper);
      outline-offset: -1px;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 1.2px;
      text-transform: uppercase;
    }
    /* On: the ink fill with a paper frame inside the border, and the word ON. */
    :host([on]) .switch {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      outline-width: 2.5px;
      box-shadow:
        inset 0 0 0 3px var(--mc-fill-ink),
        inset 0 0 0 4.5px var(--mc-line-paper);
    }
    :host([unavailable]),
    :host([readonly]) {
      cursor: default;
    }
    /* On paper (the lobby's settings): ink words and an ink frame, the same switch. */
    :host([onpaper]) {
      color: var(--mc-text-ink);
    }
    :host([onpaper]) .switch {
      outline-color: var(--mc-line-ink);
    }
    :host([onpaper][unavailable]) .switch {
      color: var(--mc-text-ink);
    }
    :host([unavailable]) .text {
      opacity: 0.55;
    }
    :host([unavailable]) .switch {
      background: transparent;
      color: var(--mc-text-paper);
      outline-style: dashed;
      opacity: 0.55;
    }
  `];
// ../ui/src/components/controls/mc-switch-row/McSwitchRow.ts
/**
* # Switch row
* A settings row on an ink ground: a title over a line of detail, and at the right a switch that says its state in words
* (ON, OFF, or a word such as Open; "—" when unavailable), never in colour alone. The whole row is the control: a tap on it
* raises `action`. An unavailable row stays in place, dimmed, and its detail says why.
*
* @element mc-switch-row
* @attr title-text - The row's title, already translated.
* @attr detail - The line under it.
* @attr state - The switch's word.
* @attr on - The switch is on.
* @attr unavailable - The row cannot be used now: dimmed, a tap does nothing.
* @attr readonly - A state to read, not to press (a guest's view of a host's setting): full strength, a tap does nothing.
* @attr onpaper - For a paper ground: ink words and an ink frame in place of paper ones.
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
*/
var McSwitchRow = class extends McPress {
	static styles = McSwitchRowStyles;
	static properties = {
		...McPress.properties,
		titleText: {
			type: String,
			attribute: "title-text"
		},
		detail: { type: String },
		state: { type: String },
		on: {
			type: Boolean,
			reflect: true
		},
		unavailable: {
			type: Boolean,
			reflect: true
		},
		readonly: {
			type: Boolean,
			reflect: true
		},
		onpaper: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.titleText = "";
		this.detail = "";
		this.state = "";
		this.on = false;
		this.unavailable = false;
		this.readonly = false;
		this.onpaper = false;
	}
	tapAction() {
		return this.unavailable || this.readonly ? null : this.action;
	}
	/** A switch: its state is `on`; unavailable is disabled, a guest's read-only view is readonly. */
	semantics() {
		return {
			role: "switch",
			checked: this.on,
			disabled: this.unavailable,
			readonly: this.readonly
		};
	}
	render() {
		return b`<div class="row">
      <div class="text">
        <span class="title">${this.titleText}</span>
        ${this.detail ? b`<span class="detail">${this.detail}</span>` : A}
      </div>
      <span class="switch">${this.state}</span>
    </div>`;
	}
};
// ../ui/src/components/controls/mc-switch-row/mc-switch-row.ts
if (!customElements.get("mc-switch-row")) customElements.define("mc-switch-row", McSwitchRow);
// ../ui/src/components/controls/mc-segment-cell/mc-segment-cell.styles.ts
var McSegmentCellStyles = [PressBaseStyles, i$6`
    :host {
      min-width: 0;
      min-height: 44px;
    }
    .cell {
      height: 100%;
      min-height: inherit;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 3px;
      padding: 4px 8px;
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      outline: 2px solid var(--mc-line-paper);
      outline-offset: -1px;
    }
    .label {
      max-width: 100%;
      text-align: center;
      overflow-wrap: anywhere;
      line-height: 1.2;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .detail {
      font-size: var(--mc-small-9, 9px);
      line-height: 1.25;
      opacity: 0.7;
      text-align: left;
    }
    :host([look="tile"]) .cell {
      align-items: flex-start;
      padding: 8px 10px;
    }
    :host([look="tile"]) .label {
      font-size: var(--mc-small-12, 12px);
      letter-spacing: 0;
      text-transform: none;
    }
    :host([selected]) .cell {
      background: var(--mc-fill-caution);
      color: var(--mc-text-ink-on-hue);
      outline-color: var(--mc-fill-caution);
    }
    :host([selected]) .detail {
      opacity: 0.85;
    }
    :host([selected]) .label::before {
      content: "✓ ";
    }
  `];
// ../ui/src/components/controls/mc-segment-cell/McSegmentCell.ts
/**
* # Segment cell
* One cell of a segmented control on an ink ground: ink with a paper frame, or caution yellow with a tick when chosen (the
* tick and the fill say it, never the colour alone). `look="tile"` adds a second line of detail under the label.
*
* @element mc-segment-cell
* @attr label - The cell's words, already translated.
* @attr detail - A tile's second line.
* @attr selected - Chosen.
* @attr look - cell | tile.
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
*/
var McSegmentCell = class extends McSelectable {
	static styles = McSegmentCellStyles;
	static properties = {
		...McSelectable.properties,
		detail: { type: String },
		look: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.detail = "";
		this.look = "cell";
	}
	render() {
		return b`<div class="cell">
      <span class="label">${this.label}</span>
      ${this.look === "tile" && this.detail ? b`<span class="detail">${this.detail}</span>` : A}
    </div>`;
	}
};
// ../ui/src/components/controls/mc-segment-cell/mc-segment-cell.ts
if (!customElements.get("mc-segment-cell")) customElements.define("mc-segment-cell", McSegmentCell);
// ../ui/src/components/controls/mc-segments/mc-segments.styles.ts
var McSegmentsStyles = i$6`
  :host {
    display: block;
    box-sizing: border-box;
  }
  .strip {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 4px;
    /* A couple of spare pixels so the last cell's frame stays inside a scrolling parent's clip. */
    padding-right: 2px;
  }
  /* A settings row: the words, then the strip beside them or, when there is no room for both, under them. */
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
  }
  .text {
    flex: 1 1 240px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    color: var(--mc-text-paper);
  }
  .heading {
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .detail {
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.8;
  }
  .row .strip {
    flex: 1 1 var(--segments-width, 300px);
    max-width: 100%;
  }
  :host([dimmed]) .row {
    opacity: 0.5;
  }
`;
// ../ui/src/components/controls/mc-segments/McSegments.ts
/**
* # Segments
* A strip of `mc-segment-cell`s on an ink ground, one per option, equal in width (a card size, a guide level, a choice
* a search found). Each cell is its own focus stop and raises its own `mc-pressed`; this holds no state.
*
* @element mc-segments
* With a `heading` it is a settings row: the title over a line of `detail` on the left and the strip on the right
* (`--segments-width`, 300px, wide), the strip dropping under the words where the row is too narrow for both. Without
* one it is the bare strip, as it always was.
*
* @prop options - The cells (`McSegmentOption`).
* @attr look - cell | tile.
* @attr heading - The row's title; none: the bare strip.
* @attr detail - The line under the title.
* @attr dimmed - Faded but still adjustable (a row whose feature is off).
*/
var McSegments = class extends i$3 {
	static styles = McSegmentsStyles;
	static properties = {
		options: { attribute: false },
		look: {
			type: String,
			reflect: true
		},
		heading: { type: String },
		detail: { type: String },
		dimmed: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.options = [];
		this.look = "cell";
		this.heading = "";
		this.detail = "";
		this.dimmed = false;
	}
	render() {
		const strip = b`<div class="strip" role="group">
      ${c(this.options, (option) => option.stop, (option) => b`<mc-segment-cell
            .stop=${option.stop}
            .label=${option.label}
            .detail=${option.detail ?? ""}
            .look=${this.look}
            ?selected=${option.selected}
            .action=${option.action}
          ></mc-segment-cell>`)}
    </div>`;
		if (!this.heading) return strip;
		return b`<div class="row">
      <div class="text">
        <span class="heading">${this.heading}</span>
        ${this.detail ? b`<span class="detail">${this.detail}</span>` : A}
      </div>
      ${strip}
    </div>`;
	}
};
// ../ui/src/components/controls/mc-segments/mc-segments.ts
if (!customElements.get("mc-segments")) customElements.define("mc-segments", McSegments);
// ../ui/src/components/controls/mc-settings-list/mc-settings-list.styles.ts
var McSettingsListStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--settings-gap, 0);
    color: var(--mc-text-paper);
  }
  .heading {
    margin: 14px 0 4px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .choice {
    margin: var(--settings-choice-margin, 0);
  }
  .caption {
    margin-bottom: 6px;
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
`;
// ../ui/src/components/controls/mc-settings-list/McSettingsList.ts
/**
* # Settings list
* A column of settings rows on an ink ground (paper words): group headings, choices (`mc-segments`), switches
* (`mc-switch-row`) and rows the owner draws itself, named slots (a slider, a button). It raises nothing of its own: a
* cell or a switch raises `mc-pressed` `{ action }` with the `action` its row gave, which the screen relays. Pause's Table
* and Guide groups and the Controls tab's settings are this one list.
*
* Focus stops: each cell's and switch's own `stop`.
*
* @element mc-settings-list
* @prop rows - The rows, in order (`McSettingsRow`).
* @slot <name> - The row of kind `slot` with this name.
* @cssprop --settings-gap - The space between rows (0).
* @cssprop --settings-choice-margin - The margin round a choice (0).
* @cssprop --segments-width - The widest a choice strip grows (set on the list; the strips read it).
*/
var McSettingsList = class extends i$3 {
	static styles = [
		BaseStyles,
		BlockStyles,
		ScrollerStyles,
		McSettingsListStyles
	];
	static properties = { rows: { attribute: false } };
	constructor() {
		super();
		this.rows = [];
	}
	#row(row) {
		switch (row.kind) {
			case "heading": return b`<h3 class="heading">${row.text}</h3>`;
			case "choice": return b`<div class="choice">
          ${row.caption ? b`<div class="caption">${row.caption}</div>` : A}
          <mc-segments
            .options=${row.options}
            look=${row.look ?? "cell"}
            .heading=${row.heading ?? ""}
            .detail=${row.detail ?? ""}
            ?dimmed=${row.dimmed ?? false}
          ></mc-segments>
        </div>`;
			case "switch": return b`<mc-switch-row
          .stop=${row.stop}
          .titleText=${row.title}
          .detail=${row.detail}
          .state=${row.state}
          ?on=${row.on}
          ?unavailable=${row.unavailable}
          .action=${row.action}
        ></mc-switch-row>`;
			case "slot": return b`<slot name=${row.name}></slot>`;
		}
	}
	/**
	* The rows to draw: each has its owner's stable `id` (never guessed from a stop, heading or position). A row whose id an
	* earlier row already took is reported and left out, since two rows cannot share one identity.
	*/
	#unique() {
		const seen = /* @__PURE__ */ new Set();
		return this.rows.filter((row) => {
			if (!seen.has(row.id)) {
				seen.add(row.id);
				return true;
			}
			console.error(`mc-settings-list: duplicate row id "${row.id}" left out`);
			return false;
		});
	}
	render() {
		return b`${c(this.#unique(), (row) => row.id, (row) => this.#row(row))}`;
	}
};
// ../ui/src/components/controls/mc-settings-list/mc-settings-list.ts
if (!customElements.get("mc-settings-list")) customElements.define("mc-settings-list", McSettingsList);
// ../ui/src/components/layout/mc-section-heading/mc-section-heading.styles.ts
var McSectionHeadingStyles = [PressBaseStyles, i$6`
    :host {
      color: var(--mc-text-ink);
      container-type: inline-size;
    }
    :host([onink]) {
      color: var(--mc-text-paper);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .title {
      font-family: var(--mc-font-display);
      letter-spacing: 2px;
      text-transform: uppercase;
      font-size: 19px;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 0 1 auto;
      min-width: 0;
    }
    .rule {
      flex: 1 1 10px;
      height: 3px;
      background: currentColor;
      min-width: 10px;
    }
    .right {
      flex: 0 1 auto;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
      margin-left: 4px;
    }
    .stack {
      display: none;
      margin-top: 2px;
    }
    :host([stacked]) .stack {
      display: block;
    }
    @container (max-width: 520px) {
      .right {
        display: none;
      }
      .stack {
        display: block;
      }
    }
  `];
// ../ui/src/components/layout/mc-section-heading/McSectionHeading.ts
/**
* # Section heading
* A section's Bangers heading with its rule running on, and an optional label at the right end; the heading shrinks to
* its ellipsis, never over the label. `onink` is for an ink ground (paper words and rule); `stacked` drops the label
* under the heading, and so does a heading narrower than 520px (a phone). Slotted content (a button) sits at the very end of the row.
*
* @element mc-section-heading
* @attr label - The heading, already translated.
* @attr right - The label at the right end (capitals), or none.
* @attr onink - Draws in paper on an ink ground.
* @attr stacked - The right label drops under the heading.
* @slot - A control at the row's end.
*/
var McSectionHeading = class extends i$3 {
	static styles = [McSectionHeadingStyles];
	static properties = {
		label: { type: String },
		right: { type: String },
		onink: {
			type: Boolean,
			reflect: true
		},
		stacked: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.right = "";
		this.onink = false;
		this.stacked = false;
	}
	render() {
		return b`<div class="row">
        <span class="title">${this.label}</span>
        <span class="rule"></span>
        ${this.right && !this.stacked ? b`<span class="label right">${this.right}</span>` : ""}
        <slot></slot>
      </div>
      ${this.right ? b`<div class="label stack">${this.right}</div>` : ""}`;
	}
};
// ../ui/src/components/layout/mc-section-heading/mc-section-heading.ts
if (!customElements.get("mc-section-heading")) customElements.define("mc-section-heading", McSectionHeading);
// ../ui/src/components/layout/mc-step-ticks/mc-step-ticks.styles.ts
var McStepTicksStyles = i$6`
  :host {
    display: flex;
    gap: 4px;
    width: var(--ticks-width, 140px);
    height: var(--ticks-height, 10px);
  }
  .tick {
    flex: 1;
    background: var(--mc-fill-paper);
    opacity: 0.3;
  }
  .tick[data-on] {
    background: var(--mc-fill-caution);
    opacity: 1;
  }
`;
// ../ui/src/components/layout/mc-step-ticks/McStepTicks.ts
/**
* # Step ticks
* A strip of `count` equal ticks, the first `filled` of them in caution yellow: where the player is in a run of steps. The
* state is the fill and the `aria-label` ("Lesson 1 of 5"), so it never rests on colour alone: an empty tick is a paler
* outline-free block, a filled one is solid. Its width is `--ticks-width` (140px), its height `--ticks-height` (10px).
*
* @element mc-step-ticks
* @attr count - How many ticks.
* @attr filled - How many are filled, from the first.
* @attr label - The strip's accessible name, already translated.
*/
var McStepTicks = class extends i$3 {
	static styles = [McStepTicksStyles];
	static properties = {
		count: { type: Number },
		filled: { type: Number },
		label: { type: String }
	};
	constructor() {
		super();
		this.count = 0;
		this.filled = 0;
		this.label = "";
	}
	connectedCallback() {
		super.connectedCallback();
		this.setAttribute("role", "img");
	}
	updated() {
		if (this.label) this.setAttribute("aria-label", this.label);
		else this.removeAttribute("aria-label");
	}
	render() {
		return b`${Array.from({ length: Math.max(0, this.count) }, (_, index) => index < this.filled).map((on) => b`<span class="tick" ?data-on=${on}></span>`)}`;
	}
};
// ../ui/src/components/layout/mc-step-ticks/mc-step-ticks.ts
if (!customElements.get("mc-step-ticks")) customElements.define("mc-step-ticks", McStepTicks);
// ../ui/src/components/mc-qr-code/mc-qr-code.styles.ts
var McQrCodeStyles = i$6`
  :host {
    display: block;
    width: var(--qr-size, 220px);
    max-width: 100%;
    aspect-ratio: 1;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .light {
    fill: var(--mc-fill-paper);
  }
  .dark {
    fill: var(--mc-fill-ink);
  }
`;
// ../ui/src/components/mc-qr-code/McQrCode.ts
/**
* # QR code
* A QR code drawn as one SVG path, scaled to the room it has, with a four-module quiet zone in the paper colour so a
* phone camera reads it on any ground. The element encodes nothing: it draws the modules it is given (`rows`, one string
* of "1" (dark) and "0" (light) per row), so a client chooses its own encoder. It carries a text label for assistive
* technology.
*
* @element mc-qr-code
* @attr label - What the code is, as assistive text (the link it opens).
* @prop rows - The modules, one string per row.
*/
var McQrCode = class extends i$3 {
	static styles = [McQrCodeStyles];
	static properties = {
		rows: { attribute: false },
		label: { type: String }
	};
	constructor() {
		super();
		this.rows = [];
		this.label = "";
	}
	render() {
		const size = this.rows.length;
		if (size === 0) return b``;
		const quiet = 4;
		const total = size + 8;
		let path = "";
		this.rows.forEach((row, y) => {
			for (let x = 0; x < row.length;) {
				if (row[x] !== "1") {
					x += 1;
					continue;
				}
				let end = x;
				while (end < row.length && row[end] === "1") end += 1;
				path += `M${x + quiet} ${y + quiet}h${end - x}v1h${x - end}z`;
				x = end;
			}
		});
		return b`<svg viewBox="0 0 ${total} ${total}" role="img" aria-label=${this.label} shape-rendering="crispEdges">
      ${w`<rect width=${total} height=${total} class="light"></rect><path d=${path} class="dark"></path>`}
    </svg>`;
	}
};
// ../ui/src/components/mc-qr-code/mc-qr-code.ts
if (!customElements.get("mc-qr-code")) customElements.define("mc-qr-code", McQrCode);
// ../ui/src/shared/svg-op.ts
/**
* One drawn shape of a drawing (`SvgOp`) as an SVG template: the renderer `mc-controller-diagram` and the Title and lobby icons
* share. `onImageError` hears an `image` op whose picture failed to load (the part says it is missing).
*/
function svgOpTemplate(op, onImageError) {
	if (op.k === "text") return w`<text x=${op.x} y=${op.y} text-anchor=${op.anchor} fill=${op.fill} fill-opacity=${op.alpha ?? 1}
        font-size=${op.size} font-weight=${op.weight} letter-spacing=${op.spacing ?? 0}
        font-family=${`var(--mc-font-${op.font})`}>${op.text}</text>`;
	if (op.k === "image") return w`<image href=${op.href} x=${op.x} y=${op.y} width=${op.w} height=${op.h} @error=${() => onImageError?.(op.href)}></image>`;
	const fill = op.fill ?? "none";
	const stroke = op.stroke ?? "none";
	const width = op.sw ?? 1;
	const opacity = op.alpha ?? 1;
	const dash = op.dash ? `${op.dash[0]} ${op.dash[1]}` : "none";
	switch (op.k) {
		case "rect": return w`<rect x=${op.x} y=${op.y} width=${op.w} height=${op.h} rx=${op.rx ?? 0} fill=${fill} stroke=${stroke} stroke-width=${width} stroke-dasharray=${dash} opacity=${opacity}></rect>`;
		case "circle": return w`<circle cx=${op.cx} cy=${op.cy} r=${op.r} fill=${fill} stroke=${stroke} stroke-width=${width} stroke-dasharray=${dash} opacity=${opacity}></circle>`;
		case "line": return w`<line x1=${op.x1} y1=${op.y1} x2=${op.x2} y2=${op.y2} stroke=${stroke} stroke-width=${width} stroke-dasharray=${dash} opacity=${opacity}></line>`;
		case "path": return w`<path d=${op.d} fill=${fill} stroke=${stroke} stroke-width=${width} stroke-dasharray=${dash} opacity=${opacity}></path>`;
	}
}
// ../ui/src/components/layout/mc-stamp/mc-stamp.styles.ts
var McStampStyles = i$6`
  :host {
    display: inline-flex;
    align-items: center;
    height: var(--stamp-height, 20px);
    padding: 0 var(--stamp-pad, 8px);
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--stamp-size, var(--mc-small-9, 9px));
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    border: 1px solid var(--mc-line-ink);
  }
  :host([tone="heal"]) {
    background: var(--mc-fill-heal);
    color: var(--mc-text-ink-on-hue);
    border-color: transparent;
  }
  :host([tone="red"]) {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    border-color: transparent;
  }
  :host([tone="caution"]) {
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border-color: transparent;
  }
  :host([tone="outline"]) {
    background: none;
    color: var(--mc-text-paper);
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 45%, transparent);
  }
  :host([tone="ink"]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-color: transparent;
  }
`;
// ../ui/src/components/layout/mc-stamp/McStamp.ts
/**
* # Stamp
* A small capitals tag on a flat fill: WIN, LOSE, NEXT, RECOMMENDED, or a lesson's name in a chip. The word is the
* meaning and the tone only the look, so it never rests on colour alone. Decorative: the part that holds it takes any
* press.
*
* @element mc-stamp
* @attr label - The word, already translated.
* @attr tone - heal | red | caution | ink | parchment (default) | outline (paper words in a faint paper outline, for an ink ground): the fill and the ink on it.
*/
var McStamp = class extends i$3 {
	static styles = [McStampStyles];
	static properties = {
		label: { type: String },
		tone: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.tone = "parchment";
	}
	render() {
		return b`<span class="word">${this.label}</span>`;
	}
};
// ../ui/src/components/layout/mc-stamp/mc-stamp.ts
if (!customElements.get("mc-stamp")) customElements.define("mc-stamp", McStamp);
// ../ui/src/components/controls/mc-link-row/mc-link-row.styles.ts
var McLinkRowStyles = [PressBaseStyles, i$6`
    :host {
      min-width: 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 14px;
      min-height: var(--row-height, 64px);
      padding: 10px 14px 10px 16px;
      background: var(--mc-fill-card);
      border: 1.5px solid var(--mc-line-ink);
    }
    :host([emphasis]) .row {
      border: 2.5px solid var(--mc-fill-caution);
    }
    :host([tone="ink"]) {
      color: var(--mc-text-paper);
    }
    :host([tone="ink"]) .row {
      background: var(--mc-fill-ink);
      border: 0;
      outline: 2.5px solid var(--mc-line-paper);
      outline-offset: -1.25px;
      gap: 8px;
      padding: 6px 12px;
      min-height: var(--row-height, 52px);
    }
    :host([tone="ink"]) .heading {
      font-size: var(--heading-size, 12px);
    }
    :host([tone="ink"]) .detail {
      margin-top: 0;
      font-size: 10px;
      line-height: 1.3;
    }
    :host([tone="flat"]) {
      color: var(--mc-text-paper);
    }
    :host([tone="flat"]) .row {
      background: none;
      border: 0;
      border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
      min-height: var(--row-height, 52px);
      padding: 6px 4px 6px 0;
      gap: 8px;
    }
    :host([compact]) .row {
      justify-content: center;
      min-height: var(--row-height, 44px);
      padding: 4px 3px;
      text-align: center;
    }
    :host([compact]) .heading {
      font-size: var(--heading-size, 11px);
      line-height: 1.15;
      overflow-wrap: anywhere;
    }
    :host([disabled]) {
      cursor: default;
    }
    :host([disabled]) .row {
      opacity: var(--mc-disabled-alpha, 0.5);
      border-style: dashed;
      outline-style: dashed;
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .heading {
      font-size: var(--heading-size, 15px);
      font-weight: 800;
      line-height: 1.25;
    }
    .detail {
      margin-top: 3px;
      font-size: 13px;
      line-height: 1.35;
      opacity: 0.75;
    }
    .chev {
      flex: none;
      font-family: var(--mc-font-display);
      font-size: 18px;
    }
    ::slotted([slot="trail"]) {
      flex: none;
    }
  `];
// ../ui/src/components/controls/mc-link-row/McLinkRow.ts
/**
* # Link row
* A card-fill row that is itself a control and leads somewhere: a heading, an optional line under it, a `lead` slot at the
* left (an index badge, a chip) and a `trail` slot at the right that shows a quiet "▸" until something else fills it (a
* ✓ DONE, a NEXT stamp). `emphasis` is the heavy yellow outline of the row the player is steered to. A tap raises
* `action`, as every press control does; the focus route presses it through `click()`.
*
* @element mc-link-row
* @attr heading - The row's title, already translated.
* @attr detail - The line under it, or none.
* @attr tone - The ground: `card` (default), `ink` (an ink row with a paper outline, on the dark Pause panel) or `flat` (no box: a hairline under it, a search result).
* @attr compact - Its heading alone, centred, in a short cell (the heading is the whole row; fill `trail` with an empty element to drop the "▸").
* @attr emphasis - The recommended row: a 2.5px caution outline.
* @prop action - What a tap raises.
* @slot - Under the heading and detail: richer words (an aspect chip and its tagline).
* @slot lead - At the left, before the words.
* @slot trail - At the right (default: a "▸").
* @fires mc-pressed - `PressDetail`.
*/
var McLinkRow = class extends McPress {
	static styles = [McLinkRowStyles];
	static properties = {
		...McPress.properties,
		heading: { type: String },
		detail: { type: String },
		emphasis: {
			type: Boolean,
			reflect: true
		},
		tone: {
			type: String,
			reflect: true
		},
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.heading = "";
		this.detail = "";
		this.emphasis = false;
		this.tone = "card";
		this.compact = false;
	}
	render() {
		return b`<div class="row">
      <slot name="lead"></slot>
      <div class="text">
        ${this.heading ? b`<div class="heading">${this.heading}</div>` : A}
        ${this.detail ? b`<div class="detail">${this.detail}</div>` : A}
        <slot></slot>
      </div>
      <slot name="trail"><span class="chev" aria-hidden="true">▸</span></slot>
    </div>`;
	}
};
// ../ui/src/components/controls/mc-link-row/mc-link-row.ts
if (!customElements.get("mc-link-row")) customElements.define("mc-link-row", McLinkRow);
// ../ui/src/components/controls/mc-dotted-term/mc-dotted-term.styles.ts
var McDottedTermStyles = [PressBaseStyles, i$6`
    :host {
      display: inline;
      /* The press area grows past the line to a touch target; an inline box's padding is hit-tested but takes no room. */
      padding: 12px 1px;
    }
    .word {
      text-decoration: underline dotted;
      text-decoration-thickness: 1.5px;
      text-underline-offset: 3px;
      cursor: pointer;
    }
  `];
// ../ui/src/components/controls/mc-dotted-term/mc-dotted-term.types.ts
/** The event a mouse over a term, and leaving it, raises. */
var TERM_HOVER_EVENT = "mc-term-hover";
// ../ui/src/components/controls/mc-dotted-term/McDottedTerm.ts
/**
* # Dotted term
* A word in running text that has a definition: underlined with a dotted rule, and a press control (a tap raises
* `action`; the focus route presses it through `click()`). A mouse over it raises `mc-term-hover` `{ over: true }` and
* leaving it `{ over: false }`, so the text that holds it can open and close the definition on a desktop; a finger raises
* none. It is inline, and its press area grows past the line to a touch target.
*
* @element mc-dotted-term
* @attr label - The word as it reads in the sentence.
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
* @fires mc-term-hover - `{ over }` (`TermHoverDetail`), the mouse only.
*/
var McDottedTerm = class extends McPress {
	static styles = [McDottedTermStyles];
	static properties = {
		...McPress.properties,
		label: { type: String }
	};
	constructor() {
		super();
		this.label = "";
	}
	connectedCallback() {
		super.connectedCallback();
		this.addEventListener("pointerenter", this.#enter);
		this.addEventListener("pointerleave", this.#leave);
	}
	disconnectedCallback() {
		this.removeEventListener("pointerenter", this.#enter);
		this.removeEventListener("pointerleave", this.#leave);
		super.disconnectedCallback();
	}
	#hover(over) {
		this.dispatchEvent(new CustomEvent(TERM_HOVER_EVENT, {
			detail: { over },
			bubbles: true,
			composed: true
		}));
	}
	#enter = (event) => {
		if (event.pointerType === "mouse") this.#hover(true);
	};
	#leave = (event) => {
		if (event.pointerType === "mouse") this.#hover(false);
	};
	render() {
		return b`<span class="word">${this.label}</span>`;
	}
};
// ../ui/src/components/controls/mc-dotted-term/mc-dotted-term.ts
if (!customElements.get("mc-dotted-term")) customElements.define("mc-dotted-term", McDottedTerm);
// ../ui/src/components/layout/mc-term-tip/mc-term-tip.styles.ts
/**
* The host is a zero-size box at the corner of the text that holds it; the plate is placed from it in absolute pixels,
* over everything else on the page (z-index), with no backdrop.
*/
var McTermTipStyles = i$6`
  :host {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    z-index: 2000;
    display: block;
    font-family: var(--mc-font-body);
  }
  .plate {
    position: absolute;
    box-sizing: border-box;
    padding: 10px 12px 13px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-bottom: 3px solid var(--mc-fill-caution, #f5c518);
    outline: 2px solid var(--mc-fill-ink);
    text-align: left;
    font-weight: 400;
    text-transform: none;
    letter-spacing: 0;
  }
  .arrow {
    position: absolute;
    width: 0;
    height: 0;
    border-left: 8px solid transparent;
    border-right: 8px solid transparent;
  }
  .plate[data-above="false"] .arrow {
    top: -8px;
    border-bottom: 8px solid var(--mc-fill-ink);
  }
  .plate[data-above="true"] .arrow {
    bottom: -11px;
    border-top: 8px solid var(--mc-fill-ink);
  }
  .heading {
    margin: 0 0 6px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 16px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .body {
    margin: 0 0 8px;
    font-size: 13px;
    line-height: 1.4;
    opacity: 0.85;
  }
  .link {
    all: unset;
    display: block;
    box-sizing: border-box;
    width: calc(100% + 24px);
    margin: 0 -12px -13px;
    padding: 10px 12px 13px;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-caution, #f5c518);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
`;
// ../ui/src/components/layout/mc-term-tip/mc-term-tip.types.ts
/** The event a tap on the tip's link raises. */
var TERM_LINK_EVENT = "mc-term-link";
// ../ui/src/components/layout/mc-term-tip/McTermTip.ts
/**
* # Term tip
* A glossary definition on an ink plate under (or over) the word it explains: the term's name, one definition and a
* caution-ruled link to the rules glossary, with an arrow at the word. It has no backdrop: the text that holds it closes it
* (the mouse leaving word and plate, a tap elsewhere), so a tap outside reaches whatever is under it. Placement follows
* `tipPlacement` in the screen's own pixels, drawn from where this element sits (put it inside a `position: relative` box
* with no clipping between it and the page); the shared `AnchoredPlateController` measures on every update, a resize, a
* scroll and any change in the size of the host, the anchor or the plate (a font or text reflow with no window event).
*
* Mount it only while a term is open.
*
* @element mc-term-tip
* @prop anchor - The word the tip points at.
* @attr heading - The term's name, already translated.
* @attr body - The definition (with its source), already translated.
* @attr link-label - The glossary link's words.
* @attr link-stop - The link's focus stop key (`data-stop`).
* @fires mc-term-link - A tap, or Enter on its stop, on the link.
*/
var McTermTip = class extends i$3 {
	static styles = [McTermTipStyles];
	static properties = {
		anchor: { attribute: false },
		heading: { type: String },
		body: { type: String },
		linkLabel: {
			type: String,
			attribute: "link-label"
		},
		linkStop: {
			type: String,
			attribute: "link-stop"
		}
	};
	/** Where the plate was last placed (null: hidden). Not reactive: the plate is written straight to its style. */
	place = null;
	constructor() {
		super();
		this.anchor = null;
		this.heading = "";
		this.body = "";
		this.linkLabel = "";
		this.linkStop = "";
	}
	/** Coordinates here are the viewport's, turned into offsets from this element's own corner. */
	anchored = new AnchoredPlateController(this, {
		plate: () => this.renderRoot.querySelector(".plate"),
		anchor: () => this.anchor,
		measure: () => this.#measure()
	});
	/** Settles the plate where `tipPlacement` says, as offsets from this element's own corner. */
	#measure() {
		const plate = this.renderRoot.querySelector(".plate");
		if (!plate) return;
		const target = this.anchored.anchorRect();
		if (!target) {
			this.place = null;
			plate.style.visibility = "hidden";
			return;
		}
		const origin = this.getBoundingClientRect();
		const screen = {
			x: 0,
			y: 0,
			width: window.innerWidth,
			height: window.innerHeight
		};
		const width = tipWidthFor(screen.width);
		plate.style.width = `${width}px`;
		const laid = tipPlacement({
			x: target.x,
			y: target.y,
			width: target.width,
			height: target.height
		}, plate.offsetHeight, screen, width);
		const next = {
			x: laid.panel.x - origin.x,
			y: laid.panel.y - origin.y,
			width,
			arrowX: laid.arrowX - laid.panel.x - 7,
			above: laid.above,
			arrow: laid.arrow
		};
		if (samePlacement(this.place, next)) {
			plate.style.visibility = "";
			return;
		}
		this.place = next;
		plate.style.left = `${next.x}px`;
		plate.style.top = `${next.y}px`;
		plate.style.width = `${next.width}px`;
		plate.style.visibility = "";
		plate.dataset.above = next.above ? "true" : "false";
		const arrow = this.renderRoot.querySelector(".arrow");
		if (arrow) {
			arrow.style.display = next.arrow ? "" : "none";
			arrow.style.left = `${next.arrowX}px`;
		}
	}
	#link = () => {
		this.dispatchEvent(new CustomEvent(TERM_LINK_EVENT, {
			bubbles: true,
			composed: true
		}));
	};
	render() {
		return b`<div class="plate" data-above="false" style="left: 0px; top: 0px; visibility: hidden">
      <span class="arrow" style="display: none"></span>
      <h3 class="heading">${this.heading}</h3>
      <p class="body">${this.body}</p>
      <button
        type="button"
        class="link"
        tabindex="-1"
        data-stop=${this.linkStop || A}
        ${tapped(this.#link, void 0, { click: true })}
      >
        ${this.linkLabel}
      </button>
    </div>`;
	}
};
// ../ui/src/components/layout/mc-term-tip/mc-term-tip.ts
if (!customElements.get("mc-term-tip")) customElements.define("mc-term-tip", McTermTip);
// ../ui/src/components/layout/mc-term-text/mc-term-text.styles.ts
var McTermTextStyles = i$6`
  :host {
    display: block;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  /* The tip is placed from this box's corner and must not be clipped by it. */
  .text {
    position: relative;
    font-size: var(--term-size, 14px);
    line-height: 1.5;
  }
  p {
    margin: 0;
  }
  p + p {
    margin-top: 0.6em;
  }
`;
// ../ui/src/components/layout/mc-term-text/McTermText.ts
/** How long a mouse may be off a word and its tip before the tip closes: time to cross the gap between them. */
var LEAVE_MS = 220;
/**
* # Term text
* A sentence with glossary terms in it: each term that has a tip is a dotted word (`mc-dotted-term`, a focus stop
* `<stop-prefix><id>`) that opens its definition on an ink plate (`mc-term-tip`). A mouse over the word opens it and
* leaving word and plate closes it; a tap, or Enter on the stop, toggles it; a press anywhere else closes it. The open
* term is this element's own state, told to its owner (`mc-term-tip-change`) so Escape can close the tip before it leaves
* the screen (`closeTip()`). The tip's link raises `mc-term-glossary`.
*
* A term with no tip reads as plain words. Paragraph breaks are a gap, line breaks a `<br>`.
*
* @element mc-term-text
* @prop runs - The sentence (`McTermRun`s).
* @prop tips - The tips by term id (`McTermTipContent`).
* @attr stop-prefix - What a term's focus stop key starts with (`term:`).
* @attr link-stop - The open tip link's focus stop key (`tip-link`).
* @fires mc-term-tip-change - `{ id }`: the open term, or null.
* @fires mc-term-glossary - `{ id, heading }`: the tip's glossary link was pressed.
*/
var McTermText = class extends i$3 {
	static styles = [McTermTextStyles];
	static properties = {
		runs: { attribute: false },
		tips: { attribute: false },
		stopPrefix: {
			type: String,
			attribute: "stop-prefix"
		},
		linkStop: {
			type: String,
			attribute: "link-stop"
		},
		open: { state: true }
	};
	#leaving;
	constructor() {
		super();
		this.runs = [];
		this.tips = {};
		this.stopPrefix = "term:";
		this.linkStop = "tip-link";
		this.open = null;
	}
	connectedCallback() {
		super.connectedCallback();
		window.addEventListener("pointerdown", this.#outside, true);
	}
	disconnectedCallback() {
		window.removeEventListener("pointerdown", this.#outside, true);
		clearTimeout(this.#leaving);
		super.disconnectedCallback();
	}
	/** Closes the open tip; true when one was open (Escape then stays on the screen). */
	closeTip() {
		if (this.open === null) return false;
		this.#set(null);
		return true;
	}
	#set(id) {
		clearTimeout(this.#leaving);
		if (this.open === id) return;
		this.open = id;
		this.dispatchEvent(new CustomEvent("mc-term-tip-change", {
			detail: { id },
			bubbles: true,
			composed: true
		}));
	}
	/** The term whose word or tip a pointer event came from, by the id its element carries. */
	#termOf(event) {
		for (const node of event.composedPath()) if (node instanceof HTMLElement && node.dataset.term) return node.dataset.term;
		return null;
	}
	#pressed = (event) => {
		const id = this.#termOf(event);
		if (id === null) return;
		event.stopPropagation();
		this.#set(this.open === id ? null : id);
	};
	#hover = (event) => {
		event.stopPropagation();
		const id = this.#termOf(event);
		if (id === null) return;
		if (event.detail.over) this.#set(id);
		else this.#later();
	};
	#later() {
		clearTimeout(this.#leaving);
		this.#leaving = setTimeout(() => this.#set(null), LEAVE_MS);
	}
	/** A press anywhere that is neither the open word nor its tip closes the tip. */
	#outside = (event) => {
		if (this.open === null) return;
		if (!event.composedPath().some((node) => node instanceof HTMLElement && node.dataset.term === this.open)) this.#set(null);
	};
	#link = (event) => {
		event.stopPropagation();
		const id = this.open;
		const tip = id === null ? void 0 : this.tips[id];
		if (id === null || !tip) return;
		this.dispatchEvent(new CustomEvent("mc-term-glossary", {
			detail: {
				id,
				heading: tip.heading
			},
			bubbles: true,
			composed: true
		}));
	};
	#run(run) {
		if (run.kind === "text") return b`<span>${run.text}</span>`;
		if (run.kind === "break") return b`<br />`;
		if (!this.tips[run.id]) return b`<span>${run.label}</span>`;
		return b`<mc-dotted-term
      data-term=${run.id}
      .stop=${`${this.stopPrefix}${run.id}`}
      .action=${run.id}
      label=${run.label}
    ></mc-dotted-term>`;
	}
	/** Splits the runs at paragraph breaks. */
	#paragraphs() {
		const paragraphs = [[]];
		for (const run of this.runs) if (run.kind === "break" && run.paragraph) paragraphs.push([]);
		else paragraphs[paragraphs.length - 1].push(run);
		return paragraphs.filter((paragraph) => paragraph.length > 0);
	}
	render() {
		const open = this.open;
		const tip = open === null ? void 0 : this.tips[open];
		const anchor = open === null ? null : this.renderRoot.querySelector(`mc-dotted-term[data-term="${open}"]`);
		return b`<div class="text" @mc-pressed=${this.#pressed} @mc-term-hover=${this.#hover}>
      ${this.#paragraphs().map((paragraph) => b`<p>${paragraph.map((run) => this.#run(run))}</p>`)}
      ${tip && anchor ? b`<mc-term-tip
              data-term=${open}
              .anchor=${anchor}
              heading=${tip.heading}
              body=${tip.body}
              link-label=${tip.linkLabel}
              link-stop=${this.linkStop}
              @pointerenter=${() => clearTimeout(this.#leaving)}
              @pointerleave=${(event) => {
			if (event.pointerType === "mouse") this.#later();
		}}
              @mc-term-link=${this.#link}
            ></mc-term-tip>` : A}
    </div>`;
	}
};
// ../ui/src/components/layout/mc-term-text/mc-term-text.ts
if (!customElements.get("mc-term-text")) customElements.define("mc-term-text", McTermText);
// ../ui/src/components/mc-filter-bar/mc-filter-bar.styles.ts
/**
* Chips side by side, wrapping to the next row; rows past a limit are cut off rather than spilling over the list. The
* sort selector sits at the end of the last row, pushed to the right.
*/
var McFilterBarStyles = i$6`
  :host {
    display: block;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    align-items: stretch;
    overflow: hidden;
  }
  /* A rail: one row that scrolls sideways under a finger or a wheel, its scrollbar out of sight. */
  .bar.rail {
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .bar.rail::-webkit-scrollbar {
    display: none;
  }
  .split {
    display: flex;
    flex: 0 0 auto;
    max-width: 100%;
  }
  .split .info {
    flex: 0 0 auto;
  }
  .chip {
    display: block;
    flex: 0 0 auto;
    max-width: 100%;
  }
  .sheet {
    display: block;
    flex: 0 0 auto;
    padding: 0 6px;
  }
  .sort {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    font: 800 var(--mc-small-10, 10px) var(--mc-font-body);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-ink);
  }
  select {
    min-height: 44px;
    padding: 0 12px;
    font: 800 var(--mc-chip-size, 11px) var(--mc-font-body);
    color: var(--mc-text-ink);
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    border-radius: 0;
  }
`;
// ../ui/src/components/mc-filter-bar/McFilterBar.ts
/**
* # Filter bar
* A row of `mc-filter-chip`s with an optional sort selector and an optional button that opens a filter sheet. Two
* layouts from one component: a wrapping one (chips as wide as their words, no row limit: the default) and a packed one
* (chips at the widths the client measured, wrapped into at most `rows` rows of `row-height`; what does not fit is left
* out and the search box still finds it). Presentational: the client holds the filter and the sort, and answers each
* event with new properties. Pressed only by a tap.
*
* @element mc-filter-bar
* @prop chips - The chips, in order (`FilterChip`).
* @prop sort - A sort selector (`FilterSort`); none when absent.
* @attr sheet-label - The filter sheet button word; no button when empty.
* @attr prefix - Put before a chip id in its `data-key` and in the reported key ("chip:").
* @attr rows - The most rows shown; 0 wraps without a limit.
* @attr row-height - A row height in px; 0 lets a chip be as tall as its own minimum.
* @attr gap - The space between chips and rows in px (8).
* @attr rail - One row that scrolls sideways instead of wrapping (a phone's chip strip).
* @fires mc-activate - A tap on a chip: `detail.key` is `prefix + id`, `detail.id` the chip id.
* @fires mc-info - A tap on a chip's info segment (`FilterChip.info`): `detail.key` is `prefix + id`, `detail.id` the chip id.
* @fires mc-sort - `detail.value`: another sort was chosen.
* @fires mc-filter-sheet - The filter sheet button was tapped.
*/
/** A split chip's info segment: a full touch target. */
var INFO_WIDTH = 44;
var McFilterBar = class extends i$3 {
	static styles = [ThemeStyles, McFilterBarStyles];
	static properties = {
		chips: { attribute: false },
		sort: { attribute: false },
		sheetLabel: {
			type: String,
			attribute: "sheet-label"
		},
		prefix: { type: String },
		rows: { type: Number },
		rowHeight: {
			type: Number,
			attribute: "row-height"
		},
		gap: { type: Number },
		rail: {
			type: Boolean,
			reflect: true
		},
		stops: { type: Boolean }
	};
	constructor() {
		super();
		this.chips = [];
		this.sort = void 0;
		this.sheetLabel = "";
		this.prefix = "chip:";
		this.rows = 0;
		this.rowHeight = 0;
		this.gap = 8;
		this.rail = false;
		this.stops = false;
	}
	/** The element that scrolls sideways (a `rail` bar), for a focus stop that must bring a chip into view. */
	get scroller() {
		return this.renderRoot.querySelector(".bar");
	}
	/** The element drawn for a key (a chip), for a screen focus stops. A chip the row limit cut off is not there to focus. */
	elementOf(key) {
		const found = this.renderRoot.querySelector(`[data-key="${CSS.escape(key)}"]`);
		return found && !found.hasAttribute("clipped") ? found : null;
	}
	/** Marks the chips that fall past the last allowed row: hidden from the eye and the focus ring both. */
	#resize = null;
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => this.#markClipped());
			this.#resize.observe(this);
		}
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#resize?.disconnect();
		this.#resize = null;
	}
	async updated() {
		this.#markClipped();
		await Promise.all([...this.renderRoot.querySelectorAll(".chip")].map((c) => c.updateComplete));
		this.#markClipped();
	}
	#markClipped() {
		const bar = this.renderRoot.querySelector(".bar");
		if (!bar) return;
		const limited = this.rows > 0 && this.rowHeight > 0;
		const bottom = bar.getBoundingClientRect().top + bar.clientHeight;
		for (const chip of bar.querySelectorAll(".chip")) {
			const cut = limited && chip.getBoundingClientRect().bottom > bottom + .5;
			chip.toggleAttribute("clipped", cut);
			if (cut) chip.style.visibility = "hidden";
			else if (chip.style.visibility) chip.style.visibility = "";
		}
	}
	#emit(name, detail = {}) {
		this.dispatchEvent(new CustomEvent(name, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	render() {
		const { rowHeight, gap, rows, sort } = this;
		const limit = rows > 0 && rowHeight > 0 ? `;max-height:${rows * rowHeight + (rows - 1) * gap}px` : "";
		const cell = rowHeight > 0 ? `height:${rowHeight}px` : "min-height:44px";
		return b`<div class=${this.rail ? "bar rail" : "bar"} role="group" style=${`gap:${gap}px${limit}`}>
      ${c(this.chips, (chip) => chip.id, (chip) => {
			const key = this.prefix + chip.id;
			const main = b`<mc-filter-chip
            class="chip"
            data-key=${key}
            data-stop=${this.stops ? key : A}
            style=${`${chip.width !== void 0 ? `width:${chip.width}px;` : ""}${cell}`}
            .label=${chip.label}
            .count=${chip.count}
            .value=${key}
            .mark=${chip.mark ?? true}
            .tint=${chip.tint}
            ?selected=${chip.selected}
            ?disabled=${chip.disabled !== void 0 && chip.disabled !== false}
            .reason=${typeof chip.disabled === "string" ? chip.disabled : ""}
            @mc-activate=${(event) => {
				event.stopPropagation();
				this.#emit("mc-activate", {
					key,
					id: chip.id
				});
			}}
          ></mc-filter-chip>`;
			const info = chip.info;
			if (!info) return main;
			return b`<span class="split"
            >${main}<mc-button
              class="info"
              data-key=${`${key}:info`}
              style=${`${cell};width:${INFO_WIDTH}px${chip.tint ? `;--mc-tint-fill:color-mix(in srgb, ${chip.tint.fill} 78%, black);--mc-tint-ink:${chip.tint.ink}` : ""}`}
              kind="secondary"
              label="i"
              aria-label=${info.label}
              ?selected=${info.open}
              @mc-press=${(event) => {
				event.stopPropagation();
				this.#emit("mc-info", {
					key,
					id: chip.id
				});
			}}
            ></mc-button
          ></span>`;
		})}
      ${this.sheetLabel ? b`<mc-button
              class="sheet"
              kind="secondary"
              data-key="filter-sheet"
              style=${cell}
              .label=${this.sheetLabel}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.#emit("mc-filter-sheet");
		}}
            ></mc-button>` : A}
      ${sort ? b`<label class="sort"
              >${sort.label}
              <select
                .value=${sort.value}
                @change=${(event) => this.#emit("mc-sort", { value: event.target.value })}
              >
                ${sort.options.map((option) => b`<option value=${option.value} ?selected=${option.value === sort.value}>
                      ${option.label}
                    </option>`)}
              </select></label
            >` : A}
    </div>`;
	}
};
// ../ui/src/components/mc-filter-bar/mc-filter-bar.ts
if (!customElements.get("mc-filter-bar")) customElements.define("mc-filter-bar", McFilterBar);
// ../ui/src/components/mc-popup-button/mc-popup-button.styles.ts
var McPopupButtonStyles = i$6`
  :host {
    display: block;
    position: relative;
    min-width: 0;
    height: 100%;
  }
  mc-button {
    height: 100%;
    --mc-button-size: var(--popup-button-size, 12px);
  }
`;
// ../ui/src/components/mc-popup-button/McPopupButton.ts
/**
* # Popup button
* A pop-up's button: an `mc-button` that reports its press as `mc-activate`, with the key or pad glyph hung on it while
* a keyboard or pad is the input in use. The inner button carries `data-stop` (the focus route's key).
*
* @element mc-popup-button
* @attr display - A Bangers label.
* @cssprop --popup-button-size - The label size (12px).
* @fires mc-activate - `detail.key`: the button was pressed.
*/
var McPopupButton = class extends i$3 {
	static styles = [ThemeStyles, McPopupButtonStyles];
	static properties = {
		button: { attribute: false },
		glyph: { attribute: false },
		display: { type: Boolean }
	};
	constructor() {
		super();
		this.button = null;
		this.glyph = null;
		this.display = false;
	}
	willUpdate() {
		this.style.setProperty("--mc-label-shift", `${glyphLabelShift(this.glyph ?? void 0)}px`);
	}
	#press = () => {
		if (!this.button) return;
		this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: this.button.key },
			bubbles: true,
			composed: true
		}));
	};
	render() {
		const b$2 = this.button;
		if (!b$2) return A;
		const g = this.glyph;
		return b`<mc-button
        data-stop=${b$2.key}
        kind=${b$2.kind}
        ?display=${this.display}
        .label=${b$2.label}
        ?selected=${b$2.selected ?? false}
        ?disabled=${b$2.disabled !== void 0}
        .reason=${b$2.disabled ?? ""}
        @mc-press=${this.#press}
      ></mc-button>
      ${g ? b`<mc-glyph-hint .glyph=${g}></mc-glyph-hint>` : A}`;
	}
};
// ../ui/src/components/mc-popup-button/mc-popup-button.ts
if (!customElements.get("mc-popup-button")) customElements.define("mc-popup-button", McPopupButton);
// ../ui/src/components/mc-language-option/mc-language-option.styles.ts
var McLanguageOptionStyles = i$6`
  :host {
    display: block;
    height: var(--row-h, 44px);
  }
  mc-popup-button {
    --mc-button-size: 13px;
  }
`;
// ../ui/src/components/mc-language-option/McLanguageOption.ts
/**
* # Language option
* One row of the card language list: the language's name as a button, the current one marked.
*
* @element mc-language-option
* @fires mc-activate - `detail.key`: the option was pressed.
*/
var McLanguageOption = class extends i$3 {
	static styles = [ThemeStyles, McLanguageOptionStyles];
	static properties = { option: { attribute: false } };
	constructor() {
		super();
		this.option = null;
	}
	render() {
		return this.option ? b`<mc-popup-button .button=${this.option}></mc-popup-button>` : A;
	}
};
// ../ui/src/components/mc-language-option/mc-language-option.ts
if (!customElements.get("mc-language-option")) customElements.define("mc-language-option", McLanguageOption);
// ../ui/src/components/mc-language-menu/mc-language-menu.styles.ts
var McLanguageMenuStyles = i$6`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-void) calc(var(--mc-scrim, 0.7) * 100%), transparent);
  }
  .list {
    position: absolute;
    left: var(--box-x);
    top: var(--box-y);
    width: var(--box-w);
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-paper);
  }
  .note {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(520px, calc(100% - 48px));
    max-height: calc(100% - 16px);
    overflow-y: auto;
    padding: 24px;
    background: var(--mc-fill-paper);
    border: 4px solid var(--mc-line-ink);
  }
  :host([phone]) .note {
    width: min(520px, calc(100% - 16px));
    padding: 16px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding-bottom: 8px;
    margin-bottom: 10px;
    border-bottom: 2px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 22px;
    text-transform: uppercase;
  }
  .close {
    width: 44px;
    height: 44px;
    margin-right: -8px;
  }
  p {
    margin: 0 0 10px;
    font-size: 15px;
    line-height: 1.25;
    opacity: 0.92;
  }
  :host([phone]) p {
    font-size: 13px;
  }
  .links {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 14px;
  }
  .links mc-popup-button {
    height: 44px;
  }
`;
// ../ui/src/components/mc-language-menu/McLanguageMenu.ts
/**
* # Language menu
* What the card language button opens: a dropdown of languages under the button, or on a native install the "Other
* languages" note with its links. A scrim dims the screen under it; a tap on the scrim is the way out.
*
* @element mc-language-menu
* @attr phone - A phone layout (reflected from the model).
* @fires mc-activate - `detail.key`: a language, a link, the close button, or `outside` (the scrim was tapped).
*/
var McLanguageMenu = class extends i$3 {
	static styles = [ThemeStyles, McLanguageMenuStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#stopScrim = null;
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	willUpdate() {
		const m = this.model;
		this.phone = m?.phone ?? false;
		if (!m) return;
		this.style.setProperty("--mc-scrim", String(m.scrim));
		this.style.setProperty("--box-x", `${m.box.x}px`);
		this.style.setProperty("--box-y", `${m.box.y}px`);
		this.style.setProperty("--box-w", `${m.box.width}px`);
		this.style.setProperty("--row-h", `${m.rowHeight}px`);
	}
	updated() {
		if (this.#stopScrim) return;
		const scrim = this.renderRoot.querySelector(".scrim");
		if (!scrim) return;
		this.#stopScrim = onTap(scrim, () => this.dispatchEvent(new CustomEvent("mc-activate", {
			detail: { key: "outside" },
			bubbles: true,
			composed: true
		})));
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#stopScrim?.();
		this.#stopScrim = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="scrim"></div>
      ${m.mode === "list" ? this.#list(m) : this.#note(m)}`;
	}
	#list(m) {
		return b`<div class="list">
      ${c(m.rows, (row) => row.key, (row) => b`<mc-language-option .option=${row}></mc-language-option>`)}
    </div>`;
	}
	#note(m) {
		const note = m.note;
		if (!note) return A;
		return b`<div class="note">
      <div class="head">
        <span class="title">${note.title}</span>
        <div class="close"><mc-popup-button .button=${note.close}></mc-popup-button></div>
      </div>
      ${note.paragraphs.map((text) => b`<p>${text}</p>`)}
      <div class="links">
        ${c(note.links, (link) => link.key, (link) => b`<mc-popup-button .button=${link}></mc-popup-button>`)}
      </div>
    </div>`;
	}
};
// ../ui/src/components/mc-language-menu/mc-language-menu.ts
if (!customElements.get("mc-language-menu")) customElements.define("mc-language-menu", McLanguageMenu);
// ../ui/src/components/mc-report-step/mc-report-step.styles.ts
var McReportStepStyles = i$6`
  :host {
    display: block;
  }
  h3 {
    margin: 0 0 6px;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  :host([phone]) h3 {
    font-size: 11px;
  }
  p {
    margin: 0 0 10px;
    font-size: 15px;
    line-height: 1.25;
    opacity: 0.9;
  }
  :host([phone]) p {
    font-size: 14px;
  }
  .row {
    display: flex;
    gap: 10px;
    margin-bottom: 10px;
  }
  .row:last-child {
    margin-bottom: 0;
  }
  .row mc-popup-button {
    flex: 1;
    height: 44px;
  }
`;
// ../ui/src/components/mc-report-step/McReportStep.ts
/**
* # Report step
* One numbered step of "Report an issue": a heading, what to do in a sentence or two, and rows of buttons.
*
* @element mc-report-step
* @attr phone - A phone's smaller type (reflected).
* @fires mc-activate - `detail.key`: one of the step's buttons was pressed.
*/
var McReportStep = class extends i$3 {
	static styles = [ThemeStyles, McReportStepStyles];
	static properties = {
		step: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.step = null;
		this.phone = false;
	}
	render() {
		const step = this.step;
		if (!step) return A;
		return b`<h3>${step.title}</h3>
      <p>${step.body}</p>
      ${c(step.rows, (row) => row.map((button) => button.key).join("|"), (row) => b`<div class="row">
            ${c(row, (button) => button.key, (button) => b`<mc-popup-button .button=${button}></mc-popup-button>`)}
          </div>`)}`;
	}
};
// ../ui/src/components/mc-report-step/mc-report-step.ts
if (!customElements.get("mc-report-step")) customElements.define("mc-report-step", McReportStep);
// ../ui/src/components/mc-report-issue/mc-report-issue.styles.ts
var McReportIssueStyles = i$6`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-void) calc(var(--mc-scrim, 0.7) * 100%), transparent);
  }
  .box {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(560px, calc(100% - 48px));
    max-height: calc(100% - 16px);
    overflow-y: auto;
    padding: 24px;
    background: var(--mc-fill-paper);
    border: 4px solid var(--mc-line-ink);
    animation: rise 180ms cubic-bezier(0.5, 1, 0.89, 1);
  }
  :host([columns="2"]) .box {
    width: min(860px, calc(100% - 48px));
  }
  :host([phone]) .box {
    width: min(560px, calc(100% - 16px));
    padding: 16px;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translate(-50%, calc(-50% + 40px));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .box {
      animation: none;
    }
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding-bottom: 8px;
    margin-bottom: 10px;
    border-bottom: 2px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 22px;
    text-transform: uppercase;
  }
  .close {
    width: 44px;
    height: 44px;
    margin-right: -8px;
  }
  .steps {
    display: flex;
    gap: 24px;
  }
  .col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .feedback {
    margin: 12px 0 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.25;
  }
`;
// ../ui/src/components/mc-report-issue/McReportIssue.ts
/**
* # Report an issue
* The dialog behind the Report button: take a screenshot, save the log, tell us about it. Each step is an
* `mc-report-step`; a screen that is wide but short sets them in two columns. A scrim dims the screen under it.
*
* @element mc-report-issue
* @attr columns - 1 or 2 (reflected from the model).
* @attr phone - A phone layout (reflected).
* @fires mc-activate - `detail.key`: a step's button or the close button.
*/
var McReportIssue = class extends i$3 {
	static styles = [ThemeStyles, McReportIssueStyles];
	static properties = {
		model: { attribute: false },
		columns: {
			type: Number,
			reflect: true
		},
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.columns = 1;
		this.phone = false;
	}
	willUpdate() {
		this.columns = this.model?.columns ?? 1;
		this.phone = this.model?.phone ?? false;
		if (this.model) this.style.setProperty("--mc-scrim", String(this.model.scrim));
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const columns = m.columns === 2 ? [m.steps.slice(0, 2), m.steps.slice(2)] : [m.steps];
		return b`<div class="scrim"></div>
      <div class="box">
        <div class="head">
          <span class="title">${m.title}</span>
          <div class="close">
            <mc-popup-button .button=${m.close} .glyph=${m.glyphs?.[m.close.key] ?? null}></mc-popup-button>
          </div>
        </div>
        <div class="steps">
          ${columns.map((steps) => b`<div class="col">
                ${steps.map((step) => b`<mc-report-step .step=${step} ?phone=${m.phone}></mc-report-step>`)}
              </div>`)}
        </div>
        ${m.feedback === "" ? A : b`<p class="feedback" role="status">${m.feedback}</p>`}
      </div>`;
	}
};
// ../ui/src/components/mc-report-issue/mc-report-issue.ts
if (!customElements.get("mc-report-issue")) customElements.define("mc-report-issue", McReportIssue);
// ../ui/src/components/mc-track-row/mc-track-row.styles.ts
var McTrackRowStyles = i$6`
  :host {
    display: flex;
    align-items: center;
    gap: 7px;
    height: var(--mc-track-row-height, 46px);
    padding: 0 10px 0 7px;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  :host([playing]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .disc {
    flex: 0 0 38px;
    height: 38px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--mc-fill-red, #c8102e);
    color: var(--mc-text-paper);
    font-size: 12px;
  }
  :host([playing]) .disc {
    font-size: 15px;
  }
  :host([locked]) {
    outline-color: color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
  }
  :host([locked]) .disc {
    background: color-mix(in srgb, var(--mc-fill-ink) 25%, transparent);
  }
  :host([locked]) .heading {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  .where.alert {
    color: var(--mc-text-red);
    opacity: 1;
  }
  .text {
    min-width: 0;
    flex: 1;
  }
  .heading {
    font-size: 13px;
    font-weight: 800;
    line-height: 1.25;
  }
  .where {
    font-size: 10px;
    opacity: 0.7;
  }
  .heading,
  .where {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
// ../ui/src/components/mc-track-row/McTrackRow.ts
/**
* # Track row
* One song in a list: a red disc (a play triangle, or a note while it plays), the title and where it plays. A tap on it
* (never the lift that ends a swipe) raises `mc-pressed` with its `action`; the focus route's Enter presses it through
* `click()`.
*
* @element mc-track-row
* @attr heading - The song's title, already translated.
* @attr where - Where it plays in the game, already translated.
* @attr locked - Not earned yet: an ink disc, the title dimmed and `where` printed as the red "what opens it" line (reflected).
* @attr mark - The disc's glyph in place of the play triangle or the note (a screen that names its own marks).
* @attr playing - This is the song that is playing: an ink row with a note on its disc (reflected).
* @attr data-stop - Its focus stop's key.
* @prop action - What a tap raises.
* @fires mc-pressed - `PressDetail`.
*/
var McTrackRow = class extends McPress {
	static styles = [ThemeStyles, McTrackRowStyles];
	static properties = {
		...McPress.properties,
		heading: { type: String },
		where: { type: String },
		playing: {
			type: Boolean,
			reflect: true
		},
		locked: {
			type: Boolean,
			reflect: true
		},
		mark: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.where = "";
		this.playing = false;
		this.locked = false;
		this.mark = "";
	}
	render() {
		return b`<span class="disc" aria-hidden="true">${this.mark || (this.playing ? "♪" : "▶")}</span>
      <div class="text">
        <div class="heading">${this.heading}</div>
        <div class=${this.locked ? "where alert" : "where"}>${this.where}</div>
      </div>`;
	}
};
// ../ui/src/components/mc-track-row/mc-track-row.ts
if (!customElements.get("mc-track-row")) customElements.define("mc-track-row", McTrackRow);
// ../ui/src/components/mc-volume-slider/mc-volume-slider.styles.ts
var McVolumeSliderStyles = i$6`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 100%;
    --share: 0;
    --knob: 9px;
  }
  mc-button {
    flex: 0 0 36px;
    height: 100%;
    --mc-button-min-height: 0px;
    --mc-button-size: 12px;
  }
  .track {
    position: relative;
    flex: 1;
    height: 100%;
    min-width: 0;
    cursor: pointer;
    user-select: none;
    touch-action: pan-y;
    -webkit-tap-highlight-color: transparent;
  }
  .bar,
  .fill {
    position: absolute;
    top: calc(50% - 3px);
    left: var(--knob);
    height: 6px;
  }
  .bar {
    right: var(--knob);
    background: var(--mc-fill-ink);
    opacity: 0.22;
  }
  .fill {
    width: calc((100% - var(--knob) * 2) * var(--share));
    background: var(--mc-fill-red, #c8102e);
  }
  .knob {
    position: absolute;
    top: calc(50% - var(--knob));
    left: calc((100% - var(--knob) * 2) * var(--share));
    width: calc(var(--knob) * 2);
    height: calc(var(--knob) * 2);
    border-radius: 50%;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  .label {
    flex: 0 0 50px;
    text-align: right;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
  /* A settings row (with a heading): the words over a line of preview and slider. */
  :host([heading]) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    height: auto;
    color: var(--mc-text-paper);
  }
  :host([dimmed]) {
    opacity: 0.5;
  }
  .words {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .heading {
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .detail {
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.8;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
  }
  .control {
    display: flex;
    flex: 1 1 220px;
    align-items: center;
    gap: 10px;
    height: 44px;
    min-width: 0;
  }
`;
// ../ui/src/components/mc-volume-slider/McVolumeSlider.ts
var KNOB = 9;
/** A press that moves this far is a drag (sideways) or the page's scroll (up or down). */
var SLOP = 6;
var KEY = "volume";
/**
* # Volume slider
* A − button, a track with a knob, a + button and the percent. A press or drag along the track raises `mc-slide` with
* the share along it (`commit` on release); − and + raise `mc-step`. Up and down on the track is the page's scroll, so
* a finger swiping a list past it moves nothing.
*
* @element mc-volume-slider
* @attr value - 0 to 100.
* With a `heading` it is a settings row: the title over a line of `detail`, then a line holding the `preview` slot (a
* live sample at the chosen size) beside the slider. Without one it is the bare slider.
*
* @attr heading - The row's title; none: the bare slider.
* @attr detail - The line under the title.
* @attr dimmed - Faded but still adjustable.
* @slot preview - A live sample shown before the slider on a row with a heading.
* @attr down-stop - The `data-stop` key of the - button ("volume-down").
* @attr up-stop - The `data-stop` key of the + button ("volume-up").
* @fires mc-slide - `detail.key`, `detail.share` (0 to 1), `detail.commit`.
* @fires mc-step - `detail.key`, `detail.direction` (-1 or 1).
*/
var McVolumeSlider = class extends i$3 {
	static styles = [ThemeStyles, McVolumeSliderStyles];
	static properties = {
		value: {
			type: Number,
			reflect: true
		},
		label: { type: String },
		stepLabels: { attribute: false },
		heading: {
			type: String,
			reflect: true
		},
		detail: { type: String },
		dimmed: {
			type: Boolean,
			reflect: true
		},
		downStop: {
			type: String,
			attribute: "down-stop"
		},
		upStop: {
			type: String,
			attribute: "up-stop"
		}
	};
	#press = null;
	constructor() {
		super();
		this.value = 100;
		this.label = "";
		this.stepLabels = ["−", "+"];
		this.heading = "";
		this.detail = "";
		this.dimmed = false;
		this.downStop = "volume-down";
		this.upStop = "volume-up";
	}
	willUpdate() {
		this.style.setProperty("--share", String(Math.min(1, Math.max(0, this.value / 100))));
	}
	/** The track a press or drag lands on. */
	get track() {
		return this.renderRoot.querySelector(".track");
	}
	/** Cancels a press still down (the panel is covered or closing): its later moves and release raise nothing. */
	cancelPress() {
		this.#press = null;
	}
	#slide(detail) {
		this.dispatchEvent(new CustomEvent("mc-slide", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#step(detail) {
		this.dispatchEvent(new CustomEvent("mc-step", {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#shareAt(track, clientX) {
		const box = track.getBoundingClientRect();
		const bar = box.width - 18;
		return bar > 0 ? Math.min(1, Math.max(0, (clientX - box.left - KNOB) / bar)) : 0;
	}
	#down = (event) => {
		this.#press = {
			x: event.clientX,
			y: event.clientY,
			id: event.pointerId,
			mode: "none"
		};
		event.currentTarget.setPointerCapture?.(event.pointerId);
	};
	#move = (event) => {
		const press = this.#press;
		if (!press || press.id !== event.pointerId) return;
		if (event.buttons === 0 && event.pointerType !== "touch") {
			this.#press = null;
			return;
		}
		if (press.mode === "none") {
			const dx = Math.abs(event.clientX - press.x);
			const dy = Math.abs(event.clientY - press.y);
			if (dx <= SLOP && dy <= SLOP) return;
			press.mode = dy > dx ? "scroll" : "drag";
		}
		if (press.mode === "drag") this.#slide({
			key: KEY,
			share: this.#shareAt(event.currentTarget, event.clientX),
			commit: false
		});
	};
	#up = (event) => {
		const press = this.#press;
		this.#press = null;
		if (!press || press.id !== event.pointerId || press.mode === "scroll") return;
		const track = event.currentTarget;
		if (press.mode === "none") {
			const box = track.getBoundingClientRect();
			if (!(event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom)) return;
		}
		this.#slide({
			key: KEY,
			share: this.#shareAt(track, event.clientX),
			commit: true
		});
	};
	#cancel = () => {
		this.#press = null;
	};
	render() {
		const slider = b`<mc-button
        data-stop=${this.downStop}
        kind="quiet"
        .label=${this.stepLabels[0]}
        aria-label=${this.stepLabels[0]}
        @mc-press=${() => this.#step({
			key: KEY,
			direction: -1
		})}
      ></mc-button>
      <div
        class="track"
        @pointerdown=${this.#down}
        @pointermove=${this.#move}
        @pointerup=${this.#up}
        @pointercancel=${this.#cancel}
        @lostpointercapture=${this.#cancel}
      >
        <div class="bar"></div>
        <div class="fill"></div>
        <div class="knob"></div>
      </div>
      <mc-button
        data-stop=${this.upStop}
        kind="quiet"
        .label=${this.stepLabels[1]}
        aria-label=${this.stepLabels[1]}
        @mc-press=${() => this.#step({
			key: KEY,
			direction: 1
		})}
      ></mc-button>
      <span class="label">${this.label}</span>`;
		if (!this.heading) return slider;
		return b`<div class="words">
        <span class="heading">${this.heading}</span>
        ${this.detail ? b`<span class="detail">${this.detail}</span>` : A}
      </div>
      <div class="line">
        <slot name="preview"></slot>
        <div class="control">${slider}</div>
      </div>`;
	}
};
// ../ui/src/components/mc-volume-slider/mc-volume-slider.ts
if (!customElements.get("mc-volume-slider")) customElements.define("mc-volume-slider", McVolumeSlider);
// ../ui/src/components/reader/mc-reader/mc-reader.styles.ts
var McReaderStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: var(--mc-fill-paper);
  }
  .bar {
    flex: none;
  }
  .toolbar {
    flex: none;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  .side {
    flex: none;
    min-width: 0;
    width: var(--reader-side, 300px);
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--mc-fill-parchment);
    border-right: 2px solid var(--mc-line-ink);
  }
  .main {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .text {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  ::slotted([slot="side"]),
  ::slotted([slot="main"]) {
    flex: 1 1 0;
    min-height: 0;
  }
  :host([no-side]) .side {
    display: none;
  }
  :host(:not([wide])) .side {
    width: auto;
    min-width: 0;
    flex: 1 1 0;
    border-right: 0;
  }
  :host(:not([wide])[pane="side"]) .main,
  :host(:not([wide])[pane="main"]) .side {
    display: none;
  }
`;
// ../ui/src/components/reader/mc-reader/McReader.ts
/**
* # Reader
* The frame of a reading screen (a book, a rules reference, a comic): a bar across the top, an optional toolbar, then a
* side pane (the contents) beside a main pane (the text) with an optional foot under it. A narrow screen shows one pane
* at a time (`pane`). Only layout: what goes in each slot belongs to the screen.
*
* @element mc-reader
* @attr wide - The side pane sits beside the main pane.
* @attr pane - Narrow only: `side` or `main`, the one shown.
* @attr no-side - There is no side pane.
* @slot bar - The ink bar.
* @slot toolbar - A full-width row under the bar (tabs, a search).
* @slot side - The contents.
* @slot main - The text.
* @slot foot - A row under the text.
*/
var McReader = class extends i$3 {
	static styles = [ThemeStyles, McReaderStyles];
	static properties = {
		wide: {
			type: Boolean,
			reflect: true
		},
		pane: {
			type: String,
			reflect: true
		},
		noSide: {
			type: Boolean,
			reflect: true,
			attribute: "no-side"
		}
	};
	constructor() {
		super();
		this.wide = false;
		this.pane = "side";
		this.noSide = false;
	}
	render() {
		return b`<div class="bar"><slot name="bar"></slot></div>
      <div class="toolbar"><slot name="toolbar"></slot></div>
      <div class="body">
        <div class="side"><slot name="side"></slot></div>
        <div class="main">
          <div class="text"><slot name="main"></slot></div>
          <slot name="foot"></slot>
        </div>
      </div>`;
	}
};
// ../ui/src/components/reader/mc-reader/mc-reader.ts
if (!customElements.get("mc-reader")) customElements.define("mc-reader", McReader);
// ../ui/src/components/reader/mc-toc/mc-toc.styles.ts
var McTocStyles = i$6`
  :host {
    display: block;
    min-height: 0;
  }
  mc-empty-state {
    padding: 4px 12px;
  }
  .scroller {
    height: 100%;
    padding: 0 4px;
  }
  .row {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 40px;
    margin-right: 6px;
    padding: 0 10px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .row::after {
    content: "";
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 0;
    height: 1px;
    background: color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
  }
  .row[data-selected] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .title {
    min-width: 0;
    font-weight: 800;
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
// ../ui/src/components/reader/mc-toc/McToc.ts
/**
* # Table of contents
* A scrolling list of section rows with the open one marked. Pressed by a tap only (never the lift that ends a swipe);
* the focus route presses a row with `click()`, which has no pointer behind it (`detail` 0) and so counts too.
*
* @element mc-toc
* @prop rows - `McTocRow[]`.
* @attr selected - The open row key.
* @attr empty - What to say when there are no rows.
* @fires mc-activate - `{ key }`: a row was pressed.
*/
/** Raises `mc-activate` for the row `key`. */
var activate = (host, key) => {
	host.dispatchEvent(new CustomEvent("mc-activate", {
		detail: { key },
		bubbles: true,
		composed: true
	}));
};
var McToc = class extends i$3 {
	static styles = [ThemeStyles, McTocStyles];
	static properties = {
		rows: { attribute: false },
		selected: {
			type: String,
			reflect: true
		},
		empty: { type: String }
	};
	constructor() {
		super();
		this.rows = [];
		this.selected = "";
		this.empty = "";
	}
	/** The scrolling element (the stick and paging move it). */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		if (this.rows.length === 0) return this.empty ? b`<mc-empty-state message=${this.empty} size="13"></mc-empty-state>` : A;
		return b`<div class="scroller" role="list">
      ${c(this.rows, (row) => row.key, (row) => b`<div
            class="row"
            role="listitem"
            data-stop=${row.key}
            ?data-selected=${row.key === this.selected}
            aria-current=${row.key === this.selected ? "true" : "false"}
            ${tapped(() => activate(this, row.key))}
            @click=${(event) => {
			if (event.detail === 0) activate(this, row.key);
		}}
          >
            <span class="title">${row.title}</span>
          </div>`)}
    </div>`;
	}
};
// ../ui/src/components/reader/mc-toc/mc-toc.ts
if (!customElements.get("mc-toc")) customElements.define("mc-toc", McToc);
// ../ui/src/components/reader/mc-search-hits/mc-search-hits.styles.ts
var McSearchHitsStyles = i$6`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    padding: 12px 8px 0 12px;
  }
  mc-search-field {
    flex: none;
    height: 36px;
  }
  mc-toc {
    flex: 1 1 0;
    min-height: 0;
    margin: 0 -4px 0 -8px;
  }
`;
// ../ui/src/components/reader/mc-search-hits/McSearchHits.ts
/**
* # Search hits
* A search field with the list of what it found under it. Typing raises the field's own debounced `mc-search`; the
* screen matches (accent-free, fuzzy) and hands back `rows`; a row press is `mc-activate` from the list.
*
* @element mc-search-hits
* @slot after - Between the field and the list.
* @fires mc-search - From the field.
* @fires mc-search-focus - From the field.
* @fires mc-activate - From the list.
*/
var McSearchHits = class extends i$3 {
	static styles = [ThemeStyles, McSearchHitsStyles];
	static properties = {
		query: { type: String },
		placeholder: { type: String },
		focusPlaceholder: {
			type: String,
			attribute: "focus-placeholder"
		},
		clearLabel: {
			type: String,
			attribute: "clear-label"
		},
		rows: { attribute: false },
		selected: { type: String },
		empty: { type: String },
		searchStop: {
			type: String,
			attribute: "search-stop"
		}
	};
	constructor() {
		super();
		this.query = "";
		this.placeholder = "";
		this.focusPlaceholder = "";
		this.clearLabel = "";
		this.rows = [];
		this.selected = "";
		this.empty = "";
		this.searchStop = "search";
	}
	/** The field, for its caret (the screen's Escape and pad rules). */
	get field() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	/** The list, for its scroller. */
	get toc() {
		return this.renderRoot.querySelector("mc-toc");
	}
	render() {
		return b`<mc-search-field
        data-stop=${this.searchStop}
        .value=${this.query}
        .placeholder=${this.placeholder}
        .focusPlaceholder=${this.focusPlaceholder}
        .clearLabel=${this.clearLabel}
      ></mc-search-field>
      <slot name="after"></slot>
      <mc-toc .rows=${this.rows} .selected=${this.selected} .empty=${this.empty}></mc-toc>`;
	}
};
// ../ui/src/components/reader/mc-search-hits/mc-search-hits.ts
if (!customElements.get("mc-search-hits")) customElements.define("mc-search-hits", McSearchHits);
// ../ui/src/shared/watched-card.ts
/**
* `<div ${watchedCard(() => ({ cardId, face }))}>`: `watchCard` (`shared/card-events.ts`) for a picture a template draws, so
* a list of hundreds of them needs no element each. The mouse over it raises the card hover events and a hold raises
* Inspect; the listeners go when the element leaves the page. The function is read at each pointer event, so a redraw
* that changes the card needs no new directive.
*/
var WatchedCardDirective = class extends f {
	#stop = null;
	#element = null;
	#card = () => null;
	constructor(part) {
		super(part);
		if (part.type !== t$1.ELEMENT) throw new Error("watchedCard() goes on an element");
	}
	render(_card) {
		return A;
	}
	update(part, [card]) {
		this.#card = card;
		const element = part.element;
		if (element !== this.#element) {
			this.#stop?.();
			this.#element = element;
			this.#stop = watchCard(element, () => this.#card());
		} else this.#stop?.refresh();
		return A;
	}
	disconnected() {
		this.#stop?.();
		this.#stop = null;
		this.#element = null;
	}
	reconnected() {
		if (this.#element && !this.#stop) this.#stop = watchCard(this.#element, () => this.#card());
	}
};
var watchedCard = e$1(WatchedCardDirective);
// ../ui/src/components/mc-donut-chart/mc-donut-chart.styles.ts
var McDonutChartStyles = i$6`
  :host {
    display: inline-block;
    position: relative;
    width: var(--donut-size, 156px);
    height: var(--donut-size, 156px);
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ring {
    fill: none;
  }
  .edge {
    fill: none;
    stroke: var(--mc-line-ink);
    stroke-width: 2;
  }
  .center {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    pointer-events: none;
  }
`;
// ../ui/src/components/mc-donut-chart/McDonutChart.ts
/**
* # Donut chart
* A ring of arcs, each as long as its share of the whole in its own colour, edged in ink inside and out, with words in the
* hole. A drawing, not a control: whatever it stands for is also written beside it (a legend), so no share is colour only.
*
* @element mc-donut-chart
*/
var McDonutChart = class extends i$3 {
	static styles = [ThemeStyles, McDonutChartStyles];
	static properties = {
		slices: { attribute: false },
		size: { type: Number },
		thickness: { type: Number },
		center: { type: String },
		chartKey: {
			type: String,
			attribute: "chart-key"
		}
	};
	constructor() {
		super();
		this.slices = [];
		this.size = 156;
		this.thickness = 32;
		this.center = "";
		this.chartKey = "";
	}
	willUpdate() {
		this.style.setProperty("--donut-size", `${this.size}px`);
	}
	#arcs(mid, c) {
		const total = this.slices.reduce((n, s) => n + s.value, 0) || 1;
		const at = (angle) => `${(c + mid * Math.cos(angle)).toFixed(2)} ${(c + mid * Math.sin(angle)).toFixed(2)}`;
		let start = -Math.PI / 2;
		return this.slices.map((slice) => {
			const sweep = slice.value / total * Math.PI * 2;
			const from = start;
			start += sweep;
			if (sweep >= Math.PI * 2 - 1e-6) return w`<circle class="ring" cx=${c} cy=${c} r=${mid} stroke=${slice.color} stroke-width=${this.thickness}></circle>`;
			if (sweep <= 0) return w``;
			const large = sweep > Math.PI ? 1 : 0;
			return w`<path
        class="ring"
        d=${`M ${at(from)} A ${mid} ${mid} 0 ${large} 1 ${at(from + sweep)}`}
        stroke=${slice.color}
        stroke-width=${this.thickness}
      ></path>`;
		});
	}
	render() {
		const c = this.size / 2;
		const radius = c - 1;
		const mid = radius - this.thickness / 2;
		return b`<svg
        viewBox=${`0 0 ${this.size} ${this.size}`}
        role="img"
        aria-label=${this.center}
        data-key=${this.chartKey}
      >
        ${this.#arcs(mid, c)}
        <circle class="edge" cx=${c} cy=${c} r=${radius}></circle>
        <circle class="edge" cx=${c} cy=${c} r=${radius - this.thickness}></circle>
      </svg>
      <div class="center">${this.center}</div>`;
	}
};
// ../ui/src/components/mc-donut-chart/mc-donut-chart.ts
if (!customElements.get("mc-donut-chart")) customElements.define("mc-donut-chart", McDonutChart);
/** What a downward drag of `dy` px that lifted at `velocity` (px per ms, downward positive) does to a box `boxHeight` tall. */
function swipeOutcome(options) {
	const { dy, boxHeight, velocity } = options;
	if (dy <= 0) return "snap";
	if (dy >= boxHeight * .25) return "dismiss";
	if (velocity >= .6 && dy >= 24) return "dismiss";
	return "snap";
}
// ../ui/src/components/mc-dialog/mc-dialog.styles.ts
var McDialogStyles = i$6`
  :host {
    position: absolute;
    inset: 0;
    display: grid;
    /* Both tracks are the host's own box, never the content's: the box (max-height / max-width 100%) and its body
       resolve against them, so a long body scrolls and a wide one shrinks instead of pushing past the screen. */
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    box-sizing: border-box;
    padding: var(--dialog-inset, 24px);
  }
  @media (max-width: 600px) {
    :host {
      padding: var(--dialog-inset, 8px);
    }
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(
      in srgb,
      var(--mc-fill-ink) calc(var(--mc-dialog-scrim, 70) * var(--dialog-fade, 1) * 1%),
      transparent
    );
  }
  .box {
    transition: transform 160ms ease-out;
  }
  :host([dragging]) .box {
    transition: none;
  }
  /* The grab handle: a short bar on the box's top edge with a 44px tall touch target, on phone and tablet layouts. */
  .grab {
    display: none;
    position: absolute;
    top: -10px;
    left: 50%;
    width: min(120px, 100%);
    height: 44px;
    transform: translateX(-50%);
    touch-action: none;
    z-index: 1;
  }
  .grab-bar {
    position: absolute;
    top: 16px;
    left: 50%;
    width: 40px;
    height: 6px;
    transform: translateX(-50%);
    border-radius: 3px;
    background: color-mix(in srgb, var(--mc-fill-ink) 50%, transparent);
    border: 1px solid var(--mc-fill-paper);
  }
  @media (max-width: 1279px) {
    .grab {
      display: block;
    }
  }
  .box:focus {
    outline: none;
  }
  .box {
    position: relative;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(var(--dialog-width, 520px), 100%);
    max-height: 100%;
    padding: var(--dialog-pad, 16px);
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 4px solid var(--mc-line-ink);
  }
  :host([tone="ink"]) .scrim {
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([tone="ink"]) .box {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-color: var(--mc-line-paper);
    border-top-color: var(--mc-line-red);
  }
  :host([tall]) .box {
    height: 100%;
  }
  /* The panel frame: a whole menu screen in the dialog's modal (mc-overlay-panel). */
  :host([variant="panel"]) {
    padding: var(--mc-overlay-margin, 16px);
  }
  :host([variant="panel"]) .box {
    box-sizing: border-box;
    width: 100%;
    max-width: var(--dialog-width, 640px);
    height: 100%;
    margin: 0 auto;
    padding: 0;
    gap: 0;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border: 4px solid var(--mc-fill-paper);
  }
  /* The slotted bar and body are flex items of the panel and scroll themselves. */
  :host([variant="panel"]) .body {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    scrollbar-gutter: auto;
  }
  :host([variant="panel"]) .footer {
    display: none;
  }
  /* The page's own box-sizing: inherit reads through the slot: it must hand down border-box. */
  :host([variant="panel"]) slot {
    display: contents;
    box-sizing: border-box;
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
  }
  .body {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
  }
  .footer {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
// ../ui/src/components/mc-dialog/McDialog.ts
var titleSeq = 0;
/** The focused element, through open shadow roots. */
function activeDeep() {
	let active = document.activeElement;
	while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
	return active instanceof HTMLElement ? active : null;
}
/** How long a swiped dialog may take to leave before it is put back in place (the pop-up exit is 120 ms). */
var RESTORE_AFTER_MS = 500;
var FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";
/**
* # Dialog
* A paper box with a 4px ink border over a scrim that dims the screen under it: a heading, a body that scrolls natively
* and a footer. A tap on the scrim (never the lift that ends a swipe) raises `mc-dialog-dismiss`; the box itself takes
* presses for its own parts. It fills the overlay region it is mounted in.
*
* On a phone or tablet layout (under 1280px wide) a grab handle sits on the box's top edge: a touch drag down from it
* moves the box, and past a quarter of its height (or in a flick) raises `mc-dialog-dismiss`, as Cancel does. The handle
* captures the finger, so nothing under it is pressed when it lifts. A host that must be answered cancels the
* `mc-dialog-grab` event (raised each time the dialog is attached, before it renders) to have no handle.
*
* Accessible modal contract: the box is a `dialog` (or an `alertdialog`) with `aria-modal`, named by its heading
* (`aria-labelledby`) or, with none, by `label` (a dialog with neither is unnamed: give it one). Focus moves into the
* box when it opens (unless a part inside already took it), Tab and Shift+Tab wrap within the box, and focus goes back
* to the control that had it when the dialog closes. The focus route's own stops (`data-stop`, pressed by `click()`)
* are untouched: the box takes focus without one, so `bindStopFocus` ignores it.
*
* Who owns Tab: the dialog's own wrap is for a host with no focus route of its own. It first raises the cancelable
* `mc-dialog-tab`; a host that walks its own route over the box's stops (every pop-up scene) cancels it and keeps Tab, so
* the key is read once, by one owner. Only when nobody cancels does the dialog wrap and take the key (it stops the event,
* so a key listener higher up never reads it a second time).
*
* `variant="panel"` is the same modal in a different frame, for a whole menu screen (`mc-overlay-panel`): an ink panel
* with a paper border, at most `width` px wide and filling the height, no heading or grab handle, its slotted content
* (a top bar and a body, which scroll themselves) stacking inside it. The role, the accessible name (`label`), the focus
* entry and restore and the Tab wrap are the dialog's, as they are for every other dialog.
*
* The scrim's strength is `--mc-dialog-scrim` (a percentage number, 70 by default).
*
* @element mc-dialog
* @attr heading - The title, already translated; none draws no heading (a pop-up whose first line is its own).
* @attr width - The box's widest, px (520).
* @attr tall - The box fills the height (a long list) instead of sizing to its body.
* @attr tone - paper (default) | ink: an ink box with paper words, a paper frame and a red top edge (a destructive confirm).
* @attr locked - A tap on the scrim does nothing (a confirm that must be answered).
* @attr variant - dialog (default) | panel: the frame (see above).
* @attr alert - The box is an alertdialog.
* @attr label - The box's assistive name when it has no heading (the sentence).
* @cssprop --dialog-width - The box's widest (set from `width`); --dialog-pad the box padding (16px); --dialog-inset the gap round the box (24px, 8px on a phone).
* @slot - The body: scrolls when it outgrows the box.
* @slot footer - Buttons under the body.
* @fires mc-dialog-dismiss - A tap on the scrim, or a swipe down from the grab handle.
* @fires mc-dialog-tab - Cancelable, raised before the dialog wraps a Tab (`detail.shift`): preventDefault keeps Tab for the host's own focus route.
* @fires mc-dialog-grab - Cancelable: preventDefault removes the grab handle (the dialog has no back-out path).
*/
var McDialog = class extends i$3 {
	static styles = [ThemeStyles, McDialogStyles];
	static properties = {
		heading: { type: String },
		width: { type: Number },
		tall: {
			type: Boolean,
			reflect: true
		},
		grab: { state: true },
		tone: {
			type: String,
			reflect: true
		},
		locked: {
			type: Boolean,
			reflect: true
		},
		variant: {
			type: String,
			reflect: true
		},
		alert: { type: Boolean },
		label: { type: String }
	};
	#drag = null;
	#opener = null;
	#titleId = `mc-dialog-title-${++titleSeq}`;
	/** The timer that puts a displaced box back when a swipe's dismissal changed nothing. */
	#restore = null;
	constructor() {
		super();
		this.heading = "";
		this.width = 520;
		this.tall = false;
		this.grab = true;
		this.tone = "paper";
		this.locked = false;
		this.alert = false;
		this.label = "";
		this.variant = "dialog";
	}
	/** The body's scroller, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	#dismiss = () => {
		if (this.locked) return;
		this.dispatchEvent(new CustomEvent("mc-dialog-dismiss", {
			bubbles: true,
			composed: true
		}));
	};
	/** Every time the dialog comes into the page, before it renders: the host says whether it has a grab handle (it is read by the render that follows, so it costs no update of its own). */
	#offerGrab() {
		this.grab = this.dispatchEvent(new CustomEvent("mc-dialog-grab", {
			bubbles: true,
			composed: true,
			cancelable: true
		}));
	}
	connectedCallback() {
		super.connectedCallback();
		this.#offerGrab();
		if (this.hasUpdated) this.updateComplete.then(() => this.isConnected ? this.#takeFocus() : void 0);
	}
	firstUpdated() {
		this.#takeFocus();
	}
	/** Whether `node` is inside this dialog, through slots and shadow roots. */
	#holds(node) {
		for (let at = node; at; at = at.parentNode ?? at.host ?? null) if (at === this) return true;
		return false;
	}
	/** Remembers who had focus and moves it into the box, unless a part inside already took it. */
	#takeFocus() {
		const active = activeDeep();
		if (active && this.#holds(active)) return;
		this.#opener = active;
		this.#box?.focus({ preventScroll: true });
	}
	/** The tabbable parts of the box in order: its own, its slotted ones and their shadow roots'. */
	#tabbables() {
		const found = [];
		const walk = (node) => {
			for (const child of node.children) {
				if (child instanceof HTMLSlotElement) {
					for (const assigned of child.assignedElements({ flatten: true })) visit(assigned);
					continue;
				}
				visit(child);
			}
		};
		const visit = (element) => {
			if (element instanceof HTMLElement && element.matches(FOCUSABLE) && element.tabIndex >= 0) {
				if (!(element.disabled || element.hasAttribute("hidden"))) found.push(element);
			}
			if (element.shadowRoot) walk(element.shadowRoot);
			walk(element);
		};
		const box = this.#box;
		if (box) walk(box);
		return found;
	}
	/** Tab and Shift+Tab wrap inside the box, so the keyboard never reaches what the dialog covers. */
	#key = (event) => {
		if (event.key !== "Tab" || event.defaultPrevented) return;
		const active0 = activeDeep();
		if (!(active0 instanceof HTMLInputElement || active0 instanceof HTMLTextAreaElement) && !this.dispatchEvent(new CustomEvent("mc-dialog-tab", {
			detail: { shift: event.shiftKey },
			bubbles: true,
			composed: true,
			cancelable: true
		}))) return;
		const items = this.#tabbables();
		const box = this.#box;
		if (items.length === 0) {
			event.preventDefault();
			event.stopPropagation();
			box?.focus({ preventScroll: true });
			return;
		}
		const active = activeDeep();
		const first = items[0];
		const last = items[items.length - 1];
		if (event.shiftKey && (active === first || active === box)) {
			event.preventDefault();
			event.stopPropagation();
			last.focus();
		} else if (!event.shiftKey && (active === last || active === box)) {
			event.preventDefault();
			event.stopPropagation();
			first.focus();
		}
	};
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#clearRestore();
		this.#drag = null;
		this.removeAttribute("dragging");
		const box = this.#box;
		if (box) box.style.transform = "";
		this.style.removeProperty("--dialog-fade");
		const opener = this.#opener;
		this.#opener = null;
		const active = document.activeElement;
		if (opener?.isConnected && (!active || active === document.body || this.#holds(activeDeep()))) opener.focus({ preventScroll: true });
	}
	get #box() {
		return this.renderRoot.querySelector(".box");
	}
	#clearRestore() {
		if (this.#restore !== null) clearTimeout(this.#restore);
		this.#restore = null;
	}
	#down = (event) => {
		if (event.pointerType === "mouse" || this.#drag) return;
		this.#clearRestore();
		this.#drag = {
			id: event.pointerId,
			y0: event.clientY,
			dragging: false,
			prev: {
				y: event.clientY,
				t: event.timeStamp
			},
			last: {
				y: event.clientY,
				t: event.timeStamp
			}
		};
		event.currentTarget.setPointerCapture?.(event.pointerId);
	};
	#move = (event) => {
		const drag = this.#drag;
		const box = this.#box;
		if (!drag || !box || event.pointerId !== drag.id) return;
		const dy = event.clientY - drag.y0;
		if (!drag.dragging) {
			if (Math.abs(dy) < 8) return;
			drag.dragging = true;
			this.setAttribute("dragging", "");
		}
		if (event.timeStamp - drag.last.t >= 50) drag.prev = drag.last;
		drag.last = {
			y: event.clientY,
			t: event.timeStamp
		};
		this.#offset(Math.max(0, dy), box);
		event.preventDefault();
	};
	/** Slides the box down by `dy` px; the scrim fades with it. */
	#offset(dy, box) {
		box.style.transform = dy > 0 ? `translateY(${dy}px)` : "";
		this.style.setProperty("--dialog-fade", String(Math.max(0, 1 - dy / Math.max(1, box.offsetHeight * 2))));
	}
	#up = (event) => {
		const drag = this.#drag;
		const box = this.#box;
		if (!drag || event.pointerId !== drag.id) return;
		this.#drag = null;
		this.removeAttribute("dragging");
		if (!drag.dragging || !box) return;
		const dy = Math.max(0, event.clientY - drag.y0);
		const dt = drag.last.t - drag.prev.t;
		const velocity = dt > 0 ? (drag.last.y - drag.prev.y) / dt : 0;
		if (event.type === "pointerup" && swipeOutcome({
			dy,
			boxHeight: box.offsetHeight,
			velocity
		}) === "dismiss") {
			this.#dismiss();
			this.#clearRestore();
			this.#restore = setTimeout(() => {
				this.#restore = null;
				const here = this.#box;
				if (this.isConnected && here && !this.#drag) this.#offset(0, here);
			}, RESTORE_AFTER_MS);
		} else this.#offset(0, box);
	};
	willUpdate() {
		this.style.setProperty("--dialog-width", `${this.width}px`);
	}
	render() {
		return b`<div class="scrim" ${tapped(this.#dismiss)}></div>
      <div
        class="box"
        role=${this.alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby=${o$3(this.heading ? this.#titleId : void 0)}
        aria-label=${o$3(this.heading ? void 0 : this.label || void 0)}
        tabindex="-1"
        @keydown=${this.#key}
      >
        ${this.grab && !this.locked && this.variant !== "panel" ? b`<div
                class="grab"
                @pointerdown=${this.#down}
                @pointermove=${this.#move}
                @pointerup=${this.#up}
                @pointercancel=${this.#up}
                @lostpointercapture=${this.#up}
              >
                <span class="grab-bar"></span>
              </div>` : A}
        ${this.heading ? b`<h2 class="heading" id=${this.#titleId}>${this.heading}</h2>` : A}
        <slot name="intro"></slot>
        <div class="body"><slot></slot></div>
        <div class="footer"><slot name="footer"></slot></div>
      </div>`;
	}
};
// ../ui/src/components/mc-dialog/mc-dialog.ts
if (!customElements.get("mc-dialog")) customElements.define("mc-dialog", McDialog);
// ../ui/src/components/mc-overlay-panel/mc-overlay-panel.styles.ts
/** The frame itself is the dialog's `panel` variant; this only sizes the host the dialog fills. */
var McOverlayPanelStyles = i$6`
  :host {
    position: relative;
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  /* The page's own box-sizing: inherit reads through this slot: it must hand down border-box, or a full-width column with
     padding is wider than the panel (the old frame set it on its slot too). */
  slot {
    display: contents;
    box-sizing: border-box;
  }
`;
// ../ui/src/components/mc-overlay-panel/McOverlayPanel.ts
/**
* # Overlay panel
* The frame the menu screens (Settings, Controls, Unlocks, Save data) have over the screen under them: a 70% ink scrim, a
* 16px margin all round and one ink panel with a 4px paper border, at most `max` px wide and centered. Put the screen's
* bar and body in it; they stack top to bottom inside the border.
*
* It is not a modal of its own: it is an `mc-dialog` in its `panel` variant, so the screen has the dialog's accessible
* modal contract (`role="dialog"` with `aria-modal`, named by `label`, focus moving in when it opens and back when it
* closes, Tab wrapping inside it unless the host owns Tab, `mc-dialog-tab`). A tap on the scrim does nothing (the screen has
* its own Back).
*
* @element mc-overlay-panel
* @attr max - The panel's widest, px (640).
* @attr label - The screen's accessible name (its title, already translated). Give it one: a dialog with no name is unnamed.
* @slot - The panel's content.
* @cssprop --mc-dialog-scrim - The scrim's strength as a percentage number (70).
*/
var McOverlayPanel = class extends i$3 {
	static styles = [McOverlayPanelStyles];
	static properties = {
		max: { type: Number },
		label: { type: String }
	};
	constructor() {
		super();
		this.max = 640;
		this.label = "";
	}
	willUpdate() {
		this.style.setProperty("--panel-max", `${this.max}px`);
	}
	render() {
		return b`<mc-dialog variant="panel" locked .width=${this.max} .label=${this.label}><slot></slot></mc-dialog>`;
	}
};
// ../ui/src/components/mc-overlay-panel/mc-overlay-panel.ts
if (!customElements.get("mc-overlay-panel")) customElements.define("mc-overlay-panel", McOverlayPanel);
// ../ui/src/components/mc-confirm-prompt/mc-confirm-prompt.styles.ts
var McConfirmPromptStyles = i$6`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .sentence {
    margin: 0;
    font-size: 16px;
    line-height: 1.45;
    white-space: pre-line;
    opacity: 0.9;
  }
  .buttons {
    --button-row-gap: 12px;
    --button-row-height: 48px;
  }

  /* The ink tone: the confirm over Pause, above the sheet it covers. */
  :host([tone="ink"]) {
    z-index: 5;
  }
  :host([tone="ink"]) mc-dialog {
    --dialog-inset: 16px;
    --dialog-pad: 20px;
    --popup-button-size: 18px;
  }
  :host([tone="ink"]) .sentence {
    font-weight: 700;
    line-height: 1.4;
    opacity: 1;
    white-space: normal;
  }
  :host([tone="ink"]) .buttons {
    --button-row-gap: 10px;
  }
  @media (max-width: 380px), (max-height: 480px) {
    :host([tone="ink"]) mc-dialog {
      --dialog-pad: 14px;
    }
    :host([tone="ink"]) .sentence {
      font-size: 14px;
    }
    :host([tone="ink"]) .buttons {
      --button-row-height: 44px;
    }
  }
`;
// ../ui/src/components/mc-confirm-prompt/McConfirmPrompt.ts
/**
* # Confirm prompt
* A yes/no pop-up: a dialog with a title, a sentence and a row of buttons (End your turn?, Unlock this by hand?, and,
* in the ink tone, Pause's Concede). Each button is a focus stop by its key and says its press as `mc-activate`
* `{ key }`; a tap on the scrim says `mc-dialog-dismiss` (unless it is locked). A key or pad glyph hangs on a button
* while a keyboard or pad is in use.
*
* @element mc-confirm-prompt
* @prop heading - The title.
* @prop body - The sentence.
* @prop buttons - `PopupButton`s.
* @prop glyphs - `ControlGlyphs` by button key.
* @prop width - The box's widest, px (560; Pause's ink confirm sets 420).
* @prop tone - paper (default) | ink: the destructive confirm over Pause. An ink box with a bold sentence and Bangers
*   buttons, drawn above the sheet it covers.
* @prop locked - A tap on the scrim answers nothing (a confirm that must be answered).
* @prop alert - The box is an alertdialog.
* @prop label - The box's assistive name when it has no heading (the sentence).
* @fires mc-activate - `{ key }`: a button was pressed (from `mc-popup-button`).
* @fires mc-dialog-dismiss - A tap on the scrim (from `mc-dialog`).
*/
var McConfirmPrompt = class extends i$3 {
	static styles = [ThemeStyles, McConfirmPromptStyles];
	static properties = {
		heading: { type: String },
		body: { type: String },
		buttons: { attribute: false },
		glyphs: { attribute: false },
		width: { type: Number },
		tone: {
			type: String,
			reflect: true
		},
		locked: { type: Boolean },
		alert: { type: Boolean },
		label: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.body = "";
		this.buttons = [];
		this.glyphs = {};
		this.width = 560;
		this.tone = "paper";
		this.locked = false;
		this.alert = false;
		this.label = "";
	}
	render() {
		const ink = this.tone === "ink";
		return b`<mc-dialog
      .heading=${this.heading}
      .width=${this.width}
      .tone=${this.tone}
      .locked=${this.locked}
      .alert=${this.alert}
      .label=${this.label}
    >
      <p class="sentence">${this.body}</p>
      <mc-button-row slot="footer" class="buttons">
        ${c(this.buttons, (button) => button.key, (button) => b`<mc-popup-button
              .button=${button}
              .glyph=${this.glyphs[button.key] ?? null}
              ?display=${ink}
            ></mc-popup-button>`)}
      </mc-button-row>
    </mc-dialog>`;
	}
};
// ../ui/src/components/mc-confirm-prompt/mc-confirm-prompt.ts
if (!customElements.get("mc-confirm-prompt")) customElements.define("mc-confirm-prompt", McConfirmPrompt);
// src/view/glyph-ui-spec.ts
var hex = (color) => `#${color.toString(16).padStart(6, "0")}`;
function uiSpecOf(spec) {
	if (spec.kind === "key") return {
		kind: "key",
		label: spec.label
	};
	return {
		kind: "pad",
		label: spec.label,
		shape: spec.shape,
		symbol: spec.symbol,
		...spec.color !== void 0 ? { color: hex(spec.color) } : {},
		...spec.art !== void 0 ? { art: {
			source: glyphArtSource(spec.art),
			colored: isColoredGlyphArt(spec.art)
		} } : {}
	};
}
// src/dom/element-region.ts
function mountElement(scene, tag, rect, options = {}) {
	const element = document.createElement(tag);
	return {
		region: new DomRegion(scene, element, rect, options),
		element
	};
}
// src/dom/composed-tree.ts
/**
* The rendered (composed) tree of a page of custom elements, which is not what `querySelectorAll` walks. A light-DOM child
* of a shadow host is drawn only where a `<slot>` takes it in: with no matching slot it is not rendered at all, and a
* slot's own children are its fallback, drawn only while nothing is assigned. Walking the light tree and every shadow root
* together would see the invisible child (and a fallback behind an assigned node), so a stop, a settle or any other read of
* "what is on the page" asks this one walker instead (`element-stops.ts`, `element-settle.ts`).
*/
/** The elements drawn under `root`, in composed document order (`root` itself is not included). */
function composedElements(root) {
	const found = [];
	const visitChildren = (parent) => {
		for (const child of parent.children) visit(child);
	};
	const visit = (element) => {
		found.push(element);
		if (element.shadowRoot) {
			visitChildren(element.shadowRoot);
			return;
		}
		if (element instanceof HTMLSlotElement) {
			const assigned = element.assignedNodes();
			if (assigned.length > 0) {
				for (const node of assigned) if (node instanceof Element) visit(node);
			} else visitChildren(element);
			return;
		}
		visitChildren(element);
	};
	if (root instanceof Element && root.shadowRoot) visitChildren(root.shadowRoot);
	else visitChildren(root);
	return found;
}
/** `root` itself (when it is an element) and then everything drawn under it. */
function composedSelfAndElements(root) {
	return root instanceof Element ? [root, ...composedElements(root)] : composedElements(root);
}
// src/dom/scroll-geometry.ts
/**
* Scroll geometry that is right under a scale. `getBoundingClientRect()` answers in screen pixels, `scrollTop` / `scrollLeft`
* / `clientHeight` / `offsetHeight` in the element's own layout pixels, and Phaser scales the DOM layer to fit the game (FIT,
* couch mode): one layout pixel is then `scale` screen pixels. Every place that turns a drawn distance into a scroll amount (or a
* page of rows into a count) goes through here, so none mixes the two.
*/
/** How many screen pixels one layout pixel of `element` takes, per axis (1 when it is not laid out or not scaled). */
function layoutScale(element) {
	const box = element.getBoundingClientRect();
	return {
		x: element.offsetWidth > 0 && box.width > 0 ? box.width / element.offsetWidth : 1,
		y: element.offsetHeight > 0 && box.height > 0 ? box.height / element.offsetHeight : 1
	};
}
/**
* How far `scroller` must scroll, in its own layout pixels, to show all of `item` inside its scrollport (clear of a classic
* scrollbar and the borders) and of the pinned names: the least
* move on each axis, or an item taller than the port to its top. Zero on an axis where it already shows.
*/
function revealDeltas(scroller, item, pinned = {
	width: 0,
	height: 0
}) {
	const box = scroller.getBoundingClientRect();
	const at = item.getBoundingClientRect();
	const scale = layoutScale(scroller);
	const portLeft = box.left + scroller.clientLeft * scale.x;
	const portTop = box.top + scroller.clientTop * scale.y;
	const portRight = portLeft + scroller.clientWidth * scale.x;
	const portBottom = portTop + scroller.clientHeight * scale.y;
	const left = portLeft + pinned.width;
	const top = portTop + pinned.height;
	let dx = 0;
	let dy = 0;
	if (at.left < left) dx = (at.left - left) / scale.x;
	else if (at.right > portRight) dx = (at.right - portRight) / scale.x;
	if (at.top < top || at.height > portBottom - top) dy = (at.top - top) / scale.y;
	else if (at.bottom > portBottom) dy = (at.bottom - portBottom) / scale.y;
	return {
		left: dx,
		top: dy
	};
}
/** How many rows of `rowHeight` (layout pixels) a page of `scroller` holds, one less than shows, clear of `pinnedHeight` (layout px). */
function pageRows(scroller, rowHeight, pinnedHeight = 0) {
	return Math.max(1, Math.floor((scroller.clientHeight - pinnedHeight) / Math.max(1, rowHeight)) - 1);
}
// src/dom/scroll-region.controller.ts
/** The controller each attached scroller belongs to, so code that moves a scroller can say so through it (`scrollRegionBy`). */
var REGIONS = /* @__PURE__ */ new WeakMap();
/**
* Moves `scroller` by `top` pixels from code (a pad stick, paging, a reveal). A scroller a `ScrollRegionController` follows
* is moved through it, so the new offset is in its memory the same instant (not when a `scroll` event is eventually
* delivered, which a removal right after never sees); any other scroller is just scrolled.
*/
function scrollRegionBy(scroller, delta) {
	const region = REGIONS.get(scroller);
	if (region) region.scrollBy(delta.top ?? 0);
	if (!region && delta.top) scroller.scrollTop += delta.top;
	if (delta.left) scroller.scrollLeft += delta.left;
}
/**
* Reveals `item` in `scroller` (the least vertical scroll, scale-aware: that shows all of it, or its top if taller), moving that scroller
* alone (a native `scrollIntoView` also moves every ancestor) and recording the offset in its region's memory at once. This is
* the focus route's reveal for a scroller a `ScrollRegionController` follows. Returns false, having done nothing, for any other
* scroller: the caller keeps its own way for those.
*
* A native scroll that nobody routes through here (a browser's own focus scroll, a user drag whose `scroll` event has not
* yet been delivered) is the one case this cannot see: it is recorded by the `scroll` event, and by the capture before the
* region's next update, but a removal in the same task as such a scroll can still lose it.
*/
function revealInRegion(scroller, item) {
	const region = REGIONS.get(scroller);
	if (!region) return false;
	const { left, top } = revealDeltas(scroller, item);
	if (top !== 0) region.scrollBy(top);
	if (left !== 0) scroller.scrollLeft += left;
	return true;
}
/**
* A natively scrolling list's remembered place, as one reactive controller (feature-neutral: the Mod Store's lists and the
* Stats tabs compose it, each with its own `ScrollMemory` and key policy; `KeyedScroll` is its sibling for a keyed reset or
* reveal after a model change, a different job): it follows the host's scroller (listening for its scrolls, set
* up again when the scroller element is replaced or the host is re-attached, released on disconnect), remembers the offset
* under the list's key, puts it back when the key, the content or the scroller element changes, and says "rendered" once per
* update. `reset()` sends the list to its top (a new filter). Every list that keeps its place composes it, so their keying,
* invalidation and notification cannot differ.
*/
var ScrollRegionController = class {
	#options;
	#element = null;
	#key = "";
	/** The memory the attached scroller was restored against (a scroll writes here, never to whatever the options say now). */
	#memory = null;
	#version = void 0;
	#seen = false;
	/** Whether the host is attached now: an update that finishes after a detach reconciles and notifies nothing. */
	#connected = false;
	/** An update finished while detached and was skipped: the reconnect owes it (the restore and the notification). */
	#pending = false;
	#host;
	constructor(host, options) {
		this.#options = options;
		this.#host = host;
		host.addController(this);
	}
	hostConnected() {
		this.#connected = true;
		if (this.#host.isUpdatePending === true) {
			this.#pending = false;
			return;
		}
		if (this.#pending) {
			this.#pending = false;
			this.hostUpdated();
			return;
		}
		if (!this.#seen) return;
		const scroller = this.#options.scroller();
		this.#attach(scroller);
		this.#key = this.#options.key();
		this.#memory = this.#options.memory();
		if (scroller) this.#restore(scroller);
	}
	hostDisconnected() {
		if (this.#element?.isConnected) this.#memory?.keep(this.#key, this.#element.scrollTop);
		this.#connected = false;
		this.#attach(null);
	}
	/**
	* Before the host reconciles (its key, memory or content may have changed since the last update, the DOM has not): the
	* attached scroller's actual offset is kept under the key and memory it was restored against. A move made in code and
	* followed at once by a key change, before any `scroll` event is delivered, is therefore not lost.
	*/
	hostUpdate() {
		if (!this.#connected || !this.#element?.isConnected) return;
		this.#memory?.keep(this.#key, this.#element.scrollTop);
	}
	hostUpdated() {
		if (!this.#connected) {
			this.#pending = true;
			return;
		}
		const options = this.#options;
		const scroller = options.scroller();
		const key = options.key();
		const version = options.version?.();
		const memory = options.memory();
		const moved = !this.#seen || scroller !== this.#element || key !== this.#key || memory !== this.#memory || version !== this.#version;
		this.#attach(scroller);
		this.#key = key;
		this.#memory = memory;
		this.#version = version;
		this.#seen = true;
		if (moved && scroller) this.#restore(scroller);
		options.rendered?.();
	}
	/** Moves the attached scroller to `top` and records the offset it really took under its captured key, synchronously. */
	scrollTo(top) {
		const element = this.#element;
		if (!element) return;
		element.scrollTop = top;
		this.#memory?.keep(this.#key, element.scrollTop);
	}
	/** Moves the attached scroller by `pixels` (see `scrollTo`). */
	scrollBy(pixels) {
		if (this.#element) this.scrollTo(this.#element.scrollTop + pixels);
	}
	/**
	* Sends the list to its top and remembers it there. The attached scroller is moved only while it still belongs to the key
	* and memory asked for: when either has changed since the last update it is still the previous list's, and moving it would
	* raise a scroll that overwrites that list's saved place with zero. The next update restores the reset place instead.
	*/
	reset() {
		const key = this.#options.key();
		const memory = this.#options.memory();
		memory.reset(key);
		if (this.#element && key === this.#key && memory === this.#memory) this.#element.scrollTop = 0;
	}
	#restore(scroller) {
		const top = this.#memory?.get(this.#key) ?? 0;
		if (scroller.scrollTop !== top) scroller.scrollTop = top;
	}
	#scrolled = () => {
		if (this.#element) this.#memory?.keep(this.#key, this.#element.scrollTop);
	};
	#attach(scroller) {
		if (scroller === this.#element) return;
		this.#element?.removeEventListener("scroll", this.#scrolled);
		if (this.#element && REGIONS.get(this.#element) === this) REGIONS.delete(this.#element);
		this.#element = scroller;
		if (scroller) REGIONS.set(scroller, this);
		scroller?.addEventListener("scroll", this.#scrolled, { passive: true });
	}
};
// src/dom/element-stops.ts
var keyOf = (element) => element.dataset?.stop ?? "";
/**
* Whether a part can be a focus stop now: it and every ancestor up the composed tree are drawn (not `hidden`, not `inert`,
* not `display: none`), and it is not `visibility: hidden`. A conditionally rendered branch that is kept in the tree but
* hidden is not a stop, so the keyboard and the pad never activate a control the player cannot see.
*/
function participates(element) {
	if (getComputedStyle(element).visibility === "hidden") return false;
	let node = element;
	while (node) {
		if (node instanceof HTMLElement) {
			if (node.hidden || node.hasAttribute("inert")) return false;
			if (getComputedStyle(node).display === "none") return false;
		}
		node = composedParentOf(node);
	}
	return true;
}
/**
* Every `[data-stop]` under `root` that takes part in focus (`participates`), in composed document order: through open
* shadow roots, and through slots (an assigned node, or the slot's fallback when nothing is assigned; never a light child no
* slot takes in). `includeHidden` lists the hidden ones too (a diagnostic, a test).
*/
function collectStops(root, options = {}) {
	const all = collectAllStops(root);
	return options.includeHidden ? all : all.filter((stop) => participates(stop.element));
}
/** The keys that more than one participating stop carries: a page must name each stop once. */
function duplicateStopKeys(stops) {
	const seen = /* @__PURE__ */ new Set();
	const duplicate = /* @__PURE__ */ new Set();
	for (const { key } of stops) (seen.has(key) ? duplicate : seen).add(key);
	return [...duplicate];
}
/** Every `[data-stop]` part of the rendered tree (`composed-tree.ts`): a light child no slot draws is not one. */
function collectAllStops(root) {
	const found = [];
	for (const node of composedSelfAndElements(root)) {
		const key = keyOf(node);
		if (key.length > 0) found.push({
			key,
			element: node,
			rect: () => node.getBoundingClientRect()
		});
	}
	return found;
}
/** Whether the browser would draw a focus ring on `element` (a keyboard or assistive focus, not a pointer's). */
function focusVisible(element) {
	try {
		return element.matches(":focus-visible");
	} catch {
		return true;
	}
}
/**
* The next node up the composed tree: a slotted element goes to the `<slot>` it is drawn in (so a control slotted into a
* dialog reaches the dialog's own scrolling body, which is in the dialog's shadow root, not above the control in the light
* tree), a shadow root to its host, anything else to its parent.
*/
function composedParentOf(node) {
	if (node instanceof Element && node.assignedSlot) return node.assignedSlot;
	if (node instanceof ShadowRoot) return node.host;
	return node.parentNode;
}
/** The scroll container `element` sits in (vertical or sideways), through slots and shadow roots, or null. */
function scrollerOf(element) {
	let node = composedParentOf(element);
	while (node) {
		if (node instanceof HTMLElement) {
			const style = getComputedStyle(node);
			const scrolls = (overflow) => overflow === "auto" || overflow === "scroll";
			if (scrolls(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
			if (scrolls(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return node;
		}
		node = composedParentOf(node);
	}
	return null;
}
/** The element that has focus now, through every shadow root (null for none or the page itself). */
function deepActiveElement() {
	let active = document.activeElement;
	while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
	return active === document.body ? null : active;
}
/** Whether `node` is `ancestor` or sits inside it, through slots and shadow roots. */
function composedContains(ancestor, node) {
	for (let at = node; at; at = composedParentOf(at)) if (at === ancestor) return true;
	return false;
}
/**
* Gives a stop its real DOM focus as the route moves to it, so the browser's focus and the route's ring name the same
* control (a screen reader follows the ring; a control last clicked no longer keeps a second, stale focus). A text field
* or an element with its own caret is left alone: focusing it would start typing. No scroll: `ensureVisible` has the say.
*/
function focusStopElement(element) {
	if (isTextEntry(element) || typeof element.focusInput === "function") return;
	const held = () => {
		const active = deepActiveElement();
		return active !== null && composedContains(element, active);
	};
	if (held()) return;
	element.focus({ preventScroll: true });
	if (held()) return;
	for (const part of composedElements(element)) {
		if (!(part instanceof HTMLElement) || !part.matches("button:not([disabled]), a[href], [tabindex]")) continue;
		part.focus({ preventScroll: true });
		if (held()) return;
	}
}
/** What Enter does on `element`: a field takes the caret, anything else is pressed. */
function activateStop(element) {
	if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) element.focus();
	else if (typeof element.focusInput === "function") element.focusInput();
	else element.click();
}
/** The stops as `FocusRoute` wants them. `toGame` turns a viewport box into the game's coordinates (`DomRegion.rectOf`). */
/** Keys already reported as duplicated, per page, so a page that is re-read every frame says it once. */
var reported = /* @__PURE__ */ new WeakMap();
function focusStopsOf(root, toGame, options = {}) {
	const stops = /* @__PURE__ */ new Map();
	const participating = collectStops(root);
	const said = reported.get(root) ?? /* @__PURE__ */ new Set();
	reported.set(root, said);
	const colliding = new Set(duplicateStopKeys(participating));
	for (const key of said) if (!colliding.has(key)) said.delete(key);
	for (const key of colliding) {
		if (said.has(key)) continue;
		said.add(key);
		if (options.onDuplicate) options.onDuplicate(key);
		else console.warn(`focus stop "${key}" is on more than one visible control; none of them is a stop until it is named once`);
	}
	for (const { key, element } of participating) {
		if (colliding.has(key)) continue;
		if (stops.has(key)) continue;
		const inspect = element.inspect;
		stops.set(key, {
			element,
			focusDom: () => focusStopElement(element),
			rect: () => toGame(element),
			activate: () => activateStop(element),
			...typeof inspect === "function" ? { inspect: () => inspect.call(element) } : {},
			view: () => {
				const scroller = scrollerOf(element);
				return scroller ? toGame(scroller) : toGame(element);
			},
			ensureVisible: () => {
				const scroller = scrollerOf(element);
				if (scroller && !revealInRegion(scroller, element)) element.scrollIntoView({
					block: "nearest",
					inline: "nearest"
				});
			}
		});
	}
	return stops;
}
/**
* Tells `onFocus` the key of a `[data-stop]` part that took focus (a screen reader, a click on a native button): the
* route follows, so Enter, Space and Inspect then act on that part and no other. Returns the function that undoes it.
*
* `visibleOnly`: only a focus the browser would draw a ring for (`:focus-visible`: a key, a screen reader) counts, so a
* tap or a click on a control moves the route no more than it did before the screen was built from elements.
*/
function bindStopFocus(root, onFocus, options = {}) {
	const handler = (event) => {
		const hit = event.composedPath().find((node) => node instanceof HTMLElement && keyOf(node).length > 0);
		if (!hit) return;
		if (options.visibleOnly && !focusVisible(hit)) return;
		onFocus(keyOf(hit));
	};
	root.addEventListener("focusin", handler);
	return () => root.removeEventListener("focusin", handler);
}
// src/dom/dom-ring.ts
var css = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
/** The ring's box and look for a stop at `rect`, as plain data a test can read. */
function ringStyle(rect, color = selectionRing.color.hex) {
	const { offset, width, focusEdgeExtra } = selectionRing;
	const half = width / 2;
	const edge = focusEdgeExtra / 2;
	const glow = `rgba(${color >> 16 & 255}, ${color >> 8 & 255}, ${color & 255}, ${selectionRing.glowAlpha})`;
	return {
		left: `${rect.x - offset - half}px`,
		top: `${rect.y - offset - half}px`,
		width: `${rect.width + (offset + half) * 2}px`,
		height: `${rect.height + (offset + half) * 2}px`,
		border: `${width}px solid ${css(color)}`,
		boxShadow: `0 0 0 ${edge}px ${css(selectionRing.focusEdge)}, inset 0 0 0 ${edge}px ${css(selectionRing.focusEdge)}, 0 0 0 ${edge + 1.5}px ${glow}`
	};
}
/** A pop-up's slide and fade (the Lit pop-up), which its focus ring moves and fades with. */
var ringMotion = /* @__PURE__ */ new WeakMap();
/**
* The attribute the route ring puts on the control it frames while it has the browser's focus. The panel controls' native
* `:focus-visible` outlines skip a control that has it (`:focus-visible:not([data-route-ring])`), so the route ring is the
* one visible ring for that control. A control that has focus but is not the ring's target keeps its own outline: nothing is
* hidden layer-wide, and real DOM focus is never moved by the ring (the route gives its target focus, `focusStopElement`).
*/
var ROUTE_RING_ATTRIBUTE = "data-route-ring";
/** A ring that is fading out is not a ring: below this opacity it no longer claims a control's outline. */
var VISIBLE_OPACITY = .05;
var STATE_EVENTS = [
	"postupdate",
	"sleep",
	"pause",
	"wake",
	"resume"
];
var DomFocusRing = class {
	/** Outer wrapper: the box, display and the camera-fade opacity (`#sync`). The pulse never runs on it. */
	#element;
	/** Inner ring: the border and glow, and the only element the pulse animates, so a running CSS animation can't
	*  override the wrapper's inline opacity while the camera fades. */
	#ring;
	#color;
	#scene;
	#passes;
	/** Shown by the route (`show`), as against hidden with its scene (an overlay above, a sleeping scene). */
	#wanted = false;
	/** The control the route says this ring frames, the one it marks while it has focus, and whether it counted as drawn. */
	#target = null;
	#marked = null;
	#drawn = false;
	/** Focus moving inside or out of the target (a control that hands focus to its inner button) re-reads which part is marked. */
	#refocus = () => this.#markTarget();
	constructor(scene, color, passes) {
		this.#color = color;
		this.#passes = passes;
		this.#scene = scene;
		this.#element = document.createElement("div");
		this.#element.className = "mc-focus-ring";
		Object.assign(this.#element.style, {
			position: "absolute",
			pointerEvents: "none",
			boxSizing: "border-box",
			zIndex: "10",
			display: "none"
		});
		this.#ring = document.createElement("div");
		Object.assign(this.#ring.style, {
			position: "absolute",
			inset: "0",
			boxSizing: "border-box"
		});
		this.#element.append(this.#ring);
		uiLayer(scene.game).append(this.#element);
		for (const event of STATE_EVENTS) scene.events.on(event, this.#sync, this);
		scene.events.once("shutdown", this.destroy, this);
		scene.events.once("destroy", this.destroy, this);
	}
	#sync() {
		const { shown, opacity } = sceneLayerState(this.#scene, this.#passes);
		const covered = sceneInputCovered(this.#scene, this.#passes);
		const visible = this.#wanted && shown && !covered;
		this.#element.style.display = visible ? "block" : "none";
		const moving = ringMotion.get(this.#scene);
		const effective = opacity * (moving?.alpha ?? 1);
		const drawn = visible && effective > VISIBLE_OPACITY;
		if (drawn !== this.#drawn) {
			this.#drawn = drawn;
			this.#markTarget();
		}
		this.#element.style.opacity = String(effective);
		this.#element.style.transform = moving && moving.y !== 0 ? `translateY(${moving.y}px)` : "";
		const scenes = this.#scene.game.scene.scenes.map((other) => ({ key: other.sys.settings.key }));
		this.#element.style.zIndex = String(ringZIndex(scenes, this.#scene.sys.settings.key));
	}
	get graphics() {
		return { visible: this.#element.isConnected && this.#element.style.display !== "none" };
	}
	/** The control this ring frames, if it is the one with focus (and not a text field); null otherwise. */
	#markTarget() {
		let next = null;
		if (this.#drawn && this.#target) {
			const active = deepActiveElement();
			if (active && composedContains(this.#target, active) && !isTextEntry(active)) next = active;
		}
		this.#setMark(next);
	}
	#setMark(next) {
		if (next === this.#marked) return;
		this.#marked?.removeAttribute(ROUTE_RING_ATTRIBUTE);
		this.#marked = next;
		next?.setAttribute(ROUTE_RING_ATTRIBUTE, "");
	}
	/** Follows the target's own focus events (they cross shadow roots) while it is the ring's control. */
	#setTarget(target) {
		if (target === this.#target) return;
		for (const type of ["focusin", "focusout"]) this.#target?.removeEventListener(type, this.#refocus);
		this.#target = target;
		for (const type of ["focusin", "focusout"]) target?.addEventListener(type, this.#refocus);
	}
	show(rect, mode, reducedMotion, target = null) {
		this.#wanted = true;
		this.#setTarget(target);
		const { left, top, width, height, ...look } = ringStyle(rect, this.#color);
		Object.assign(this.#element.style, {
			left,
			top,
			width,
			height
		});
		Object.assign(this.#ring.style, look);
		this.#sync();
		this.#markTarget();
		this.#ring.style.animation = mode === "pulse" && !reducedMotion ? `mc-ring-pulse ${selectionRing.pulseMs}ms ease-in-out infinite alternate` : "none";
	}
	hide() {
		this.#wanted = false;
		this.#element.style.display = "none";
		this.#drawn = false;
		this.#setMark(null);
		this.#setTarget(null);
	}
	destroy() {
		for (const event of STATE_EVENTS) this.#scene.events.off(event, this.#sync, this);
		this.#scene.events.off("shutdown", this.destroy, this);
		this.#scene.events.off("destroy", this.destroy, this);
		this.#drawn = false;
		this.#setMark(null);
		this.#setTarget(null);
		this.#element.remove();
	}
};
var keyframesAdded = false;
/**
* A `FocusRoute` `ring` for a screen whose stops are on a DOM panel. `passes`: the scenes the ring stays shown under
* (`DomRegion`'s `shownUnder`).
*/
function domFocusRing(scene, color, passes) {
	if (!keyframesAdded) {
		keyframesAdded = true;
		const style = document.createElement("style");
		style.textContent = "@keyframes mc-ring-pulse { from { opacity: 1; } to { opacity: 0.45; } }";
		document.head.append(style);
	}
	return new DomFocusRing(scene, color, passes);
}
export { tapped as A, BlockStyles as B, c as C, layoutGlyph as D, setThemeTab as E, p as F, i$3 as G, ScrollerStyles as H, TileTypeStyles as I, b as J, A as K, TextClipStyles as L, e$1 as M, i$1 as N, measureGlyphText as O, t$1 as P, PressHostStyles as R, glyphLabelShift as S, HostCardWatch as T, InkTextStyles as U, ThemeStyles as V, BaseStyles as W, i$6 as X, w as Y, McPress as _, focusStopsOf as a, o as b, scrollRegionBy as c, composedSelfAndElements as d, mountElement as f, PressBaseStyles as g, svgOpTemplate as h, collectStops as i, bindActivation as j, o$3 as k, pageRows as l, watchedCard as m, ringMotion as n, scrollerOf as o, uiSpecOf as p, E as q, bindStopFocus as r, ScrollRegionController as s, domFocusRing as t, revealDeltas as u, PRESS_EVENT as v, CardWatchController as w, fitTextWithin as x, flipOffset as y, PressSurfaceStyles as z };
