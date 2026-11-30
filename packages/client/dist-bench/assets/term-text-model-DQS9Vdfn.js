import { r as everyGlossaryEntry } from "./rules-reference-B2qmc0io.js";
// src/view/term-text-model.ts
/**
* `McTermText`'s view model (guided mode G3b, `docs/guided-mode.md` §4): parses a guide string's
* inline term markup and resolves each term against the Rules glossary (`view/rules-reference.ts`'s
* `everyGlossaryEntry`, which already merges `@mc/content`'s keyword/status/concept entries with
* the client's own "exhausted"/"ready"/"facedown boost card" table-state entries — every id a
* guide surface should ever need to link).
*
* **Markup**: `[[id]]` shows the glossary entry's own display name; `[[id|label]]` shows `label`
* in its place (for a lowercase or inflected mention — "Every villain phase he adds [[threat]] to
* it", `[[exhausted|exhaust]]`). `id` is any `GlossaryId` (`RulesEntry.id`): a keyword name, a
* status name, a concept id, or one of the three client-only table-state ids. There is no escape
* syntax for a literal `[[` — no guide copy needs one today.
*
* **Unknown ids.** A term whose `id` doesn't resolve to any glossary entry is a content bug (a
* typo, or copy written before its glossary entry landed): `termTextModelOf` throws in dev so it
* fails the authoring pass loudly and is caught by a test, and quietly falls back to plain text (no
* underline, no tooltip) in a production build, so a stray bad id degrades a sentence instead of
* crashing the guide.
*
* **Paragraphs.** A blank line (`\n\n`, or any run of two-or-more newlines) in guide copy starts a
* new paragraph — `McTermText` draws a paragraph gap (~0.6 line-height) before it, wider than the
* ordinary line gap, rather than joining the two sentences with no space at all (the bug this
* exists to fix). A single `\n` is an ordinary line break, no extra gap. Only whole `[[id]]` term
* labels are exempt from this splitting — a label is never itself expected to contain a newline.
*/
var TERM_PATTERN = /\[\[([^[\]|]+)(?:\|([^[\]]+))?]]/g;
/** Splits `source` into text and (unresolved) term runs, with no glossary lookup. Exported for the widget's own tests. */
function parseTermText(source) {
	const runs = [];
	let last = 0;
	for (const match of source.matchAll(TERM_PATTERN)) {
		const start = match.index ?? 0;
		if (start > last) runs.push({
			kind: "text",
			text: source.slice(last, start)
		});
		const id = match[1].trim();
		const label = match[2]?.trim();
		runs.push({
			kind: "term",
			id,
			...label ? { label } : {}
		});
		last = start + match[0].length;
	}
	if (last < source.length) runs.push({
		kind: "text",
		text: source.slice(last)
	});
	return runs;
}
/**
* Splits a raw text run's own text on newlines into text/break runs — `\n\n`+ becomes one `paragraph`
* break, a lone `\n` becomes a `line` break, an empty line between markup (e.g. text ending right
* before a paragraph break) contributes no empty text run.
*/
function splitOnBreaks(text) {
	const runs = [];
	text.split(/\n{2,}/).forEach((paragraph, pi) => {
		if (pi > 0) runs.push({
			kind: "break",
			paragraph: true
		});
		paragraph.split("\n").forEach((line, li) => {
			if (li > 0) runs.push({
				kind: "break",
				paragraph: false
			});
			if (line.length > 0) runs.push({
				kind: "text",
				text: line
			});
		});
	});
	return runs;
}
var glossaryLookup = null;
/** Every glossary entry the client knows, by id — built once (the glossary is static content) and cached. */
function defaultLookup() {
	glossaryLookup ??= new Map(everyGlossaryEntry().map((entry) => [entry.id, entry]));
	return glossaryLookup;
}
/**
* Parses `source` and resolves every term against `lookup` (defaults to the full glossary,
* `defaultLookup`). `devMode` (defaults to `import.meta.env.DEV`, overridable so a test can exercise
* both branches without faking the build mode) decides what an unknown id does — see the module
* header.
*/
function termTextModelOf(source, lookup = defaultLookup(), devMode = false) {
	const raw = parseTermText(source);
	const unknownIds = [];
	const runs = [];
	for (const run of raw) {
		if (run.kind === "text") {
			runs.push(...splitOnBreaks(run.text));
			continue;
		}
		const entry = lookup.get(run.id) ?? null;
		if (!entry) unknownIds.push(run.id);
		runs.push({
			kind: "term",
			id: run.id,
			label: run.label ?? entry?.displayName ?? run.id,
			entry
		});
	}
	if (devMode && unknownIds.length > 0) throw new Error(`McTermText: unknown glossary id(s) in guide copy: ${unknownIds.join(", ")} (source: "${source}")`);
	return {
		runs,
		unknownIds
	};
}
/** `null` only for a production-fallback term whose `entry` is `null` (see module header) — such a term draws as plain text and never opens a tooltip. */
function tooltipContentOf(term) {
	if (!term.entry) return null;
	return {
		title: term.entry.displayName,
		definition: term.entry.definition,
		citeLabel: term.entry.citeLabel
	};
}
export { termTextModelOf as n, tooltipContentOf as r, parseTermText as t };
