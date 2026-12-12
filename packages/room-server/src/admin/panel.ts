/**
 * The admin panel's files, as the admin port serves them. `@mc/room-admin` builds them and `scripts/build.mjs` bakes
 * them into the one-file server, as it does the version; a run from source has none (use `pnpm --filter
 * @mc/room-admin dev`, which forwards `/api` here).
 */

import type { IncomingMessage, OutgoingHttpHeaders } from "node:http";

export interface PanelFile {
  readonly type: string;
  readonly base64: string;
}
/** By path, with a leading slash. */
export type PanelFiles = Readonly<Record<string, PanelFile>>;

declare const __MC_ROOM_ADMIN_PANEL__: PanelFiles | undefined;

export const PANEL: PanelFiles = typeof __MC_ROOM_ADMIN_PANEL__ === "undefined" ? {} : __MC_ROOM_ADMIN_PANEL__;

const INDEX = "/index.html";

/** Nothing but the panel's own files, and nothing of it inside another page. */
const POLICY = [
  "default-src 'none'",
  ...["script-src", "worker-src", "style-src", "font-src", "img-src", "connect-src"].map((from) => `${from} 'self'`),
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export interface PanelAnswer {
  readonly status: number;
  readonly headers: OutgoingHttpHeaders;
  readonly body: Buffer | undefined;
}

/**
 * The file a request asks for, or null when it is the API's to answer. An address with no file behind it is one of the
 * panel's own pages (`/rooms/...`), so it gets the page itself, which reads the address; one that names a missing file
 * (an old build's script) is a 404, never the page in its place.
 */
export function panelAnswer(files: PanelFiles, req: Pick<IncomingMessage, "method" | "url">): PanelAnswer | null {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  const path = (req.url ?? "/").split("?")[0]!;
  if (path === "/api" || path.startsWith("/api/") || !Object.hasOwn(files, INDEX)) return null;
  const asked = path === "/" ? INDEX : path;
  const name = Object.hasOwn(files, asked) ? asked : /\.[a-z0-9]+$/i.test(path) ? null : INDEX;
  const common = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
  if (name === null) return { status: 404, headers: { ...common, "Cache-Control": "no-store" }, body: undefined };
  const { type, base64 } = files[name]!;
  const body = Buffer.from(base64, "base64");
  return {
    status: 200,
    headers: {
      ...common,
      "Content-Type": type,
      "Content-Length": body.length,
      "Content-Security-Policy": POLICY,
      // A built file's name carries its hash; the page names the newest ones, so it is always asked for again.
      "Cache-Control": name.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    },
    body: req.method === "HEAD" ? undefined : body,
  };
}
