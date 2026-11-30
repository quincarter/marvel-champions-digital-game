import { I as sealHiddenPiles, ca as openEvidenceRows, oa as evidenceRowId } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
// src/view/evidence-model.ts
/** The three kinds of evidence, in the order MC50 p. 19 lists a combination. */
var EVIDENCE_KINDS = [
	"means",
	"motive",
	"opportunity"
];
/** The evidence input of a live state, or null in a game that has no evidence (every scenario but Baron Zemo). */
function evidenceInputOf(game) {
	const sealed = sealHiddenPiles(game);
	if (sealed.hiddenPileSizes === void 0 && sealed.revealedPileCards === void 0) return null;
	return {
		...sealed.revealedPileCards ? { revealedPileCards: sealed.revealedPileCards } : {},
		...sealed.hiddenPileSizes ? { hiddenPileSizes: sealed.hiddenPileSizes } : {},
		...sealed.accusation ? { accusation: sealed.accusation } : {}
	};
}
/** Every card id that came out of a pile faceup, across all piles. */
function faceupEvidenceOf(input) {
	return Object.values(input.revealedPileCards ?? {}).flat();
}
var nameOf = (lookup, id) => lookup(id)?.name ?? String(id);
/** "Chief Medical Officer" -> "MED": the first word that is not a title, three letters. Falls back to A, B, C on a clash. */
function boardMemberCodes(names) {
	const TITLES = /* @__PURE__ */ new Set([
		"chief",
		"officer",
		"the",
		"of",
		"board",
		"member"
	]);
	const codes = names.map((name) => {
		return (name.split(/\s+/).find((candidate) => !TITLES.has(candidate.toLowerCase())) ?? name).slice(0, 3).toUpperCase();
	});
	return new Set(codes).size === codes.length ? codes : names.map((_name, index) => String.fromCharCode(65 + index));
}
var distinct = (values) => [...new Set(values)];
/**
* The grid as three blocks by means: rows are motives, columns are opportunities, each cell the Board Member that
* combination names. `crossedOut` is the faceup evidence; a row is open when `openRows` (the engine's answer) holds it.
*/
function evidenceGridOf(grid, crossedOut, lookup) {
	const faceup = new Set(crossedOut);
	const open = new Set(openEvidenceRows({ revealedPileCards: { all: [...crossedOut] } }, grid).map(evidenceRowId));
	const memberIds = [...distinct(grid.map((row) => row.boardMember))].sort();
	const codes = boardMemberCodes(memberIds.map((id) => nameOf(lookup, id)));
	const codeOf = new Map(memberIds.map((id, index) => [id, codes[index]]));
	const kindOf = (id) => {
		const card = lookup(id);
		const kind = card && "evidence" in card ? card.evidence : void 0;
		return kind === "means" || kind === "motive" || kind === "opportunity" ? kind : null;
	};
	const cardView = (id) => ({
		cardId: id,
		name: nameOf(lookup, id),
		kind: kindOf(id),
		faceup: faceup.has(id)
	});
	const motives = distinct(grid.map((row) => row.motive));
	const opportunities = distinct(grid.map((row) => row.opportunity));
	return {
		blocks: distinct(grid.map((row) => row.means)).map((means) => {
			const cells = motives.map((motive) => opportunities.map((opportunity) => {
				const row = grid.find((r) => r.means === means && r.motive === motive && r.opportunity === opportunity);
				if (!row) return null;
				const rowId = evidenceRowId(row);
				return {
					rowId,
					...row,
					code: codeOf.get(row.boardMember) ?? "?",
					open: open.has(rowId)
				};
			}));
			return {
				means: cardView(means),
				motives: motives.map(cardView),
				opportunities: opportunities.map(cardView),
				cells
			};
		}),
		members: memberIds.map((id) => ({
			cardId: id,
			name: nameOf(lookup, id),
			code: codeOf.get(id) ?? "?",
			open: grid.filter((row) => row.boardMember === id && open.has(evidenceRowId(row))).length
		})),
		total: grid.length,
		openCount: open.size
	};
}
/** The four cards a combination names, in reading order, for the "what you are choosing" chips. */
function rowCardsOf(row, lookup) {
	return [
		row.means,
		row.motive,
		row.opportunity,
		row.boardMember
	].map((id, index) => ({
		cardId: id,
		name: nameOf(lookup, id),
		kind: index < 3 ? EVIDENCE_KINDS[index] : null,
		faceup: true
	}));
}
/** "Medical Records, Money, Security Clearance: Chief Medical Officer" */
function rowSummaryOf(row, lookup) {
	return `${nameOf(lookup, row.means)}, ${nameOf(lookup, row.motive)}, ${nameOf(lookup, row.opportunity)}: ${nameOf(lookup, row.boardMember)}`;
}
/**
* The accuse prompt as the sheet draws it. The option list is the engine's answer to "which rows are legal", so the
* open cells are the options (a grid row crossed out has no option), and a picked id that is not an option is no pick.
*/
function accuseSheetOf(choice, picked, lookup) {
	const prompt = choice.prompt;
	if (prompt.kind !== "accuse") return null;
	const grid = evidenceGridOf(prompt.grid, prompt.crossedOut, lookup);
	const offered = new Set(choice.options.map((option) => option.optionId));
	const blocks = grid.blocks.map((block) => ({
		...block,
		cells: block.cells.map((line) => line.map((cell) => cell ? {
			...cell,
			open: cell.open && offered.has(cell.rowId)
		} : cell))
	}));
	const pick = picked.find((id) => offered.has(id));
	const selected = pick ? prompt.grid.find((row) => evidenceRowId(row) === pick) ?? null : null;
	return {
		grid: {
			...grid,
			blocks
		},
		selected,
		selectedCards: selected ? rowCardsOf(selected, lookup) : [],
		summary: selected ? rowSummaryOf(selected, lookup) : "Pick a combination",
		openCount: choice.options.length,
		total: prompt.grid.length,
		canConfirm: selected !== null
	};
}
/** Pile names the scenario's cards use ("aim", "shield") and what the table calls them (MC50 p. 5). */
var PILE_TITLES = {
	aim: "A.I.M. envelope",
	shield: "S.H.I.E.L.D. envelope"
};
var pileTitleOf = (pile) => PILE_TITLES[pile] ?? pile;
var GUESS_WORDS = {
	means: "means",
	motive: "motive",
	opportunity: "opportunity",
	boardMember: "Board Member"
};
function answerOf(accusation, lookup) {
	if (!accusation || !accusation.accused && !accusation.mole) return null;
	const { accused = null, mole = null } = accusation;
	const wrong = accusation.wrong ?? [];
	let verdict = null;
	if (mole && accused) verdict = wrong.length === 0 ? "Every guess was right" : `${wrong.length} wrong: ${wrong.map((guess) => GUESS_WORDS[guess]).join(", ")}`;
	return {
		accused,
		mole,
		accusedCards: accused ? rowCardsOf(accused, lookup) : [],
		moleCards: mole ? rowCardsOf(mole, lookup) : [],
		wrong,
		accusedLine: accused ? rowSummaryOf(accused, lookup) : null,
		moleLine: mole ? rowSummaryOf(mole, lookup) : null,
		verdict
	};
}
/**
* The Evidence view: both piles by size while hidden, the faceup evidence, the grid with its crossed-out rows, and the
* answer once there is one. `grid` is the scenario's combinations (`AOS_EVIDENCE_COMBINATIONS`).
*/
function evidenceBoardOf(input, grid, lookup) {
	const revealed = input.revealedPileCards ?? {};
	const names = distinct([...Object.keys(input.hiddenPileSizes ?? {}), ...Object.keys(revealed)]);
	const faceupIds = faceupEvidenceOf(input);
	const asView = (id) => cardOnly(id, lookup);
	const piles = names.map((pile) => ({
		pile,
		title: pileTitleOf(pile),
		hiddenCount: input.hiddenPileSizes?.[pile] ?? 0,
		faceup: (revealed[pile] ?? []).map(asView)
	}));
	const answer = answerOf(input.accusation, lookup);
	const solved = input.accusation?.mole !== void 0;
	const gridView = evidenceGridOf(grid, faceupIds, lookup);
	const status = solved ? "The mole is unmasked" : `${gridView.openCount} of ${gridView.total} combinations open`;
	return {
		piles,
		gained: faceupIds.map(asView),
		grid: gridView,
		answer,
		solved,
		status
	};
}
function cardOnly(id, lookup) {
	const card = lookup(id);
	const kind = card && "evidence" in card ? card.evidence : void 0;
	return {
		cardId: id,
		name: card?.name ?? String(id),
		kind: kind === "means" || kind === "motive" || kind === "opportunity" ? kind : null,
		faceup: true
	};
}
export { faceupEvidenceOf as a, evidenceInputOf as i, evidenceBoardOf as n, evidenceGridOf as r, accuseSheetOf as t };
