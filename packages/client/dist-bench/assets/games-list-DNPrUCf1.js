import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface, d as hit, s as dotGrid } from "./tokens-73oS1jOt.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { c as addRowTapZone, n as McButton, p as fitText, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { i as removeConfirmParts, n as gameRowRects, o as playPlatformMarkOf, r as gameRowsOf, s as playPlatformSlotIn, t as gameRowParts } from "./games-list-model-C5OtCj-6.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as onSyncApplied } from "./sync-events-D2L_f6vR.js";
import { t as GAME_LABEL_NAMES } from "./game-label-names-Q7auDcyv.js";
import { t as drawBetaTagBeside } from "./beta-tag-BVRHu7MO.js";
import { i as gamesListFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import { n as setupMetrics } from "./setup-metrics-AqnKm5nj.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/ui/play-platform-icon.ts
/** Strokes and fills `mark` into `box` (a square) in `color`. Clears nothing: the caller owns the Graphics. */
function drawPlayPlatformIcon(graphics, mark, box, color, alpha = 1) {
	const unit = box.width / 24;
	const x = (value) => box.x + value * unit;
	const y = (value) => box.y + value * unit;
	for (const shape of mark.shapes) switch (shape.kind) {
		case "ring":
			graphics.lineStyle(shape.w * unit, color, alpha).strokeCircle(x(shape.cx), y(shape.cy), shape.r * unit);
			break;
		case "ellipse":
			graphics.lineStyle(shape.w * unit, color, alpha).strokeEllipse(x(shape.cx), y(shape.cy), shape.rx * 2 * unit, shape.ry * 2 * unit);
			break;
		case "line":
			graphics.lineStyle(shape.w * unit, color, alpha).lineBetween(x(shape.x1), y(shape.y1), x(shape.x2), y(shape.y2));
			break;
		case "box":
			graphics.lineStyle(shape.w * unit, color, alpha).strokeRect(x(shape.x), y(shape.y), shape.width * unit, shape.height * unit);
			break;
		case "fillBox":
			graphics.fillStyle(color, alpha).fillRect(x(shape.x), y(shape.y), shape.width * unit, shape.height * unit);
			break;
		case "dot": graphics.fillStyle(color, alpha).fillCircle(x(shape.cx), y(shape.cy), shape.r * unit);
	}
}
// src/ui/games-list.ts
var PAPER = surface.paper.hex;
function drawGamesList(scene, options) {
	return options.confirming ? drawConfirm(scene, options, options.confirming) : drawRows(scene, options);
}
function drawRows(scene, options) {
	const { area, rows } = options;
	const buttons = [];
	const stops = /* @__PURE__ */ new Map();
	const layout = gameRowRects(area, rows.length);
	const heights = [Math.max(area.height, layout.height)];
	const region = new McScrollRegion(scene, {
		rect: area,
		heights,
		scroll: options.scroll,
		clipInteractive: true
	});
	const inRegion = () => area;
	const suppress = () => region.isDragSuppressingClick;
	const before = scene.children.list.length;
	rows.forEach((row, index) => {
		const rect = layout.rows[index];
		const parts = gameRowParts(rect);
		const go = () => {
			if (!row.needsUpdate) options.onResume(row);
		};
		const ask = () => options.onAskRemove(row);
		scene.add.rectangle(rect.x, rect.y, rect.width, rect.height, PAPER, .1).setOrigin(0, 0).setStrokeStyle(2, PAPER, .55);
		addRowTapZone(scene, rect, {
			onClick: go,
			enabled: options.enabled && !row.needsUpdate,
			clip: inRegion,
			suppressClick: suppress
		});
		const mark = playPlatformMarkOf(row.save.lastPlayedOn);
		if (mark) {
			const slot = playPlatformSlotIn({
				...rect,
				width: parts.iconInset + 14,
				height: parts.resume.y - rect.y
			});
			drawPlayPlatformIcon(scene.add.graphics(), mark, slot.box, PAPER, .9);
		}
		const title = scene.add.text(parts.text.x, parts.text.y, row.title, textStyle(typeRole.rowTitle, PAPER));
		title.setWordWrapWidth(parts.text.width);
		for (const size of [
			15,
			14,
			13,
			12
		]) {
			title.setFontSize(size);
			const lines = size >= 14 ? 1 : 2;
			if (title.height <= size * lines * typeRole.rowTitle.lineHeight + 2) break;
		}
		const second = [row.kicker, row.detail].filter((part) => part !== null).join(" · ");
		const detail = scene.add.text(parts.text.x, title.y + title.height + 4, second, textStyle(typeRole.body, PAPER, .8));
		fitText(detail, parts.text.width, 12);
		if (row.needsUpdate) {
			const note = scene.add.text(parts.resume.x, parts.resume.y, t("title.games.needsUpdate"), textStyle(typeRole.rowTitle, PAPER)).setWordWrapWidth(parts.resume.width).setFontSize(13);
			note.setY(parts.resume.y + Math.max(0, (parts.resume.height - note.height) / 2));
		} else buttons.push(new McButton(scene, {
			kind: "primary",
			label: t("title.games.resume"),
			type: typeRole.menuButton,
			rect: parts.resume,
			enabled: options.enabled,
			onClick: go,
			clip: inRegion,
			suppressClick: suppress
		}));
		const watch = () => options.onWatch(row);
		buttons.push(new McButton(scene, {
			kind: "onInk",
			label: t("gamesList.watch"),
			type: {
				...typeRole.rowTitle,
				size: 13
			},
			rect: parts.watch,
			enabled: options.enabled && !row.needsUpdate,
			onClick: watch,
			clip: inRegion,
			suppressClick: suppress
		}), new McButton(scene, {
			kind: "onInk",
			label: t("title.games.remove"),
			type: {
				...typeRole.rowTitle,
				size: 13
			},
			rect: parts.remove,
			enabled: options.enabled,
			onClick: ask,
			clip: inRegion,
			suppressClick: suppress
		}));
		const offsetBy = (r) => () => ({
			...r,
			y: r.y - options.scroll.offsetPx
		});
		const bringIntoView = () => {
			const top = rect.y - area.y - options.scroll.offsetPx;
			const over = top + rect.height - area.height;
			if (top < 0) region.scrollByPx(top);
			else if (over > 0) region.scrollByPx(over);
		};
		stops.set(`game:${row.id}`, {
			rect: offsetBy(parts.resume),
			activate: go,
			ensureVisible: bringIntoView
		});
		if (!row.needsUpdate) stops.set(`game-watch:${row.id}`, {
			rect: offsetBy(parts.watch),
			activate: watch,
			ensureVisible: bringIntoView
		});
		stops.set(`game-remove:${row.id}`, {
			rect: offsetBy(parts.remove),
			activate: ask,
			ensureVisible: bringIntoView
		});
	});
	const added = scene.children.list.slice(before);
	if (added.length > 0) region.content.add(added);
	region.refresh();
	return {
		buttons,
		stops,
		region
	};
}
function drawConfirm(scene, options, row) {
	const parts = removeConfirmParts(options.area);
	const stops = /* @__PURE__ */ new Map();
	scene.add.rectangle(options.area.x, options.area.y, options.area.width, options.area.height, PAPER, .1).setOrigin(0, 0).setStrokeStyle(2, PAPER, .55);
	const pad = 12;
	const wrap = parts.message.width - 24;
	const name = scene.add.text(parts.message.x + pad, parts.message.y + pad, row.title, textStyle(typeRole.rowTitle, PAPER)).setWordWrapWidth(wrap).setFontSize(15);
	scene.add.text(parts.message.x + pad, name.y + name.height + 8, t("title.games.confirm"), textStyle(typeRole.body, PAPER, .9)).setWordWrapWidth(wrap).setFontSize(14).setLineSpacing(3);
	if (options.error) scene.add.text(parts.message.x + pad, parts.message.y + parts.message.height - 20, options.error, textStyle(typeRole.body, PAPER)).setWordWrapWidth(wrap).setFontSize(13).setColor("#ffb4a8");
	const keep = () => options.onKeep();
	const remove = () => options.onRemove(row);
	const buttons = [new McButton(scene, {
		kind: "onInk",
		label: t("title.games.keep"),
		type: typeRole.menuButton,
		rect: parts.keep,
		enabled: options.enabled,
		onClick: keep
	}), new McButton(scene, {
		kind: "primary",
		label: t("title.games.remove"),
		type: typeRole.menuButton,
		rect: parts.remove,
		enabled: options.enabled,
		onClick: remove
	})];
	options.hints?.button(buttons[0], ["cancel"], "ink");
	stops.set("remove-keep", {
		rect: parts.keep,
		activate: keep
	});
	stops.set("remove-confirm", {
		rect: parts.remove,
		activate: remove
	});
	return {
		buttons,
		stops,
		region: null
	};
}
// src/scenes/games-list.ts
/**
* "In-progress games" as a full-screen overlay over the Title (device sync, #276): the phone has no spare height for
* the art-panel list a desktop Title draws, so its "In-progress games (N)" menu row opens this instead. Same list,
* same rows (`ui/games-list.ts`): tap a game to resume it, Remove (after a question) to retire it. The close button and
* Escape (or B) go back to the Title; Escape while the question is up answers "Keep it" first.
*
* The Title owns resuming, so a tapped row hands the save back through `onResume` after this closes.
*/
var GamesListOverlay = class extends __webpack_exports__default.Scene {
	#data;
	#saves = [];
	#buttons = [];
	#route = null;
	#hints;
	#region = null;
	/** Resumes the first game that can be resumed: what Start does (never A with nothing focused). */
	#startResume = null;
	#scroll = new VariableListScroll();
	#confirming = null;
	#busy = false;
	#error = null;
	constructor() {
		super(SCENES.gamesList);
	}
	create(data) {
		this.#data = data;
		this.#saves = data.saves;
		this.#confirming = null;
		this.#busy = false;
		this.#scroll = new VariableListScroll();
		const from = this.scene.get(data.from);
		if (from) from.input.enabled = false;
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#route = new FocusRoute(this, {
			onCancel: () => this.#cancel(),
			onPage: (direction) => this.#region?.scrollByPx(direction * this.#region.rect.height * .9),
			onHomeEnd: (edge) => this.#region?.scrollByPx(edge === "home" ? -1e6 : 1e6),
			onScroll: (_dx, dy) => this.#region?.scrollByPx(dy),
			onPause: () => this.#startResume?.()
		});
		const unsubscribeSync = onSyncApplied(() => {
			if (!this.sys.isActive()) return;
			appSession().store.activeSaves().then((saves) => {
				if (!this.sys.isActive()) return;
				this.#saves = saves;
				if (this.#confirming !== null && !saves.some((save) => save.id === this.#confirming)) this.#confirming = null;
				this.#draw();
			});
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			unsubscribeSync();
			this.#hints.dispose();
			this.scale.off("resize", onResize, this);
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
			if (from) from.input.enabled = true;
		});
		this.#draw();
	}
	#resume(row) {
		this.scene.stop();
		this.#data.onResume(row.save);
	}
	#cancel() {
		if (this.#confirming !== null) {
			this.#confirming = null;
			this.#error = null;
			this.#draw();
			return;
		}
		this.scene.stop();
	}
	#rows() {
		return gameRowsOf(this.#saves, GAME_LABEL_NAMES, Date.now());
	}
	async #remove(row) {
		if (this.#busy) return;
		this.#busy = true;
		this.#error = null;
		this.#draw();
		try {
			await appSession().store.retireSave(row.id);
			this.#confirming = null;
		} catch (cause) {
			this.#error = `Could not remove it: ${cause instanceof Error ? cause.message : String(cause)}`;
		}
		this.#busy = false;
		this.#saves = await appSession().store.activeSaves();
		this.#data.onChanged();
		if (this.sys.isActive()) this.#draw();
	}
	#draw() {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints.reset();
		this.#region = null;
		this.#startResume = null;
		const { width, height } = this.scale.gameSize;
		const { pad } = setupMetrics(width, height);
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.rectangle(0, 0, width, height, surface.ink.hex).setOrigin(0, 0);
		paintDotGrid(this, {
			x: 0,
			y: 0,
			width,
			height
		}, "ink", dotGrid.onInk);
		const stops = /* @__PURE__ */ new Map();
		const rows = this.#rows();
		const paper = surface.paper.hex;
		const heading = this.add.text(pad, pad + 4, `IN-PROGRESS GAMES (${rows.length})`, textStyle(typeRole.pageTitle, paper));
		const closeRect = {
			x: width - pad - hit.target,
			y: pad,
			width: hit.target,
			height: hit.target
		};
		for (let size = typeRole.pageTitle.size; size >= 18; size--) {
			heading.setFontSize(size);
			if (drawBetaTagBeside(this, heading, closeRect.x - 8) || false) break;
		}
		const close = () => void this.scene.stop();
		this.#buttons.push(new McButton(this, {
			kind: "onInk",
			label: "✕",
			type: typeRole.menuButton,
			rect: closeRect,
			onClick: close
		}));
		stops.set("close", {
			rect: closeRect,
			activate: close
		});
		if (this.#confirming === null) this.#hints.button(this.#buttons.at(-1), ["cancel"], "ink");
		const top = pad + hit.target + 12;
		const columnWidth = Math.min(width - pad * 2, 560);
		const area = {
			x: (width - columnWidth) / 2,
			y: top,
			width: columnWidth,
			height: height - top - pad
		};
		const confirming = this.#confirming === null ? null : rows.find((row) => row.id === this.#confirming) ?? null;
		if (rows.length === 0) this.add.text(area.x, area.y + 8, "No games in progress.", textStyle(typeRole.body, paper, .8)).setFontSize(16);
		else {
			const confirmArea = confirming ? {
				...area,
				height: Math.min(area.height, 240)
			} : area;
			const drawn = drawGamesList(this, {
				area: confirmArea,
				rows,
				scroll: this.#scroll,
				confirming,
				enabled: !this.#busy,
				error: this.#error,
				hints: this.#hints,
				onResume: (row) => this.#resume(row),
				onWatch: (row) => {
					this.scene.stop();
					this.#data.onWatch(row.save);
				},
				onAskRemove: (row) => {
					this.#confirming = row.id;
					this.#draw();
				},
				onKeep: () => this.#cancel(),
				onRemove: (row) => void this.#remove(row)
			});
			this.#buttons.push(...drawn.buttons);
			this.#region = drawn.region;
			const first = confirming ? null : rows.find((row) => !row.needsUpdate) ?? null;
			this.#startResume = first && !this.#busy ? () => this.#resume(first) : null;
			for (const [key, stop] of drawn.stops) stops.set(key, stop);
		}
		this.#route?.set([...confirming ? [] : ["close"], ...gamesListFocusOrder(rows.map((row) => row.id), confirming !== null)], stops);
	}
};
export { GamesListOverlay };
