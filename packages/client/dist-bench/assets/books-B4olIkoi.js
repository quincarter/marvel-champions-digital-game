import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/view/book-model.ts
/**
* A rulebook as the Extras reader shows it (`scenes/extras-reader.ts`): plain text in sections, parsed from the
* repo's markdown conversions of the official PDFs (the Rules Reference, the campaign rulebooks, the rulings
* transcript). The reader draws Phaser text, not HTML, so this turns markdown into a handful of block kinds and
* cleans off the markup and the PDF-conversion noise (running page headers, page numbers, dot-leader index rows,
* private-use icon glyphs) along the way.
*
* Pure, so parsing is tested against the real files without a scene.
*/
/** Private-use-area glyphs: the PDFs' icon font, meaningless as text. */
var PRIVATE_USE = /[-]/g;
/** Markdown inline markup off, whitespace and punctuation spacing tidied. */
function cleanInline(raw) {
	return raw.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\(([^)]*)\)/g, (_, text, url) => text.trim() ? text : url).replace(PRIVATE_USE, "").replace(/\*\*|__|~~/g, "").replace(/(^|[\s(“"'«])[_*]+(?=\S)/g, "$1").replace(/(\S)[_*]+(?=$|[\s).,;:!?”"'»])/g, "$1").replace(/\s*\*+\s*$/, "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").replace(/\s+([.,;:!?”)])/g, "$1").replace(/([“(])\s+/g, "$1").trim();
}
/** Lines a PDF conversion leaves behind that are no part of the text. */
function isNoise(text) {
	return text === "" || /^\d{1,3}$/.test(text) || /^r\s*ules\s*r\s*efe\s*r\s*ence$/i.test(text) || /^Source: .*\(Page \d+ of \d+\)$/i.test(text);
}
/** The conversion's whole body for a page with no text on it. */
var ILLUSTRATION_NOTE = /^\(Full-page graphic \/ illustration\b.*\)$/i;
/** "Page 6: Page 6 Rules" → "Page 6": the converter's placeholder for a page with no heading of its own. */
function sectionTitle(text) {
	const placeholder = /^Page (\d+): Page \1 Rules$/i.exec(text);
	return placeholder ? `Page ${placeholder[1]}` : text;
}
function parseBook(markdown, options) {
	const split = new Set(options.splitAt);
	const sections = [];
	let current = {
		title: options.preamble ?? "Introduction",
		blocks: []
	};
	let paragraph = [];
	let quote = [];
	const flushParagraph = () => {
		const text = cleanInline(paragraph.join(" "));
		paragraph = [];
		if (ILLUSTRATION_NOTE.test(text)) {
			const page = /^Page (\d+)\b/i.exec(current.title);
			current.blocks.push({
				kind: "illustration",
				text,
				page: page ? Number(page[1]) : null
			});
		} else if (!isNoise(text)) current.blocks.push({
			kind: "paragraph",
			text
		});
	};
	const flushQuote = () => {
		const lines = quote.map(cleanInline).filter((line) => line !== "");
		quote = [];
		if (lines.length > 0) current.blocks.push({
			kind: "quote",
			text: lines.join("\n")
		});
	};
	const flush = () => {
		if (paragraph.length > 0) flushParagraph();
		if (quote.length > 0) flushQuote();
	};
	const closeSection = () => {
		flush();
		if (current.blocks.length > 0 && !options.skipTitles?.test(current.title)) sections.push(current);
	};
	for (const rawLine of markdown.split(/\r?\n/)) {
		const line = rawLine.replace(/\s+$/, "");
		const trimmed = line.trim();
		const quoteLine = /^>\s?(.*)$/.exec(trimmed);
		if (quoteLine) {
			if (paragraph.length > 0) flushParagraph();
			const body = quoteLine[1].replace(/^\[![A-Z]+\]\s*(Card \/ Graphic Callout)?/i, "");
			quote.push(body);
			continue;
		}
		if (quote.length > 0) flushQuote();
		if (trimmed === "" || /^(-{3,}|\*{3,}|_{3,})$/.test(trimmed) || trimmed.startsWith("<a id=")) {
			flush();
			continue;
		}
		const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
		if (heading) {
			flush();
			const text = cleanInline(heading[2]);
			if (split.has(heading[1].length)) {
				closeSection();
				current = {
					title: sectionTitle(text),
					blocks: []
				};
			} else if (text !== "") current.blocks.push({
				kind: "heading",
				text
			});
			continue;
		}
		if (trimmed.startsWith("|")) {
			flush();
			if (/^\|[\s:|-]+\|?$/.test(trimmed) || trimmed.includes("....")) continue;
			const cells = trimmed.replace(/^\||\|$/g, "").split("|").map(cleanInline).filter((cell) => cell !== "");
			if (cells.length > 0) current.blocks.push({
				kind: "paragraph",
				text: cells.join(" · ")
			});
			continue;
		}
		const bullet = /^(\s*)[-*+]\s+(.*)$/.exec(line);
		if (bullet) {
			flush();
			let depth = Math.floor(bullet[1].replace(/\t/g, "  ").length / 2);
			let body = bullet[2];
			const sub = /^(\*\*)?»(\*\*)?\s*/.exec(body);
			if (sub) {
				depth += 1;
				body = body.slice(sub[0].length);
			}
			const text = cleanInline(body);
			if (!isNoise(text)) current.blocks.push({
				kind: "bullet",
				text,
				depth
			});
			continue;
		}
		paragraph.push(trimmed);
	}
	closeSection();
	return sections;
}
/**
* The sections a search finds, in book order: every section whose title or text holds `query`, title matches first.
* Accents and case never matter. A title also forgives a typo or a letter or two left out (`queryScoreOf`); the text,
* long enough that a near miss would match everything, matches words as typed. An empty query finds every section.
*/
function searchBook(sections, query) {
	const all = sections.map((_, index) => index);
	if (query.trim() === "") return all;
	const inTitle = all.filter((index) => queryScoreOf(query, { primary: [sections[index].title] }) !== null);
	const inBody = all.filter((index) => !inTitle.includes(index) && queryScoreOf(query, {
		primary: [],
		notes: sections[index].blocks.map((block) => block.text)
	}) !== null);
	return [...inTitle, ...inBody];
}
// src/content/books.ts
/**
* The rulebooks Extras can open: the Rules Reference, FFG's rulings since RRG 1.7, and every campaign box's
* rulebook. Each reads as plain text from the repo's markdown conversion (`view/book-model.ts`), shows a rulebook's
* all-art pages (its cover, its comic) as the box's own page pictures (`pageArtId`), and links out to the original
* PDFs.
*
* **The markdown is loaded on demand.** It is ~900 KB across the files, so each is its own lazily imported chunk
* (`?raw`), fetched the first time that book is opened, never at startup.
*
* **The PDFs are linked, not shipped.** They are ~170 MB in the repo (`docs/campaign-modes/`, the RRG at the root),
* far too much for every web, desktop and mobile build to carry. A link opens the repo's own copy on GitHub, which
* shows a PDF in the browser; `books.test.ts` fails if a link names a file the repo doesn't have.
*/
/** The public repo's copy of a file, by its path from the repo root. */
var REPO_FILE_URL = (path) => `https://github.com/quincarter/marvel-champions-digital-game/blob/main/${path.split("/").map(encodeURIComponent).join("/")}`;
var CAMPAIGN_PARSE = {
	splitAt: [2],
	skipTitles: /^(Table of Contents|Scenarios in this Expansion)$/i
};
var campaign = (code, name, file, rulebook, log, campaignId, pageArtId = campaignId) => ({
	id: `book:${code.toLowerCase()}`,
	title: name,
	subtitle: `${code} rulebook${log ? " · campaign log" : ""}`,
	source: `docs/campaign-modes/markdown/${file}`,
	parse: {
		...CAMPAIGN_PARSE,
		preamble: name
	},
	pdfs: [{
		label: "Rulebook PDF",
		path: `docs/campaign-modes/${rulebook}`
	}, ...log ? [{
		label: "Campaign log PDF",
		path: `docs/campaign-modes/log-sheets/${log}`
	}] : []],
	...campaignId ? { campaignId } : {},
	...pageArtId ? { pageArtId } : {}
});
/** Every book, in the order the Rulebooks tab shows them: the rules first, then the boxes in release order. */
var BOOKS = [
	{
		id: "book:rrg",
		title: "Rules Reference",
		subtitle: "Version 1.8 · July 2026",
		source: "docs/rules/mc_rulesreference_v18_compressed.md",
		parse: {
			splitAt: [
				1,
				2,
				4,
				5,
				6
			],
			preamble: "Rules Reference"
		},
		pdfs: [{
			label: "Rules Reference PDF",
			path: "docs/rules/mc_rulesreference_v18_compressed.pdf"
		}]
	},
	{
		id: "book:rulings",
		title: "FFG Rulings since RRG 1.7",
		subtitle: "December 2025 onward · transcribed by Hall of Heroes",
		source: "docs/rulings/marvel-champions-rulings-post-rrg-1-7.md",
		parse: {
			splitAt: [
				1,
				2,
				3
			],
			skipTitles: /^Table of Contents$/i
		},
		pdfs: []
	},
	campaign("MC10", "The Rise of Red Skull", "mc10_the_rise_of_red_skull.md", "mc10_the_rise_of_red_skull_rules_web.pdf", "mc10_the_rise_of_red_skull_campaign-log.pdf", "trors"),
	campaign("MC16", "The Galaxy's Most Wanted", "mc16_galaxys_most_wanted.md", "mc16_galaxys_most_wanted_rules_website-compressed.pdf", "mc16_galaxys_most_wanted_campaignlog_website-compressed.pdf", "gmw"),
	campaign("MC21", "The Mad Titan's Shadow", "mc21_the_mad_titans_shadow.md", "mc21_the_mad_titans_shadow_rulebook-compressed.pdf", "mc21_the_mad_titans_shadow_rulebook-compressed-campaign_log.pdf", "mts"),
	campaign("MC27", "Sinister Motives", "mc27_sinister_motives.md", "mc27_sinister_motives_rules_v5-compressed.pdf", "mc27_sinister_motives_campaignlog.pdf", "sm"),
	campaign("MC32", "Mutant Genesis", "mc32_mutant_genesis.md", "mc32_mutant_genesis_rulebook_v5-compressed.pdf", "mc32_mutant_genesis_campaign_log.pdf", "mut_gen"),
	campaign("MC40", "NeXt Evolution", "mc40_next_evolution.md", "mc40_next_evolution_rulebook-web.pdf", "mc40_next_evolution_campaign_log-compressed.pdf", "next_evol"),
	campaign("MC45", "Age of Apocalypse", "mc45_age_of_apocalypse.md", "mc45_age_of_apocalypse_rulebook.pdf", "mc45_age_of_apocalypse_campaign_log.pdf", "aoa"),
	campaign("MC50", "Agents of S.H.I.E.L.D.", "mc50_agents_of_shield.md", "mc50_rulebook-web.pdf", "mc50_agents_of_shield_campaign_log.pdf", "aos"),
	campaign("MC56", "Civil War", "mc56_civil_war.md", "mc56_rulebook-web_1.pdf", null, void 0, "civil_war"),
	campaign("MC60", "Fear No Evil", "mc60_fear_no_evil.md", "mc60_rulebook-web.pdf", "mc60_campaign_log.pdf", "fne")
];
var SOURCES = /* #__PURE__ */ Object.assign({
	"../../../../docs/campaign-modes/markdown/mc10_the_rise_of_red_skull.md": () => __vitePreload(() => import("./mc10_the_rise_of_red_skull-DBVBAuKV.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc16_galaxys_most_wanted.md": () => __vitePreload(() => import("./mc16_galaxys_most_wanted-CykpQbph.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc21_the_mad_titans_shadow.md": () => __vitePreload(() => import("./mc21_the_mad_titans_shadow-CiizlOin.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc27_sinister_motives.md": () => __vitePreload(() => import("./mc27_sinister_motives-K-f1NKOP.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc32_mutant_genesis.md": () => __vitePreload(() => import("./mc32_mutant_genesis-DrgLCCzG.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc40_next_evolution.md": () => __vitePreload(() => import("./mc40_next_evolution-DnmItLbC.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc45_age_of_apocalypse.md": () => __vitePreload(() => import("./mc45_age_of_apocalypse-DnpggrwY.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc50_agents_of_shield.md": () => __vitePreload(() => import("./mc50_agents_of_shield-Cw8FKFaK.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc55_trickster_takeover.md": () => __vitePreload(() => import("./mc55_trickster_takeover-Ua6Pm1lG.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc56_civil_war.md": () => __vitePreload(() => import("./mc56_civil_war-h4p3bpVm.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc57_synthezoid_smackdown.md": () => __vitePreload(() => import("./mc57_synthezoid_smackdown-B2BmHcES.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc60_fear_no_evil.md": () => __vitePreload(() => import("./mc60_fear_no_evil-r9fzh6dY.js").then((m) => m["default"]), []),
	"../../../../docs/campaign-modes/markdown/mc65_shadowland.md": () => __vitePreload(() => import("./mc65_shadowland-BcwmZO4T.js").then((m) => m["default"]), []),
	"../../../../docs/rules/mc_rulesreference_v18_compressed.md": () => __vitePreload(() => import("./mc_rulesreference_v18_compressed-CFCtiRpy.js").then((m) => m["default"]), []),
	"../../../../docs/rulings/marvel-champions-rulings-post-rrg-1-7.md": () => __vitePreload(() => import("./marvel-champions-rulings-post-rrg-1-7-sgM_lapk.js").then((m) => m["default"]), [])
});
var loaderFor = (source) => Object.entries(SOURCES).find(([key]) => key.endsWith(`/${source}`))?.[1];
var parsed = /* @__PURE__ */ new Map();
/** A book's sections, fetched and parsed once per session. */
function loadBook(book) {
	let sections = parsed.get(book.id);
	if (!sections) {
		const load = loaderFor(book.source);
		sections = load ? load().then((markdown) => parseBook(markdown, book.parse)) : Promise.resolve([]);
		sections.catch(() => parsed.delete(book.id));
		parsed.set(book.id, sections);
	}
	return sections;
}
var bookById = (id) => BOOKS.find((book) => book.id === id);
export { searchBook as a, loadBook as i, REPO_FILE_URL as n, bookById as r, BOOKS as t };
