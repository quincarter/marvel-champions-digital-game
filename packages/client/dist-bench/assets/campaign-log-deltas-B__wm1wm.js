// src/view/campaign-log-deltas.ts
var groupKey = (field, seatNumber) => `${field}:${seatNumber ?? "shared"}`;
function fieldValueOf(logBefore, field, seatNumber) {
	return seatNumber === null ? logBefore.shared[field] : logBefore.seats.find((s) => s.seatNumber === seatNumber)?.fields[field];
}
/** Whether `write` accumulates onto whatever the field already held, rather than replacing it outright. */
function isCumulative(write) {
	if (write.mode === "add" && write.value.kind === "number") return true;
	return write.mode === "append" && (write.value.kind === "cardList" || write.value.kind === "instructionList");
}
/** `current`, delta-adjusted against `before` (a number's difference, or a list's own prefix sliced off — a
* cumulative write only ever grows a list, never reorders or removes from it, so `before` is always its prefix). */
function deltaOf(current, before) {
	if (current.kind === "number") return {
		kind: "number",
		value: current.value - (before?.kind === "number" ? before.value : 0)
	};
	if (current.kind === "cardList") return {
		kind: "cardList",
		cardIds: current.cardIds.slice(before?.kind === "cardList" ? before.cardIds.length : 0)
	};
	if (current.kind === "instructionList") return {
		kind: "instructionList",
		ids: current.ids.slice(before?.kind === "instructionList" ? before.ids.length : 0)
	};
	return current;
}
/**
* `write.value`, delta-adjusted against `logBefore` for a cumulative write; every other write is used verbatim.
* The whole-entry counterpart of `resolvedWritesOf`'s per-step `deltaOf` — see `lastWriteGroupsOf`'s own doc.
*/
function resolvedValueOf(write, logBefore) {
	if (!isCumulative(write)) return write.value;
	return deltaOf(write.value, fieldValueOf(logBefore, write.field, write.seatNumber));
}
/**
* Every write in `entry`, collapsed to one per `(field, seat)` group: the group's *last* write, whatever its mode,
* in the order each group was first touched. This is the Aftermath's own semantic — see the module doc comment.
*/
function lastWriteGroupsOf(entry, fieldFilter) {
	const order = [];
	const lastByGroup = /* @__PURE__ */ new Map();
	entry.steps.forEach((step, stepIndex) => {
		if (step.skipped) return;
		step.writes.forEach((write, writeIndex) => {
			if (fieldFilter && !fieldFilter(write.field)) return;
			const key = groupKey(write.field, write.seatNumber);
			if (!lastByGroup.has(key)) order.push(key);
			lastByGroup.set(key, {
				write,
				stepIndex,
				writeIndex,
				step
			});
		});
	});
	return order.map((key) => {
		const found = lastByGroup.get(key);
		return {
			field: found.write.field,
			seatNumber: found.write.seatNumber,
			mode: found.write.mode,
			value: resolvedValueOf(found.write, entry.logBefore),
			stepIndex: found.stepIndex,
			writeIndex: found.writeIndex,
			step: found.step
		};
	});
}
/**
* Every write in `entry`, one row per `(step, field, seat)`: within a step, repeated writes to the same field+seat
* collapse to that step's own last write (mirrors a single instruction's own multiple writes, e.g. the four
* "units" writes GMW's own victory bullet makes in one step); across steps, a cumulative write's delta is taken
* against a *running* baseline this function carries step to step — the value the previous step in this entry left
* that field+seat at, falling back to `entry.logBefore` for the first step that ever touches it. A non-cumulative
* write (`set`/flag/etc.) still passes through verbatim, but also advances the running baseline, so a later
* cumulative write in the same entry deltas against wherever a `set` actually left the field. See the module doc
* comment for why this per-step accounting differs from `lastWriteGroupsOf`'s whole-entry collapse.
*/
function resolvedWritesOf(entry, fieldFilter) {
	const running = /* @__PURE__ */ new Map();
	const resolved = [];
	entry.steps.forEach((step, stepIndex) => {
		if (step.skipped) return;
		const order = [];
		const lastInStep = /* @__PURE__ */ new Map();
		step.writes.forEach((write, writeIndex) => {
			if (fieldFilter && !fieldFilter(write.field)) return;
			const key = groupKey(write.field, write.seatNumber);
			if (!lastInStep.has(key)) order.push(key);
			lastInStep.set(key, {
				write,
				writeIndex
			});
		});
		for (const key of order) {
			const { write, writeIndex } = lastInStep.get(key);
			const before = running.has(key) ? running.get(key) : fieldValueOf(entry.logBefore, write.field, write.seatNumber);
			const value = isCumulative(write) ? deltaOf(write.value, before) : write.value;
			running.set(key, write.value);
			resolved.push({
				field: write.field,
				seatNumber: write.seatNumber,
				mode: write.mode,
				value,
				stepIndex,
				writeIndex,
				step
			});
		}
	});
	return resolved;
}
/**
* Log fields a `removeFromCampaign` op reads its cards from (MC32's Future Past cards in the victory display, the
* allies under Find the Prisoners): the field only stages cards for the removal that follows, so the Log shows the
* removal itself ("X removed from the campaign"), never a second row that reads like an addition.
*/
function removalStagingFieldIds(definition) {
	const found = /* @__PURE__ */ new Set();
	const walk = (op) => {
		if (op.kind === "removeFromCampaign") {
			for (const card of op.cards) if (card.kind === "field") found.add(card.field);
		} else if (op.kind === "forEachSeat") op.ops.forEach(walk);
		else if (op.kind === "if") {
			op.then.forEach(walk);
			op.else?.forEach(walk);
		}
	};
	for (const node of definition.graph.nodes) for (const instruction of [
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	]) if (instruction.step.kind === "betweenGames") instruction.step.ops.forEach(walk);
	return found;
}
/**
* The fields no player-facing Dossier view lists: a `hidden` one (never shown anywhere), a `working` one (scratch the
* instructions use that the paper sheet never prints) and a field that only stages a removal (see above).
*/
function unlistedFieldIds(definition) {
	return /* @__PURE__ */ new Set([...definition.logFields.filter((field) => field.hidden || field.working).map((field) => field.id), ...removalStagingFieldIds(definition)]);
}
export { unlistedFieldIds as i, removalStagingFieldIds as n, resolvedWritesOf as r, lastWriteGroupsOf as t };
