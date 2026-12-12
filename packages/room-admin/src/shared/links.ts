/**
 * Plain `<a href>` links, followed without a page load. Listening once on the app keeps every link a real one: it can
 * be copied, opened in a new tab, or followed with no script at all.
 */

/** The panel address a click means to open here, or null when the browser should handle it. */
export function ownLinkOf(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement);
  if (!link || (link.target !== "" && link.target !== "_self") || link.hasAttribute("download")) return null;
  const url = new URL(link.href, location.href);
  return url.origin === location.origin && url.hash === "" ? url.pathname : null;
}
