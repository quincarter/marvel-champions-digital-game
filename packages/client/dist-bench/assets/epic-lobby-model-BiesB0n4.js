import { y as seatRows } from "./room-lobby-model-DSnFThL2.js";
var MAX_EPIC_TABLES = 8;
var tableIdOf = (index) => `t${index + 1}`;
var podIdOf = (index) => `p${index + 1}`;
var seatIdOf = (table, index) => `${table}s${index + 1}`;
/** A new seat has no label: its hero is the deck its player brings. */
var unsetSeat = (table, index) => ({
	id: seatIdOf(table, index),
	table
});
/** `difficulty` as the table carries it (opaque JSON in the room): anything but "expert" is standard. */
var difficultyOf = (value) => value === "expert" ? "expert" : "standard";
/** The starting plan: two tables in one pod, one open seat each. */
function newEpicPlan() {
	const tables = [0, 1].map((i) => ({
		id: tableIdOf(i),
		name: `Table ${i + 1}`,
		pod: podIdOf(0),
		difficulty: "standard"
	}));
	return {
		tables,
		pods: [{
			id: podIdOf(0),
			name: "Pod 1"
		}],
		seats: tables.map((table) => unsetSeat(table.id, 0))
	};
}
/** The plan the room reports now (null in a standard room). */
function planOf(state) {
	const epic = state.epic;
	if (!epic) return null;
	const labelOf = new Map(state.seats.map((s) => [s.id, s.label]));
	return {
		tables: epic.tables.map((t) => ({
			id: t.id,
			name: t.name,
			pod: t.pod,
			difficulty: difficultyOf(t.difficulty)
		})),
		pods: epic.pods.map((p) => ({
			id: p.id,
			name: p.name
		})),
		seats: epic.tables.flatMap((t) => t.seats.map((id) => {
			const label = labelOf.get(id) ?? "";
			return {
				id,
				...label === "" ? {} : { label },
				table: t.id
			};
		}))
	};
}
/** Pods named by no table are dropped; the rest keep their order. */
function tidyPods(tables, pods) {
	const used = new Set(tables.map((t) => t.pod));
	return pods.filter((p) => used.has(p.id));
}
/** The plan with exactly `count` tables (clamped to 2..8): new ones join the last table's pod with one open seat. */
function withTableCount(plan, count) {
	const wanted = Math.min(MAX_EPIC_TABLES, Math.max(2, Math.floor(count)));
	if (wanted === plan.tables.length) return plan;
	if (wanted < plan.tables.length) {
		const tables = plan.tables.slice(0, wanted);
		const ids = new Set(tables.map((t) => t.id));
		return {
			tables,
			pods: tidyPods(tables, plan.pods),
			seats: plan.seats.filter((s) => ids.has(s.table ?? ""))
		};
	}
	const tables = [...plan.tables];
	const seats = [...plan.seats];
	const pod = tables[tables.length - 1]?.pod ?? podIdOf(0);
	while (tables.length < wanted) {
		const id = tableIdOf(tables.length);
		tables.push({
			id,
			name: `Table ${tables.length + 1}`,
			pod,
			difficulty: "standard"
		});
		seats.push(unsetSeat(id, 0));
	}
	return {
		tables,
		pods: plan.pods.length > 0 ? plan.pods : [{
			id: pod,
			name: "Pod 1"
		}],
		seats
	};
}
var changeTable = (plan, id, change) => ({
	...plan,
	tables: plan.tables.map((t) => t.id === id ? {
		...t,
		...change
	} : t)
});
/** The plan with a table renamed (trimmed, at most 40 characters; blank keeps the old name). */
function withTableName(plan, id, name) {
	const kept = name.trim().slice(0, 40);
	return kept === "" ? plan : changeTable(plan, id, { name: kept });
}
/** The plan with a table's difficulty flipped between standard and expert (each group plays its own, MC55 p. 12). */
function withNextDifficulty(plan, id) {
	const table = plan.tables.find((t) => t.id === id);
	if (!table) return plan;
	return changeTable(plan, id, { difficulty: difficultyOf(table.difficulty) === "expert" ? "standard" : "expert" });
}
/**
* The plan with the table moved to its next pod: the pods the other tables are in, in order, then a new pod of its own,
* then back to the first. A table with no other table to share with stays where it is.
*/
function withNextPod(plan, id) {
	const table = plan.tables.find((t) => t.id === id);
	if (!table) return plan;
	const others = plan.tables.filter((t) => t.id !== id);
	const existing = plan.pods.filter((p) => others.some((t) => t.pod === p.id));
	if (existing.length === 0) return plan;
	const order = [...existing.map((p) => p.id), "new"];
	const next = order[(order.indexOf(table.pod) + 1) % order.length] ?? "new";
	const pods = [...existing];
	let target = next;
	if (next === "new") {
		let n = pods.length;
		do
			target = podIdOf(n++);
		while (plan.pods.some((p) => p.id === target) && n < 32);
		pods.push({
			id: target,
			name: `Pod ${pods.length + 1}`
		});
	}
	const tables = plan.tables.map((t) => t.id === id ? {
		...t,
		pod: target
	} : t);
	return {
		...plan,
		tables,
		pods: tidyPods(tables, pods)
	};
}
/** The plan with a table having `count` seats (1 to 4): new seats are open with no hero chosen. */
function withSeatCount(plan, id, count) {
	const wanted = Math.min(4, Math.max(1, Math.floor(count)));
	const mine = plan.seats.filter((s) => s.table === id);
	if (mine.length === wanted) return plan;
	if (mine.length > wanted) {
		const drop = new Set(mine.slice(wanted).map((s) => s.id));
		return {
			...plan,
			seats: plan.seats.filter((s) => !drop.has(s.id))
		};
	}
	const taken = new Set(plan.seats.map((s) => s.id));
	const added = [];
	for (let n = 0; mine.length + added.length < wanted; n++) {
		const seat = unsetSeat(id, n);
		if (!taken.has(seat.id)) {
			added.push(seat);
			taken.add(seat.id);
		}
	}
	const seats = plan.tables.flatMap((t) => [...plan.seats.filter((s) => s.table === t.id), ...t.id === id ? added : []]);
	return {
		...plan,
		seats
	};
}
var STATUS_KEYS = {
	lobby: "epic.status.lobby",
	setup: "epic.status.setup",
	player: "epic.status.player",
	villain: "epic.status.villain",
	halted: "epic.status.halted",
	waiting: "epic.status.waiting",
	dropped: "epic.status.dropped",
	over: "epic.status.over"
};
/** A table's status in words (never colour alone). */
var statusKey = (status) => STATUS_KEYS[status];
/** One card per table, in table order: its seats, host, pod and difficulty. */
function epicTableViews(state, ctx) {
	const epic = state.epic;
	if (!epic) return [];
	const rows = seatRows(state, ctx);
	const organizer = state.participants.find((p) => p.role === "host");
	const hostsElsewhere = (table) => organizer !== void 0 && epic.tables.some((t) => t.id !== table.id && t.host === organizer.id);
	return epic.tables.map((table) => {
		const seats = table.seats.flatMap((id) => rows.filter((r) => r.id === id));
		const choices = [];
		for (const id of table.seats) {
			const holder = state.seats.find((s) => s.id === id)?.holder ?? null;
			const person = holder === null ? void 0 : state.participants.find((p) => p.id === holder);
			if (person && !choices.some((c) => c.id === person.id)) choices.push({
				id: person.id,
				name: person.name
			});
		}
		if (organizer && !hostsElsewhere(table) && !choices.some((c) => c.id === organizer.id)) choices.push({
			id: organizer.id,
			name: organizer.name
		});
		return {
			id: table.id,
			name: table.name,
			podName: epic.pods.find((p) => p.id === table.pod)?.name ?? table.pod,
			difficulty: difficultyOf(table.difficulty),
			hostName: table.hostName,
			hostConnected: table.hostConnected,
			mine: table.myRole === "host",
			status: table.status,
			seats,
			seatCount: table.seats.length,
			hostChoices: choices,
			canAddSeat: table.seats.length < 4,
			canRemoveSeat: table.seats.length > 1
		};
	});
}
/** Why Start is off, or null when the organizer may press it: every table has a host and every seat a holder. */
function epicStartBlock(state) {
	const epic = state.epic;
	if (!epic || state.role !== "host") return { key: "room.start.hostOnly" };
	if (state.connection !== "connected") return { key: "room.start.notConnected" };
	if (epic.start) return { key: "room.start.started" };
	if (epic.tables.length < 2) return { key: "epic.start.fewTables" };
	const hasDeck = (id) => state.seats.find((s) => s.id === id)?.deck != null;
	for (const table of epic.tables) if (table.seats.length === 0) return {
		key: "epic.start.noSeats",
		params: { table: table.name }
	};
	for (const table of epic.tables) if (table.seats.some((id) => !hasDeck(id))) return {
		key: "epic.start.deckNotSet",
		params: { table: table.name }
	};
	const open = state.seats.filter((s) => s.holder === null).length;
	if (open > 0) return {
		key: "room.start.openSeats",
		params: { count: open }
	};
	const mismatched = state.seats.find((s) => s.mismatch);
	if (mismatched) return {
		key: "room.start.versionMismatch",
		params: { name: mismatched.holderName ?? "" }
	};
	for (const table of epic.tables) {
		if (table.host === null) return {
			key: "epic.start.noHost",
			params: { table: table.name }
		};
		if (!table.hostConnected) return {
			key: "epic.start.hostAway",
			params: {
				table: table.name,
				name: table.hostName ?? ""
			}
		};
	}
	const away = state.seats.find((s) => !s.holderConnected);
	if (away) return {
		key: "room.start.holderAway",
		params: { name: away.holderName ?? "" }
	};
	return null;
}
/** The time limit choices the lobby cycles through, in minutes: none, then 60 to 240 (the insert's default is 180). */
var TIME_LIMIT_CHOICES = [
	null,
	60,
	90,
	120,
	180,
	240
];
/** The next time limit in the cycle (an unlisted value goes to the first listed one). */
function nextTimeLimit(current) {
	return TIME_LIMIT_CHOICES[(TIME_LIMIT_CHOICES.indexOf(current) + 1) % TIME_LIMIT_CHOICES.length] ?? null;
}
/** `90` as "1 h 30 min", `120` as "2 h", `45` as "45 min". */
function minutesText(minutes) {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return [h > 0 ? `${h} h` : "", m > 0 || h === 0 ? `${m} min` : ""].filter(Boolean).join(" ");
}
/**
* "Choose a group in your pod": the engine offers each group by its id (a table's id). The table's name is what the
* player knows it by; the id is kept for any label that is not a table of this game.
*/
function isGroupChoice(epic, labels) {
	return epic !== null && labels.length > 1 && labels.every((label) => epic.tables.some((table) => table.id === label));
}
function groupOptionLabel(epic, label) {
	return epic?.tables.find((table) => table.id === label)?.name ?? label;
}
export { groupOptionLabel as a, newEpicPlan as c, statusKey as d, withNextDifficulty as f, withTableName as g, withTableCount as h, epicTableViews as i, nextTimeLimit as l, withSeatCount as m, difficultyOf as n, isGroupChoice as o, withNextPod as p, epicStartBlock as r, minutesText as s, MAX_EPIC_TABLES as t, planOf as u };
