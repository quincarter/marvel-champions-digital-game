// src/view/pool-pick-rows.ts
/** `choices` in order, a heading before each run of one group; choices with no group get none. */
function poolPickRowsOf(choices, chosen) {
	const picked = new Set(chosen ?? []);
	const rows = [];
	let group;
	for (const choice of choices) {
		if (choice.group !== void 0 && choice.group !== group) rows.push({
			kind: "heading",
			text: choice.group
		});
		group = choice.group;
		rows.push({
			kind: "choice",
			id: choice.id,
			name: choice.name,
			selected: picked.has(choice.id)
		});
	}
	return rows;
}
/**
* The picker's choices: what the pool offers, plus any pick it doesn't offer right now (another filter has emptied
* that pack or wave), placed where it falls in `all`'s release order. A pick is never dropped behind the player's back:
* it stays listed and ticked until they untick it (PR #980 review).
*/
function choicesWithPicks(offered, chosen, all) {
	const shown = new Set(offered.map((choice) => choice.id));
	const picked = new Set(chosen ?? []);
	if ([...picked].every((id) => shown.has(id))) return offered;
	return all.filter((choice) => shown.has(choice.id) || picked.has(choice.id));
}
export { poolPickRowsOf as n, choicesWithPicks as t };
