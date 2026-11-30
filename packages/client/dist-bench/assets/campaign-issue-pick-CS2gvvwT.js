import { i as issueNumberOf } from "./story-BYbBQe1z.js";
// src/view/campaign-issue-pick.ts
/**
* The villain the campaign log names for an issue (`villain.<node>`, Fear No Evil's per-scenario choice), or null when
* the log names none: what a conditional comic (`IssueStory.comicFor`) is built from.
*/
function issueVillainOf(record, nodeId) {
	const value = record.shared[`villain.${nodeId}`];
	return value?.kind === "choice" ? value.option : null;
}
/** The node the run is on: the composed attempt's, else the position's next one, else none yet. */
var currentNodeIdOf = (record) => record.attempt?.nodeId ?? record.position.nextNodeId;
/**
* True when an active run on a `choice` graph has no issue yet: the briefing's own compose draws and asks for it, so
* the run goes there rather than to the Dossier. A finished run, or a linear one, never awaits a pick.
*/
var awaitsIssuePick = (definition, record) => currentNodeIdOf(record) === null && definition.graph.kind === "choice" && record.status === "active";
/**
* The 1-based number of the issue the run is on. A linear graph numbers by its fixed order; a choice graph has none,
* so the number is the issues already settled plus this one.
*/
function issueNumberOfRecord(definition, record) {
	if (definition.graph.kind === "choice") return Object.keys(record.position.resolved).length + 1;
	const nodeId = currentNodeIdOf(record);
	return nodeId ? issueNumberOf(definition.graph.nodes.map((node) => node.id), nodeId) : 1;
}
/**
* A `choice` graph's issue number for `nodeId`, in the order the group played them: a resolved issue's place among the
* resolved ones (in the order they were recorded), else the next number after them.
*/
function choiceIssueNumberOf(record, nodeId) {
	const resolved = Object.keys(record.position.resolved);
	const index = resolved.indexOf(nodeId);
	return index >= 0 ? index + 1 : resolved.length + 1;
}
export { issueVillainOf as a, issueNumberOfRecord as i, choiceIssueNumberOf as n, currentNodeIdOf as r, awaitsIssuePick as t };
