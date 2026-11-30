import { a as issueStoryFor, i as issueNumberOf } from "./story-BYbBQe1z.js";
import { i as unlistedFieldIds, r as resolvedWritesOf } from "./campaign-log-deltas-B__wm1wm.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/campaign-run-model.ts
/**
* Short, on-brand words for a log field, matching the design's own examples ("2 prototypes", "3 delay"). Exported
* so `campaign-issue-model.ts` renders the same field the same way rather than falling back to the raw field id.
*/
var FIELD_SHORT_LABEL = {
	delayCounters: "delay",
	experimental: "prototypes",
	rescuedAllies: "rescued",
	techUpgrade: "tech",
	basicUpgrade: "condition",
	remainingHp: "HP",
	units: "unit"
};
/**
* MC16's "units" is a countable noun ("1 unit" / "5 units"); every other short label above reads fine unpluralized.
* Exported so the Dossier's Wallets panel (`campaign-dossier-model.ts`) pluralizes the same currency field the
* same way, rather than re-deciding it.
*/
var PLURALIZED_FIELDS = /* @__PURE__ */ new Set(["units"]);
/**
* `label` pluralized for `count`, iff `field` is in `PLURALIZED_FIELDS` — the one rule "3 units"/"1 unit" follows
* everywhere a field's own delta is shown (The Run, the Issue detail, the Dossier Log), so the same field never
* reads pluralized on one screen and singular on another.
*/
function pluralizeFieldWord(label, field, count) {
	return PLURALIZED_FIELDS.has(field) && count !== 1 ? `${label}s` : label;
}
/** `pluralizeFieldWord` starting from the Run's own short word — the common case every caller but the Issue
* detail (which has its own fuller label per field) wants. */
function pluralFieldLabel(field, count) {
	return pluralizeFieldWord(FIELD_SHORT_LABEL[field] ?? fieldIdWords(field), field, count);
}
/** A field id in plain lowercase words ("mainSchemeThreat" -> "main scheme threat"): the last resort, so a raw id is never shown. */
function fieldIdWords(field) {
	return field.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
}
/** Fields that hold what a seat has LEFT, not what a scenario added: "6 HP left", never "+6 HP", which reads as a gain. */
var REMAINING_FIELDS = /* @__PURE__ */ new Set(["remainingHp"]);
/**
* One number written to the log, in words: a gain or loss reads signed ("+3 units"), a remaining amount reads as what
* is left ("6 HP left"). `label` is the field's own word where the caller has a fuller one than the Run's.
*/
function deltaWords(field, n, label = pluralFieldLabel(field, n)) {
	return REMAINING_FIELDS.has(field) ? `${n} ${FIELD_SHORT_LABEL[field] ?? label} left` : `${signedCount(n)} ${label}`;
}
/** "+3", "-1", "0" — a delta reads as a delta, never as a bare magnitude that could be mistaken for a total. */
function signedCount(n) {
	return n >= 0 ? `+${n}` : `${n}`;
}
/**
* The issue a lost campaign was lost at (MC45 p. 20: winning the last scenario can still lose the campaign): the first
* node not marked completed, else the last. Null for any run that is not lost. A lost run's `nextNodeId` is cleared, so
* that node would otherwise read as a sealed issue that was never played.
*/
function lostAtNodeIdOf(record, nodeIds) {
	if (record.status !== "lost" || nodeIds.length === 0) return null;
	return nodeIds.find((id) => record.position.resolved[id] !== "completed") ?? nodeIds.at(-1);
}
/** "Campaign lost at issue #5" for a lost run, else null: the one sentence Saga, Cover and Dossier say a lost campaign with. */
function lostAtLineOf(record, nodeIds) {
	const nodeId = lostAtNodeIdOf(record, nodeIds);
	return nodeId === null ? null : t("campaign.lostAtLine", { number: nodeIds.indexOf(nodeId) + 1 });
}
/** The smallest rect (page-pixel space) containing every one of `rects` — a page split across issues crops to it. */
function unionRect(rects) {
	const x0 = Math.min(...rects.map((r) => r.x));
	const y0 = Math.min(...rects.map((r) => r.y));
	const x1 = Math.max(...rects.map((r) => r.x + r.w));
	const y1 = Math.max(...rects.map((r) => r.y + r.h));
	return {
		x: x0,
		y: y0,
		w: x1 - x0,
		h: y1 - y0
	};
}
/** `RunPageCrop` for an issue's `comicBeats` against the box's `pages`, or null (no pages, or issue has no beats). */
function pageCropFor(pages, comicBeats) {
	if (!pages || !comicBeats || comicBeats.length === 0) return null;
	const page = pages.find((candidate) => candidate.file === comicBeats[0].page);
	if (!page) return null;
	const rects = comicBeats.filter((ref) => ref.page === page.file).map((ref) => page.beats[ref.beatIndex]?.panel).filter((rect) => rect !== void 0);
	if (rects.length === 0) return null;
	return {
		file: page.file,
		width: page.width,
		height: page.height,
		rect: unionRect(rects),
		beats: rects
	};
}
/**
* "page 2, last panel" / "page 2, panel 2" — 1-based on both counters, "last" once the guided read's final beat
* for the current issue is also the page's own final beat (matches the design tile's own wording).
*/
function pageProgressLineFor(pages, comicBeats) {
	if (!pages || !comicBeats || comicBeats.length === 0) return null;
	const lastRef = comicBeats[comicBeats.length - 1];
	const pageIndex = pages.findIndex((candidate) => candidate.file === lastRef.page);
	const page = pages[pageIndex];
	if (pageIndex < 0 || !page) return null;
	const panel = lastRef.beatIndex === page.beats.length - 1 ? "last panel" : `panel ${lastRef.beatIndex + 1}`;
	return `Up next · page ${pageIndex + 1}, ${panel}`;
}
function ordinal(n) {
	const mod100 = n % 100;
	if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
	switch (n % 10) {
		case 1: return `${n}st`;
		case 2: return `${n}nd`;
		case 3: return `${n}rd`;
		default: return `${n}th`;
	}
}
/** A seat number to its hero's printed name, falling back to "Seat N" so a join never drops a seat silently. */
function heroLabelOf(seats, cardName) {
	return (seatNumber) => {
		const seat = seats.find((candidate) => candidate.seatNumber === seatNumber);
		return seat ? cardName(seat.identityCardId) : `Seat ${seatNumber}`;
	};
}
/** "3 units" (shared or every seat matched), "3 units each" (every seat's own award, all equal), or "Groot 3,
* Rocket 2 units" (seats differ) — one field's own deltas from `resolvedWritesOf`, never a running total. */
function numberDetailFor(field, deltas, heroLabel) {
	const values = deltas.map((delta) => delta.value.value);
	const seated = deltas.filter((delta) => delta.seatNumber !== null);
	if (seated.length === 0) return deltaWords(field, values[0]);
	if (values.every((value) => value === values[0])) return `${deltaWords(field, values[0])} each`;
	if (REMAINING_FIELDS.has(field)) return seated.map((delta) => `${heroLabel(delta.seatNumber)} ${deltaWords(field, delta.value.value)}`).join(", ");
	const parts = seated.map((delta) => `${heroLabel(delta.seatNumber)} ${signedCount(delta.value.value)}`);
	const anyPlural = values.some((value) => value !== 1);
	return `${parts.join(", ")} ${pluralFieldLabel(field, anyPlural ? 2 : 1)}`;
}
/** One row per seat-or-shared, its number deltas summed — a field several *victory* steps each award (GMW's
* `units` is written by both the main victory bullet and a separate bonus bullet) reads as one combined award,
* not one row per instruction. */
function summedBySeat(deltas) {
	const bySeat = /* @__PURE__ */ new Map();
	for (const delta of deltas) {
		if (delta.value.kind !== "number") continue;
		const key = delta.seatNumber === null ? "shared" : String(delta.seatNumber);
		const existing = bySeat.get(key);
		bySeat.set(key, existing && existing.value.kind === "number" ? {
			...existing,
			value: {
				kind: "number",
				value: existing.value.value + delta.value.value
			}
		} : delta);
	}
	return [...bySeat.values()];
}
/**
* A short, honest detail line for a won attempt, from what its steps actually wrote — never invented.
*
* `victoryInstructionIds` restricts this to the node's own `victory` block: a history entry also carries the
* *setup* steps that composed the game (GMW's Market spend, paid from units earned last issue), and those share
* the same log fields `victory` writes to (`units`) — the headline is "what this win earned", never netted
* against what was spent building the deck for it.
*/
function detailFor(entry, cardName, heroLabel, victoryInstructionIds, unlisted) {
	const resolved = resolvedWritesOf(entry, (fieldId) => !unlisted.has(fieldId)).filter((write) => victoryInstructionIds.has(write.step.instructionId));
	const firstPositive = resolved.find((write) => write.value.kind === "number" && write.value.value > 0);
	if (firstPositive) {
		const sameField = resolved.filter((write) => write.field === firstPositive.field && write.value.kind === "number");
		return numberDetailFor(firstPositive.field, summedBySeat(sameField), heroLabel);
	}
	const grants = entry.steps.filter((step) => victoryInstructionIds.has(step.instructionId)).flatMap((step) => step.grants);
	if (grants.length > 0) return grants.length === 1 ? `${cardName(grants[0].cardId)}` : `${grants.length} cards granted`;
	return null;
}
function resultLineFor(nodeId, history, cardName, heroLabel, victoryInstructionIds, unlisted) {
	const attempts = history.filter((entry) => entry.nodeId === nodeId);
	const winning = attempts.find((entry) => entry.outcome === "won") ?? attempts[attempts.length - 1];
	if (!winning || winning.outcome !== "won") return attempts.length > 0 ? "Lost" : "";
	const detail = detailFor(winning, cardName, heroLabel, victoryInstructionIds, unlisted);
	const tryNumber = attempts.indexOf(winning) + 1;
	const head = tryNumber <= 1 ? "Won" : `Won on ${ordinal(tryNumber)} try`;
	return detail ? `${head} · ${detail}` : head;
}
var finaleIdOf = (definition) => definition.graph.kind === "choice" ? definition.graph.finale?.nodeId ?? null : null;
/** A `choice` graph's run order: settled issues as resolved, the composed attempt, the open ones, the finale last. */
function choiceOrder(definition, resolved, attemptId) {
	const ids = definition.graph.nodes.map((node) => node.id);
	const finaleId = finaleIdOf(definition);
	const done = Object.keys(resolved).filter((id) => ids.includes(id));
	const rest = ids.filter((id) => !done.includes(id) && id !== finaleId);
	const current = attemptId && rest.includes(attemptId) ? [attemptId] : [];
	return [
		...done,
		...current,
		...rest.filter((id) => !current.includes(id)),
		...finaleId && !done.includes(finaleId) ? [finaleId] : []
	];
}
function campaignRunModel(record, definition, story, cardName = (id) => id) {
	const choice = definition.graph.kind === "choice";
	const currentId = record.attempt?.nodeId ?? record.position.nextNodeId;
	const nodeIds = choice ? choiceOrder(definition, record.position.resolved, currentId) : definition.graph.nodes.map((node) => node.id);
	const ended = record.status !== "active";
	const finaleId = finaleIdOf(definition);
	const finaleReady = definition.graph.nodes.every((node) => node.id === finaleId || record.position.resolved[node.id] === "completed");
	const heroLabel = heroLabelOf(record.seats, cardName);
	const unlisted = unlistedFieldIds(definition);
	const lostAt = choice ? null : lostAtNodeIdOf(record, nodeIds);
	const issues = nodeIds.map((id) => definition.graph.nodes.find((node) => node.id === id)).map((node) => {
		const resolved = record.position.resolved[node.id];
		const isCurrent = node.id === currentId;
		const reachable = !choice || !ended && (node.id !== finaleId || finaleReady);
		const status = isCurrent ? "current" : resolved || node.id === lostAt ? "finished" : reachable && choice ? "open" : "sealed";
		const issueStory = issueStoryFor(definition.campaignId, node.id);
		const title = issueStory?.title ?? node.label;
		const pageCrop = pageCropFor(story?.pages, issueStory?.comicBeats);
		if (status === "finished") return {
			nodeId: node.id,
			number: issueNumberOf(nodeIds, node.id),
			villain: issueStory?.villain ?? node.label,
			title,
			status,
			won: resolved === "completed",
			resultLine: node.id === lostAt ? "Campaign lost" : resultLineFor(node.id, record.history, cardName, heroLabel, new Set(node.victory.map((instruction) => instruction.id)), unlisted),
			teaser: null,
			blurb: null,
			pageProgressLine: null,
			pageCrop
		};
		if (status === "current") return {
			nodeId: node.id,
			number: issueNumberOf(nodeIds, node.id),
			villain: issueStory?.villain ?? node.label,
			title,
			status,
			won: null,
			resultLine: null,
			teaser: pageCrop ? null : issueStory?.teaser ?? null,
			blurb: pageCrop ? null : issueStory?.blurb ?? null,
			pageProgressLine: pageProgressLineFor(story?.pages, issueStory?.comicBeats),
			pageCrop
		};
		if (status === "open") return {
			nodeId: node.id,
			number: 0,
			villain: null,
			title,
			status,
			won: null,
			resultLine: null,
			teaser: null,
			blurb: null,
			pageProgressLine: null,
			pageCrop
		};
		return {
			nodeId: node.id,
			number: issueNumberOf(nodeIds, node.id),
			villain: null,
			title: "Sealed",
			status,
			won: null,
			resultLine: null,
			teaser: null,
			blurb: null,
			pageProgressLine: null,
			pageCrop
		};
	});
	const currentIndex = currentId ? nodeIds.indexOf(currentId) : -1;
	return {
		campaignName: record.name,
		box: record.box,
		issueNumber: currentIndex >= 0 ? currentIndex + 1 : choice && !ended ? Math.min(Object.keys(record.position.resolved).length + 1, nodeIds.length) : nodeIds.length,
		totalIssues: nodeIds.length,
		issues,
		finished: choice ? ended : currentId === null,
		won: record.status === "won",
		lost: record.status === "lost"
	};
}
export { fieldIdWords as a, pluralizeFieldWord as c, deltaWords as i, PLURALIZED_FIELDS as n, lostAtLineOf as o, campaignRunModel as r, lostAtNodeIdOf as s, FIELD_SHORT_LABEL as t };
