import type { IncomingMessage } from "node:http";

/**
 * The network address a request came from. Behind a proxy you run (`trustProxy`), the last `X-Forwarded-For` entry is
 * the one the proxy added; earlier entries are whatever the client sent.
 */
export function clientAddressOf(req: IncomingMessage, trustProxy = false): string {
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    const last = (Array.isArray(forwarded) ? forwarded.join(",") : forwarded)?.split(",").at(-1)?.trim();
    if (last) return last;
  }
  return req.socket.remoteAddress ?? "unknown";
}
