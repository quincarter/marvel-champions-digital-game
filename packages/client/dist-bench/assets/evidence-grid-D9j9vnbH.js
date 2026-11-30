import { S as typeRole, _ as signal, a as accent, b as surface, f as ink } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { h as fitWrapped, p as fitText, y as paintPanel } from "./widgets-BW_6LTr4.js";
// src/view/evidence-layout.ts
var GAP = 8;
var TITLE_HEIGHT = 24;
var HEAD_HEIGHT = 30;
var MAX_CELL_HEIGHT = 46;
function evidenceGridLayout(rect, blockCount = 3) {
	const stacked = rect.width < 600;
	const blocks = [];
	const blockWidth = stacked ? rect.width : (rect.width - GAP * (blockCount - 1)) / blockCount;
	const blockHeight = stacked ? (rect.height - GAP * (blockCount - 1)) / blockCount : rect.height;
	for (let index = 0; index < blockCount; index++) {
		const block = {
			x: stacked ? rect.x : rect.x + index * (blockWidth + GAP),
			y: stacked ? rect.y + index * (blockHeight + GAP) : rect.y,
			width: blockWidth,
			height: blockHeight
		};
		const rowHeadWidth = Math.round(Math.min(112, Math.max(70, block.width * .32)));
		const cellWidth = (block.width - rowHeadWidth) / 3;
		const gridTop = block.y + TITLE_HEIGHT + HEAD_HEIGHT;
		const cellHeight = Math.min(MAX_CELL_HEIGHT, Math.max(24, (block.y + block.height - gridTop) / 3));
		blocks.push({
			rect: block,
			title: {
				x: block.x,
				y: block.y,
				width: block.width,
				height: TITLE_HEIGHT
			},
			columnHeads: [
				0,
				1,
				2
			].map((column) => ({
				x: block.x + rowHeadWidth + column * cellWidth,
				y: block.y + TITLE_HEIGHT,
				width: cellWidth,
				height: HEAD_HEIGHT
			})),
			rowHeads: [
				0,
				1,
				2
			].map((row) => ({
				x: block.x,
				y: gridTop + row * cellHeight,
				width: rowHeadWidth,
				height: cellHeight
			})),
			cells: [
				0,
				1,
				2
			].map((row) => [
				0,
				1,
				2
			].map((column) => ({
				x: block.x + rowHeadWidth + column * cellWidth,
				y: gridTop + row * cellHeight,
				width: cellWidth,
				height: cellHeight
			})))
		});
	}
	return {
		stacked,
		blocks
	};
}
/** The height the grid wants when it has room to breathe, so a sheet can size itself around it. */
function evidenceGridWantedHeight(width) {
	return width < 600 ? 484 : 192;
}
// src/ui/evidence-grid.ts
/** "✕ Money" for evidence that is faceup, so the cross-out shows in the header too. */
var headText = (card) => card.faceup ? `✕ ${card.name}` : card.name;
function drawEvidenceGrid(scene, rect, view, options) {
	const first = scene.children.list.length;
	const layout = evidenceGridLayout(rect, view.blocks.length);
	const cellRects = /* @__PURE__ */ new Map();
	const cardRects = /* @__PURE__ */ new Map();
	const g = scene.add.graphics();
	const zone = (area, onPress) => {
		scene.add.zone(area.x, area.y, area.width, area.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on("pointerup", onPress);
	};
	const header = (area, card, size, lines, align) => {
		const pad = 4;
		const text = scene.add.text(0, 0, headText(card), {
			...textStyle(typeRole.rowTitle, surface.ink.hex, card.faceup ? ink.label : 1),
			align
		});
		text.setFontSize(size);
		if (lines === 1) fitText(text, area.width - 8, size);
		else fitWrapped(text, area.width - 8, lines, size);
		text.setOrigin(align === "center" ? .5 : 0, .5);
		text.setPosition(align === "center" ? area.x + area.width / 2 : area.x + pad, area.y + area.height / 2);
		cardRects.set(card.cardId, area);
		zone(area, () => options.onInspect(card.cardId));
	};
	view.blocks.forEach((block, index) => {
		const places = layout.blocks[index];
		if (!places) return;
		paintPanel(g, places.rect, "card", "rest");
		g.fillStyle(surface.ink.hex, 1).fillRect(places.title.x, places.title.y, places.title.width, places.title.height);
		const titleText = scene.add.text(0, 0, `${block.means.faceup ? "✕ " : ""}${block.means.name}`, textStyle(typeRole.rowTitle, surface.paper.hex)).setOrigin(0, .5);
		const tag = block.means.faceup ? "FACEUP" : "MEANS";
		const tagText = scene.add.text(places.title.x + places.title.width - 6, places.title.y + places.title.height / 2, tag, textStyle(typeRole.label, block.means.faceup ? signal.caution.hex : surface.paper.hex, block.means.faceup ? 1 : ink.secondary)).setOrigin(1, .5);
		titleText.setPosition(places.title.x + 6, places.title.y + places.title.height / 2);
		fitText(titleText, Math.max(40, tagText.x - tagText.width - 8 - titleText.x), 12);
		cardRects.set(block.means.cardId, places.title);
		zone(places.title, () => options.onInspect(block.means.cardId));
		block.opportunities.forEach((card, column) => header(places.columnHeads[column], card, 10, 2, "center"));
		block.motives.forEach((card, row) => header(places.rowHeads[row], card, 10, 2, "left"));
		block.cells.forEach((line, row) => line.forEach((cell, column) => {
			const area = places.cells[row]?.[column];
			if (!cell || !area) return;
			cellRects.set(cell.rowId, area);
			const picked = options.selected === cell.rowId;
			const mark = options.marks?.get(cell.rowId);
			const box = {
				x: area.x + 2,
				y: area.y + 2,
				width: area.width - 4,
				height: area.height - 4
			};
			if (picked) {
				g.fillStyle(surface.ink.hex, 1).fillRect(box.x, box.y, box.width, box.height);
				g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(box.x - 1, box.y - 1, box.width + 2, box.height + 2);
			} else if (cell.open) {
				g.fillStyle(surface.card.hex, 1).fillRect(box.x, box.y, box.width, box.height);
				g.lineStyle(2, surface.ink.hex, 1).strokeRect(box.x, box.y, box.width, box.height);
			} else {
				g.fillStyle(surface.parchment.hex, 1).fillRect(box.x, box.y, box.width, box.height);
				g.lineStyle(1, surface.ink.hex, ink.disabled).strokeRect(box.x, box.y, box.width, box.height);
			}
			if (mark) g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(box.x - 1, box.y - 1, box.width + 2, box.height + 2);
			const word = mark === "mole" ? `${cell.code} MOLE` : mark === "accused" ? `${cell.code} ACC.` : cell.code;
			const label = scene.add.text(area.x + area.width / 2, area.y + area.height / 2, cell.open || mark ? picked ? `✓ ${cell.code}` : word : `✕ ${cell.code}`, textStyle(typeRole.emphasis, picked ? surface.paper.hex : surface.ink.hex, cell.open || picked || mark ? 1 : ink.illegal)).setOrigin(.5);
			fitText(label, box.width - 4, 12);
			if (cell.open && options.onCell) {
				const press = options.onCell;
				zone(area, () => press(cell.rowId));
			}
		}));
	});
	return {
		cellRects,
		cardRects,
		objects: scene.children.list.slice(first)
	};
}
/**
* The Board Member key under the grid: each code, its name and how many rows it still holds, one tappable strip per
* member (Inspect opens the card). Returns each strip's rect by card id, for keyboard focus.
*/
function drawBoardMemberKey(scene, rect, members, onInspect) {
	const rects = /* @__PURE__ */ new Map();
	const gap = 8;
	const width = (rect.width - gap * (members.length - 1)) / Math.max(1, members.length);
	const g = scene.add.graphics();
	members.forEach((member, index) => {
		const strip = {
			x: rect.x + index * (width + gap),
			y: rect.y,
			width,
			height: rect.height
		};
		g.fillStyle(surface.parchment.hex, 1).fillRect(strip.x, strip.y, strip.width, strip.height);
		g.lineStyle(1, surface.ink.hex, ink.label).strokeRect(strip.x, strip.y, strip.width, strip.height);
		const text = scene.add.text(strip.x + 6, strip.y + strip.height / 2, `${member.code}  ${member.name} · ${member.open} open`, textStyle(typeRole.emphasis, surface.ink.hex)).setOrigin(0, .5);
		fitText(text, strip.width - 12, 11);
		scene.add.zone(strip.x, strip.y, strip.width, strip.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }).on("pointerup", () => onInspect(member.cardId));
		rects.set(member.cardId, strip);
	});
	return rects;
}
export { drawEvidenceGrid as n, evidenceGridWantedHeight as r, drawBoardMemberKey as t };
