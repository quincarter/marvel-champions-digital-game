import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { S as typeRole, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { n as McButton } from "./widgets-BW_6LTr4.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as competitiveOverOf } from "./competitive-over-DrIYE7Mp.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/competitive-over.ts
/**
* The Civil War Competitive result sheet (issue #883, plan M9; MC56 p. 17): over the game-over screen, one row per team
* with its result in words, how each won, and the tie-break panel (every measure the engine read, the deciding one
* marked) when the teams tied on win conditions. All of it comes from `view/competitive-over.ts`; nothing is computed
* here. The list scrolls inside a masked region and Close sits below it, so no control is on a scrolling region.
*/
var INK = surface.ink.hex;
var PAPER = surface.paper.hex;
var CompetitiveOverOverlay = class extends __webpack_exports__default.Scene {
	#data = {};
	#buttons = [];
	#region = null;
	#scroll = new VariableListScroll();
	#route = null;
	#stops = /* @__PURE__ */ new Map();
	constructor() {
		super(SCENES.competitiveOver);
	}
	init(data) {
		this.#data = data ?? {};
		this.#scroll = new VariableListScroll();
	}
	create() {
		this.#route = new FocusRoute(this, {
			onCancel: () => this.scene.stop(),
			primary: () => "close"
		});
		const redraw = () => this.#draw();
		this.scale.on("resize", redraw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", redraw, this);
			this.#clear();
		});
		this.#draw();
	}
	#over() {
		if (this.#data.preview) return this.#data.preview;
		const { game, config } = appSession().store.state;
		return game ? competitiveOverOf(game, config?.localSeats) : null;
	}
	#clear() {
		for (const b of this.#buttons) b.destroy();
		this.#buttons = [];
		this.#region?.destroy();
		this.#region = null;
	}
	#text(x, y, text, size, width, bold = false) {
		return this.add.text(x, y, text, textStyle(bold ? typeRole.rowTitle : typeRole.body, INK)).setFontSize(size).setWordWrapWidth(width, true);
	}
	#draw() {
		this.#clear();
		destroyChildren(this);
		this.#stops = /* @__PURE__ */ new Map();
		const over = this.#over();
		if (!over) {
			this.scene.stop();
			return;
		}
		const { width, height } = this.scale.gameSize;
		this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		this.add.graphics().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		const boxW = Math.min(560, width - 16);
		const titleH = this.#measureTitle(`${t("comp.over.heading")}: ${over.headline}`, boxW - 32);
		const listH = this.#measureList(boxW - 24 - 12, over) + 4;
		const chrome = 12 + titleH + 8 + 8 + 12 + hit.target;
		const boxH = Math.min(height - 16, 640, chrome + listH);
		const box = {
			x: (width - boxW) / 2,
			y: (height - boxH) / 2,
			width: boxW,
			height: boxH
		};
		const g = this.add.graphics();
		g.fillStyle(PAPER, 1).fillRect(box.x, box.y, box.width, box.height);
		g.lineStyle(4, INK, 1).strokeRect(box.x, box.y, box.width, box.height);
		const title = this.add.text(box.x + 16, box.y + 12, `${t("comp.over.heading")}: ${over.headline}`, textStyle(typeRole.barTitle, INK)).setWordWrapWidth(box.width - 32, true);
		const closeRect = {
			x: box.x + 16,
			y: box.y + box.height - 12 - hit.target,
			width: box.width - 32,
			height: hit.target
		};
		const close = () => {
			this.scene.stop();
		};
		this.#buttons.push(new McButton(this, {
			kind: "primary",
			label: t("comp.over.close"),
			type: {
				...typeRole.label,
				size: 12
			},
			rect: closeRect,
			onClick: close
		}));
		this.#stops.set("close", {
			rect: closeRect,
			activate: close
		});
		const top = title.y + title.height + 8;
		const inner = {
			x: box.x + 12,
			y: top,
			width: box.width - 24,
			height: closeRect.y - 8 - top
		};
		this.#list(inner, over);
		this.#route?.set(["close"], this.#stops);
	}
	/** The title's wrapped height, measured and thrown away. */
	#measureTitle(text, width) {
		const probe = this.add.text(0, 0, text, textStyle(typeRole.barTitle, INK)).setWordWrapWidth(width, true);
		const h = probe.height;
		probe.destroy();
		return h;
	}
	/** The height the result's words take at `width`, measured on texts that are thrown away. */
	#measureList(width, over) {
		return this.#walk(0, 0, width, over, false);
	}
	/** Lays out the result's rows, reasons and tie-break panel from `y0`; draws them, or only measures when `draw` is false. */
	#walk(x, y0, w, over, draw) {
		let y = y0;
		const g = draw ? this.add.graphics() : null;
		const text = (tx, ty, str, size, width, bold = false) => {
			const node = this.#text(tx, ty, str, size, width, bold);
			const h = node.height;
			if (!draw) node.destroy();
			return h;
		};
		for (const row of over.rows) {
			const head = `${row.mine ? "▶ " : ""}${row.sideLabel}: ${row.resultLabel}`;
			y += text(x, y, head, 17, w, true) + 2;
			for (const condition of row.conditions) y += text(x + 12, y, `• ${condition}`, 13, w - 12) + 2;
			y += 8;
		}
		if (over.reason) y += text(x, y, over.reason, 14, w, true) + 8;
		const panel = over.tieBreak;
		if (panel) {
			g?.fillStyle(INK, 1).fillRect(x, y, w, 2);
			y += 8;
			y += text(x, y, t("comp.over.title"), 17, w, true) + 2;
			y += text(x, y, panel.summary, 14, w, true) + 8;
			for (const measure of panel.measures) {
				const mark = measure.decided ? "★ " : "";
				y += text(x, y, `${mark}${measure.label}`, 13, w, measure.decided) + 2;
				const values = measure.values.map((v) => `${v.sideLabel} ${v.value}`).join("   ·   ");
				y += text(x + 12, y, values, 13, w - 12) + 8;
			}
		}
		return y - y0;
	}
	#list(inner, over) {
		const region = new McScrollRegion(this, {
			rect: inner,
			heights: [Math.max(inner.height, this.#measureList(inner.width - 12, over) + 4)],
			scroll: this.#scroll,
			clipInteractive: true
		});
		this.#region = region;
		const before = this.children.list.length;
		const w = inner.width - 12;
		const x = inner.x;
		this.#walk(x, inner.y + 2, w, over, true);
		const added = this.children.list.slice(before).filter((n) => n !== region.root);
		if (added.length > 0) region.content.add(added);
		region.refresh();
	}
};
export { CompetitiveOverOverlay };
