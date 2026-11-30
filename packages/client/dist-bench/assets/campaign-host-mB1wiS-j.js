import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, i as collectStops, p as uiSpecOf, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { c as glyphSetOf, l as glyphsExpanded } from "./input-shortcuts-BDd0Axu9.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { g as specsSignature, h as scaledGlyphHeight, i as glyphHeightFor, v as bindInputHints } from "./glyph-placement-Coi3m9df.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
// src/components/campaign/mc-campaign-page/mc-campaign-page.styles.ts
var McCampaignPageStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    container-type: inline-size;
  }
  .art {
    position: absolute;
    inset: 0;
    opacity: var(--campaign-art-opacity, 0.12);
    pointer-events: none;
  }
  mc-top-bar {
    position: relative;
    flex: none;
    min-height: var(--bar-height, 60px);
  }
  mc-top-bar[compact] {
    --mc-top-bar-back-min: 44px;
  }
  .content {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .actions {
    position: relative;
    flex: none;
  }
  .actions:empty {
    display: none;
  }
`;
// src/components/campaign/mc-campaign-page/McCampaignPage.ts
/** The event the frame's Back raises (the top bar's Back); the screen turns it into its own action. */
var CAMPAIGN_BACK_EVENT = "mc-campaign-back";
/**
* # Campaign page
* The frame every campaign screen sits in: the box art faded across the page, the ink top bar (Back, the title, a caption at the
* right), a default slot for the screen's own content and a slot for its action bar. It decides nothing about what the content is
* or does; the screen composes its own sections into the slots.
*
* It knows no scrolling and no layout inside the content: `--bar-height` and `--action-height` set on it (or an ancestor) size the
* bar and the action slot, and the content slot takes the rest of the column. `background` lists the parts a modal makes inert.
*
* @element mc-campaign-page
* @prop art - The page art (`PictureSource`), or null for none; drawn faded (`--campaign-art-opacity`, 0.12).
* @attr heading - The title in the bar, already translated.
* @attr right - The small caption at the bar's right edge.
* @attr back-name - What a screen reader says for a bare arrow ("◂"); the label otherwise.
* @attr back-label - The Back button's word ("◂" on a phone); no Back when empty.
* @prop backGlyph - The Back button's glyph (`HintGlyph`), or null.
* @attr compact - The phone bar.
* @slot - The screen's content.
* @slot actions - The screen's action bar.
* @slot end - What sits at the top bar's right end (a stamp, a counter); it keeps its own width.
* @slot overlay - Something over everything (a modal chooser); not part of `background`.
* @fires mc-campaign-back - A tap on Back.
*/
var McCampaignPage = class extends i$1 {
	static styles = [ThemeStyles, McCampaignPageStyles];
	static properties = {
		art: { attribute: false },
		heading: { type: String },
		right: { type: String },
		backLabel: {
			type: String,
			attribute: "back-label"
		},
		backName: {
			type: String,
			attribute: "back-name"
		},
		backGlyph: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.art = null;
		this.heading = "";
		this.right = "";
		this.backLabel = "";
		this.backName = "";
		this.backGlyph = null;
		this.compact = false;
	}
	/** The parts behind a modal (the bar, the content and the actions): a modal controller makes them inert while it is open. */
	get background() {
		const root = this.renderRoot;
		return [
			"mc-top-bar",
			".content",
			".actions"
		].map((selector) => root.querySelector(selector)).filter((part) => part !== null);
	}
	render() {
		return b`${this.art ? b`<mc-picture-tile class="art" .picture=${this.art} .frame=${0}></mc-picture-tile>` : A}
      <mc-top-bar
        .heading=${this.heading}
        .right=${this.right}
        .backLabel=${this.backLabel}
        .backName=${this.backName}
        .backGlyph=${this.backGlyph}
        ?compact=${this.compact}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(new CustomEvent(CAMPAIGN_BACK_EVENT, {
				bubbles: true,
				composed: true
			}));
		}}
      >
        <slot name="end" slot="end"></slot>
      </mc-top-bar>
      <div class="content"><slot></slot></div>
      <div class="actions"><slot name="actions"></slot></div>
      <slot name="overlay"></slot>`;
	}
};
// src/scenes/campaign/briefing/hints.ts
var SPEC = {
	back: {
		ids: "cancel",
		padOnly: false,
		control: 44
	},
	open: {
		ids: "pause",
		padOnly: true,
		control: 62
	},
	confirm: {
		ids: "pause",
		padOnly: true,
		control: 48
	},
	activate: {
		ids: "activate",
		padOnly: false,
		control: 24
	},
	inspect: {
		ids: "inspect",
		padOnly: false,
		control: 24
	},
	cancel: {
		ids: "cancel",
		padOnly: false,
		control: 24
	}
};
var BriefingHints = class {
	#snapshot = null;
	#signature = "";
	#binding;
	/** `onChange` builds the page again when what a glyph shows changed (a new device, a setting), not on every mouse move. */
	constructor(scene, onChange) {
		this.#binding = bindInputHints(scene, (snapshot) => {
			this.#snapshot = snapshot;
			const now = this.#signatureNow();
			if (now === this.#signature) return;
			this.#signature = now;
			onChange();
		});
	}
	dispose() {
		this.#binding.dispose();
	}
	#signatureNow() {
		const snapshot = this.#snapshot;
		if (!snapshot) return "";
		const { glyphSize, reducedMotion } = snapshot.settings;
		const parts = Object.keys(SPEC).map((key) => {
			const specs = this.#specsOf(key);
			return specs ? specsSignature(specs) : "";
		});
		return [
			glyphsExpanded(snapshot.state),
			glyphSize,
			reducedMotion,
			...parts
		].join("|");
	}
	#specsOf(key) {
		const snapshot = this.#snapshot;
		if (!snapshot) return null;
		const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
		const spec = SPEC[key];
		if (set === null || spec.padOnly && set !== "pad") return null;
		const specs = glyphsForShortcut(spec.ids, snapshot.state, snapshot.settings, null);
		return specs && specs.length > 0 ? specs : null;
	}
	/** The glyph for a control now, or null when there is none to show (touch only, or a pad-only hint on a keyboard). */
	glyph(key) {
		const snapshot = this.#snapshot;
		const specs = this.#specsOf(key);
		if (!snapshot || !specs) return null;
		return {
			specs: specs.map(uiSpecOf),
			height: scaledGlyphHeight(glyphHeightFor(SPEC[key].control), snapshot.settings.glyphSize),
			ground: "ink",
			expanded: glyphsExpanded(snapshot.state),
			still: snapshot.settings.reducedMotion
		};
	}
};
// src/scenes/campaign/shared/campaign-host.ts
/**
* The one small host every campaign screen's scene owns: what a screen element needs from the canvas around it, composed from the
* pieces that already exist rather than written again in each scene.
*
* - **Mounting** (`dom/element-region.ts`): the page element in a panel region over the canvas, with the card hover popover
*   drawn in the canvas (its box a hole in the panel) and the cards' hover events read from the page.
* - **Rendering** (`dom/scene-render.ts`): one render turn per draw. The page's model is set, the tree settles, and only the
*   latest turn of an open visit wires what reads the drawn page (the focus stops, the picture holds).
* - **Art** (`dom/picture-leases.ts`): one lease set per visit, bracketing every draw and given back at the end.
* - **Focus** (`scenes/focus-route.ts`): the route, built once per visit; its stops are read from the page after each draw and
*   whenever a section says it changed its own controls (`<event>-rendered`), and a native focus (a screen reader, Tab) moves it.
* - **Lifetime**: `signal` is this visit's AbortSignal. It aborts when the scene shuts down or a hand-over to another screen is
*   accepted, so an async load that returns late checks `host.signal.aborted` (or passes the signal on) and does nothing; a scene
*   object is reused across visits, so `alive` alone is not a visit.
* - **Leaving**: "a hand-over was asked for" is not "the visit ended". `navigate(go)` marks the host leaving at once (input, draws,
*   the stops' wiring and pending render callbacks stop, the last frame and its picture holds stay mounted until shutdown), runs
*   the transition, and only when it is accepted aborts the visit's signal. If the transition throws, rejects or is ignored
*   (`goToScreen` answers false), the screen is given back: input works and it draws again.
*
* A screen keeps its own model, actions and navigation: the host only owns the shared plumbing. Phaser is touched here and
* nowhere else in the screens' wiring (the resize, the art and language changes, the shutdown), so a later router can give the
* same page element another host without the screens changing: they talk to `draw()`, `signal`, `route`, `own()` and `close()`.
*
*   #host = new CampaignHost(this, { tag: "mc-x-page", paint: (page) => (page.model = modelOf(this.#state)), ... });
*   create(): this.#host.open(); this.#host.element.addEventListener(X_EVENT, ...); this.#host.draw();
*/
var CampaignHost = class {
	#scene;
	#options;
	#turns;
	#own = [];
	#requests = /* @__PURE__ */ new Map();
	#requestId = 0;
	/** Which visit this is: bumped by every `open()`; an asynchronous result checks the one it started under. */
	#visitId = 0;
	#alive = false;
	/** A hand-over was asked for and has not been refused: the screen takes no input and draws nothing new. */
	#leaving = false;
	#visit = new AbortController();
	#leases = new PictureLeases();
	#page = null;
	#route = null;
	#stops = /* @__PURE__ */ new Map();
	#cards = null;
	#hover = null;
	/** Bumped on every draw: a page that finished rendering for an older draw does not hand the route its stops. */
	#version = 0;
	constructor(scene, options) {
		this.#scene = scene;
		this.#options = options;
		this.#turns = new SceneRender(() => this.#alive && !this.#leaving);
	}
	/** The visit is open: its page is mounted and it listens for the screen's changes. */
	get alive() {
		return this.#alive && this.#scene.sys.isActive();
	}
	/** A hand-over to another screen is under way: the screen takes no input and draws nothing new. */
	get leaving() {
		return this.#leaving;
	}
	/** This visit's lifetime: aborted when the scene shuts down or hands over. Check it after every await. */
	get signal() {
		return this.#visit.signal;
	}
	/** The picture holds of this visit (hand them to the model; the host brackets each draw with `begin` and `end`). */
	get leases() {
		return this.#leases;
	}
	get element() {
		return this.#need().element;
	}
	get region() {
		return this.#need().region;
	}
	/** The focus route, built once per visit. */
	get route() {
		if (this.#route) return this.#route;
		const options = this.#options.route?.() ?? {};
		const blocked = options.blocked;
		return this.#route = new FocusRoute(this.#scene, {
			ring: domFocusRing,
			...options,
			blocked: () => this.#leaving || (blocked?.() ?? false)
		});
	}
	/** The stops of the page as last read, by key. */
	get stops() {
		return this.#stops;
	}
	/** The page's control that holds the route's focus, or null: what a scroll or a page key should act around. */
	focusedElement() {
		const key = this.#route?.focused ?? null;
		const page = this.#page?.element;
		if (key === null || !page) return null;
		return collectStops(page).find((stop) => stop.key === key)?.element ?? null;
	}
	/** The current visit's scope: hand this (not the host) to a flow that outlives callbacks, so a late one cannot touch a reopened scene. */
	scope() {
		const visit = this.#visit;
		const id = this.#visitId;
		return {
			signal: visit.signal,
			draw: () => {
				if (this.#visitId === id && !visit.signal.aborted) this.draw();
			},
			load: (key, run) => this.#load(visit, id, key, run),
			navigate: (go) => this.#navigate(visit, id, go)
		};
	}
	/**
	* A visit-scoped load under the current visit: `run(signal)` is one request under `key`. Nothing runs for a visit that has
	* ended (`stale` at once, `run` never called). A newer `load` of the same key aborts this one (latest wins), and so does the
	* visit ending; the signal passed to `run` is aborted then, so a fetch that takes it stops, and its result is dropped. The
	* outcome is `ok` only for the latest request of the still-open visit it started in, `stale` for any other, and `error` for a
	* rejection of that same one.
	*/
	load(key, run) {
		return this.#load(this.#visit, this.#visitId, key, run);
	}
	async #load(visit, visitId, key, run) {
		const open = () => this.#visitId === visitId && this.#visit === visit && !visit.signal.aborted && this.#alive;
		if (!open()) return { status: "stale" };
		this.#requests.get(key)?.control.abort();
		const id = ++this.#requestId;
		const control = new AbortController();
		const endWithVisit = () => control.abort();
		visit.signal.addEventListener("abort", endWithVisit, { once: true });
		this.#requests.set(key, {
			id,
			control
		});
		const latest = () => !control.signal.aborted && open() && this.#requests.get(key)?.id === id;
		try {
			const value = await run(control.signal);
			return latest() ? {
				status: "ok",
				value
			} : { status: "stale" };
		} catch (error) {
			return latest() ? {
				status: "error",
				error
			} : { status: "stale" };
		} finally {
			visit.signal.removeEventListener("abort", endWithVisit);
			if (this.#requests.get(key)?.id === id) this.#requests.delete(key);
		}
	}
	/** Runs `cleanup` when the visit closes (a listener, a hint binding): the host keeps no list of what a screen adds. */
	own(cleanup) {
		this.#own.push(cleanup);
	}
	/**
	* Starts a visit: mounts the page, wires hover, focus and art, and listens for the screen's size, art and language. Call from
	* the scene's `create`. The visit closes by itself when the scene shuts down.
	*/
	open() {
		this.#alive = true;
		this.#visitId += 1;
		this.#leaving = false;
		this.#turns.reopen();
		this.#visit = new AbortController();
		this.#leases = new PictureLeases();
		this.#route = null;
		this.#stops = /* @__PURE__ */ new Map();
		resetHoverCards(this.#scene);
		if (this.#options.redraw !== false) {
			const redraw = () => {
				if (this.#scene.sys.isActive() && !this.#leaving) this.draw();
			};
			this.#scene.scale.on("resize", this.#onResize, this);
			this.own(() => this.#scene.scale.off("resize", this.#onResize, this));
			this.own(onArtChange(redraw));
			this.own(onLanguageChange(redraw));
		}
		this.#scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.close());
		this.#mount();
	}
	#need() {
		if (!this.#page) throw new Error("CampaignHost: the page is not mounted (open() first, and not after close())");
		return this.#page;
	}
	#mount() {
		const { width, height } = this.#scene.scale.gameSize;
		const mounted = mountElement(this.#scene, this.#options.tag, {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		this.#leases.watch(element);
		const rendered = this.#options.renderedEvent;
		if (rendered) element.addEventListener(rendered, () => {
			this.#turns.after(element, () => this.syncStops());
		});
		for (const type of [
			"pointerdown",
			"pointerup",
			"mousedown",
			"mouseup",
			"click",
			"touchstart",
			"keydown",
			"keyup"
		]) element.addEventListener(type, (event) => {
			if (!this.#leaving) return;
			event.stopPropagation();
			event.preventDefault();
		}, true);
		let pressing = false;
		element.addEventListener("pointerdown", () => {
			pressing = true;
			setTimeout(() => pressing = false, 0);
		}, true);
		this.own(bindStopFocus(element, (key) => {
			if (!pressing && !this.#leaving) this.route.focusKey(key);
		}));
		const hover = new HoverPreview(this.#scene, {
			cardIds: () => this.#cards?.hovered() ?? /* @__PURE__ */ new Map(),
			area: (pointer) => screenHoverArea(this.#scene, pointer, { blocked: () => this.#options.hoverBlocked?.() ?? false })
		});
		this.#hover = hover;
		region.forwardMouseMoves(() => hover.suppress());
		region.setHoles(() => {
			const popover = hover.shownRect;
			return popover ? [popover] : [];
		});
		this.#cards = new CardEvents(region);
	}
	/**
	* Draws the page: the screen paints its model, the page settles, and only the latest draw of an open visit gives the route its
	* stops and gives back the picture holds the new draw did not take.
	*/
	draw = () => {
		const page = this.#page;
		if (!this.alive || this.#leaving || !page || this.#options.ready?.() === false) return;
		const version = ++this.#version;
		this.#leases.begin();
		resetHoverCards(this.#scene);
		const { width, height } = campaignFrame(this.#scene);
		page.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#options.paint(page.element, this.#leases);
		this.#turns.render(page.element, () => {
			this.#leases.end();
			if (version === this.#version) this.syncStops();
		}, () => this.#leases.end());
		this.#hover?.onDraw();
	};
	/** Reads the page's stops again and hands the route them, in the order the screen arranges. */
	syncStops() {
		const page = this.#page;
		if (!page || this.#leaving) return;
		const all = focusStopsOf(page.element, (target) => page.region.rectOf(target));
		const keys = this.#options.arrange ? this.#options.arrange([...all.keys()]) : [...all.keys()];
		this.#stops = new Map(keys.map((key) => [key, all.get(key)]));
		this.route.set([...keys], this.#stops);
	}
	/** Waits for the page to settle (a turn of the current draw), then runs `fn`: only if it is still current and open. */
	after(fn) {
		const page = this.#page;
		return page ? this.#turns.after(page.element, fn) : Promise.resolve(false);
	}
	#onResize = () => {
		if (!this.#leaving) this.draw();
	};
	/**
	* Hands over to another screen, in a way that can be refused. The host is leaving from the first moment (input, draws and the
	* pending render callbacks stop), `go` runs the transition (`goToScreen`, which answers whether it accepted the request, or a
	* promise of that), and only an accepted one ends the visit: the signal aborts, so a load still in flight does nothing when
	* it returns. A transition that throws, rejects or is ignored gives the screen back (input works, it draws again) and answers
	* false. Concurrent calls: the second answers false at once.
	*/
	navigate(go) {
		return this.#navigate(this.#visit, this.#visitId, go);
	}
	/**
	* The navigation of ONE visit: it captures the visit at entry and, after the transition, touches the host only if that visit is
	* still the current one. An older navigation that completes after its visit closed (the scene reopened as another) changes
	* nothing: it cannot abort the newer visit, drop its resize listener or clear its leaving state.
	*/
	async #navigate(visit, visitId, go) {
		const current = () => this.#visitId === visitId && this.#visit === visit;
		if (!current() || this.#leaving || !this.#alive) return false;
		this.#leaving = true;
		let accepted = false;
		try {
			accepted = await go() !== false;
		} catch (error) {
			console.error("CampaignHost: the hand-over failed", error);
		}
		if (!current() || !this.#alive) return accepted;
		if (accepted) {
			visit.abort();
			this.#scene.scale.off("resize", this.#onResize, this);
			return true;
		}
		this.#leaving = false;
		this.draw();
		return false;
	}
	/**
	* A hand-over that cannot be refused (the scene is being left for good): the host is leaving and the visit's signal aborts.
	* Prefer `navigate`.
	*/
	leave() {
		this.#leaving = true;
		this.#visit.abort();
		this.#scene.scale.off("resize", this.#onResize, this);
	}
	/** Ends the visit: the wait in flight, the signal, every cleanup and the page's wiring. Safe to call twice. */
	close() {
		this.#alive = false;
		this.#visit.abort();
		for (const { control } of this.#requests.values()) control.abort();
		this.#requests.clear();
		this.#turns.close();
		for (const cleanup of this.#own.splice(0)) cleanup();
		this.#hover?.destroy();
		this.#hover = null;
		this.#cards?.destroy();
		this.#cards = null;
		this.#leases.dispose();
		this.#page = null;
		this.#route = null;
	}
};
export { McCampaignPage as i, BriefingHints as n, CAMPAIGN_BACK_EVENT as r, CampaignHost as t };
