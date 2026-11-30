import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import "./src-CjKF1qqL.js";
import { b as importFromMarvelCdbResponseText } from "./seatable-decks-BZHiajJ1.js";
import { i as nativeGet } from "./native-http-C5JmkUCi.js";
// ../content/src/import/url.ts
var URL_PATTERN = /marvelcdb\.com\/(decklist|deck)\/view\/(\d+)/i;
var BARE_ID = /^\s*(\d+)\s*$/;
/** Parses a pasted URL or bare id. Returns null for anything else, so the caller can show one clear "not a MarvelCDB deck link or id" message. */
function parseMarvelCdbReference(input) {
	const trimmed = input.trim();
	const bare = BARE_ID.exec(trimmed);
	if (bare) return {
		kind: "decklist",
		id: bare[1]
	};
	const url = URL_PATTERN.exec(trimmed);
	if (url) return {
		kind: url[1].toLowerCase(),
		id: url[2]
	};
	return null;
}
// src/dom/active-caret.ts
var FOCUS_EVENTS = ["mc-search-focus", "mc-field-focus"];
var ActiveCaret = class {
	#root;
	#field = null;
	constructor(root) {
		this.#root = root;
		for (const name of FOCUS_EVENTS) root.addEventListener(name, this.#onFocus);
	}
	#onFocus = (event) => {
		const target = event.composedPath()[0];
		if (!(target instanceof HTMLElement)) return;
		if (event.detail.focused) this.#field = target;
		else if (this.#field === target) this.#field = null;
	};
	/** The field with the caret, or null: nothing focused, or the one that was has been removed or has let go. */
	get field() {
		const field = this.#field;
		if (!field) return null;
		if (!field.isConnected || field.focused === false) {
			this.#field = null;
			return null;
		}
		return field;
	}
	/** Whether a field has the caret. */
	get active() {
		return this.field !== null;
	}
	/** Forgets the field (a veil went up over the page): the route is no longer held for it. */
	release() {
		this.#field = null;
	}
	dispose() {
		const root = this.#root;
		if (root) for (const name of FOCUS_EVENTS) root.removeEventListener(name, this.#onFocus);
		this.#root = null;
		this.#field = null;
	}
};
// src/platform/marvelcdb-upstream.ts
function marvelCdbDeckUrl(kind, id) {
	return `https://marvelcdb.com/api/public/${kind}/${id}.json`;
}
function deckImportError(status, message) {
	return {
		status,
		body: JSON.stringify({ error: message })
	};
}
/**
* Both observed "not found" shapes are non-JSON — an empty body, or the HTML
* login page a private `deck` redirects to — and both mean the same thing to a
* player: nothing to import at that reference.
*/
function interpretDeckResponse(kind, id, upstream) {
	if (!upstream.ok || !upstream.contentType.includes("application/json") || upstream.body.trim().length === 0) return deckImportError(404, `MarvelCDB has no ${kind === "deck" ? "deck" : "public decklist"} at id ${id} (it may not exist, or may be private).`);
	return {
		status: 200,
		body: upstream.body
	};
}
// src/platform/deck-fetch.ts
/**
* Fetching a MarvelCDB deck for import, on whichever shell this is.
*
* On the web it asks the same-origin `/api/marvelcdb-import/` route: the dev
* and preview server's (`vite-marvelcdb-import.ts`), the game's Cloudflare
* Worker's in production (`edge/game-routes.ts`) and Netlify's proxy on the
* nonprod previews (`netlify.toml`). A 404 is still answered with the paste
* fallback where a screen has one. In a packaged app it asks MarvelCDB directly through native HTTP and
* shapes the answer the same way the route would, so the Decks screen can't
* tell the two apart.
*/
/** Must match `MARVELCDB_IMPORT_ROUTE` in vite-marvelcdb-import.ts (a root-level plugin file, not part of this bundle). */
var ROUTE = "/api/marvelcdb-import/";
async function fetchMarvelCdbDeck(kind, id, platform = detectPlatform()) {
	if (platform === "web") {
		const response = await fetch(`${ROUTE}${kind}/${id}`);
		return {
			status: response.status,
			body: await response.text()
		};
	}
	try {
		const upstream = await nativeGet(platform, marvelCdbDeckUrl(kind, id), "text");
		return interpretDeckResponse(kind, id, {
			ok: upstream.status >= 200 && upstream.status < 300,
			contentType: upstream.contentType,
			body: new TextDecoder().decode(upstream.body)
		});
	} catch (cause) {
		return deckImportError(502, `could not reach MarvelCDB: ${cause instanceof Error ? cause.message : String(cause)}`);
	}
}
// src/platform/marvelcdb-import.ts
/** What a failed fetch says: the server's own words when it sent some, else a line for the 404 or the status. */
function marvelCdbFailureMessage(status, body, canPaste = true) {
	let message = status === 404 ? `MarvelCDB import by link isn't available in this deployment (or MarvelCDB has nothing at that id).${canPaste ? " Paste the decklist instead." : ""}` : `MarvelCDB import failed (HTTP ${status}).`;
	try {
		const parsed = JSON.parse(body);
		if (parsed.error) message = parsed.error;
	} catch {}
	return message;
}
/** "Imported "X"." plus up to three skipped lines, each named, so an unreadable line is never silently dropped. */
function importedDeckNote(name, warnings) {
	const shown = warnings.slice(0, 3);
	const more = warnings.length - shown.length;
	return `Imported "${name}".${shown.length > 0 ? `\n${shown.join("\n")}${more > 0 ? `\n…and ${more} more lines.` : ""}` : ""}`;
}
async function importMarvelCdbDeck(text, env, fetcher = fetchMarvelCdbDeck, canPaste = true) {
	const ref = parseMarvelCdbReference(text);
	if (!ref) return {
		ok: false,
		message: "That doesn't look like a MarvelCDB deck link or id."
	};
	try {
		const response = await fetcher(ref.kind, ref.id);
		if (response.status !== 200) return {
			ok: false,
			message: marvelCdbFailureMessage(response.status, response.body, canPaste)
		};
		const outcome = importFromMarvelCdbResponseText(response.body, ref, `https://marvelcdb.com/${ref.kind}/view/${ref.id}`, env);
		if (!outcome.ok) return {
			ok: false,
			message: outcome.problems.map((problem) => problem.message).join(" ")
		};
		return {
			ok: true,
			deck: outcome.deck,
			warnings: outcome.warnings
		};
	} catch (cause) {
		return {
			ok: false,
			message: cause instanceof Error ? cause.message : String(cause)
		};
	}
}
export { parseMarvelCdbReference as i, importedDeckNote as n, ActiveCaret as r, importMarvelCdbDeck as t };
