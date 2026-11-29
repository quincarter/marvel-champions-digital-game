/**
 * Links the app builds are resolved against the site root, never against the page's own address. Every screen has a path
 * of its own now (`router/routes.ts`: `/decks/builder`, `/campaign/run`), and a relative `card-art/x.png` or
 * `sync-info.html` resolved against `location.href` or `document.baseURI` would land under `/decks/` instead of the root.
 */

/** The site root of the page at `pageUrl`: `https://host/`. */
export const siteRootOf = (pageUrl: string): string => new URL("/", pageUrl).href;

/** `relative` resolved against the site root of the page at `pageUrl`. */
export const fromSiteRoot = (relative: string, pageUrl: string): string => new URL(relative, siteRootOf(pageUrl)).href;
