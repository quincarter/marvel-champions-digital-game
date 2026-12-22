/** The panel's addresses. Pure, so the page and the worker read them the same way. */

export type Route =
  | { readonly page: "overview" }
  | { readonly page: "people" }
  | { readonly page: "rooms" }
  | { readonly page: "room"; readonly id: string }
  | { readonly page: "network" }
  | { readonly page: "content" }
  | { readonly page: "admins" }
  | { readonly page: "settings" }
  | { readonly page: "more" }
  | { readonly page: "missing" };

export type NavPage = "overview" | "people" | "rooms" | "network" | "content" | "admins" | "settings" | "more";

export const PATHS: Record<NavPage, string> = {
  overview: "/",
  people: "/people",
  rooms: "/rooms",
  network: "/network",
  content: "/content",
  admins: "/admins",
  settings: "/settings",
  more: "/more",
};

export const roomPath = (id: string): string => `/rooms/${encodeURIComponent(id)}`;

export function routeOf(pathname: string): Route {
  const path = pathname.replace(/\/+$/, "") || "/";
  for (const [page, at] of Object.entries(PATHS)) if (at === path) return { page: page as NavPage };
  const room = /^\/rooms\/([^/]+)$/.exec(path)?.[1];
  if (room !== undefined) {
    try {
      return { page: "room", id: decodeURIComponent(room) };
    } catch {
      // A malformed escape names no room.
    }
  }
  return { page: "missing" };
}

/** The navigation entry a route belongs to. */
export const navPageOf = (route: Route): NavPage | null =>
  route.page === "room" ? "rooms" : route.page === "missing" ? null : route.page;
