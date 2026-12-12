import type { IncomingMessage } from "node:http";
import { isIPv6 } from "node:net";

/** An IPv6 address written out as its eight groups. */
function groupsOf(address: string): string[] {
  // `URL` writes an address in its one short form, an IPv4 tail in hex included.
  const [head = "", tail] = new URL(`http://[${address}]`).hostname.slice(1, -1).split("::");
  const before = head === "" ? [] : head.split(":");
  const after = tail ? tail.split(":") : [];
  return [...before, ...Array<string>(8 - before.length - after.length).fill("0"), ...after];
}

/**
 * The address as the limits count it. An IPv6 connection has a whole /64 to itself and could send each try from another
 * address of it, so it counts as that /64; IPv4 written as IPv6 counts as IPv4, and a port some proxies add goes.
 */
export function countedAddress(address: string): string {
  const bare = /^\[([^\]]+)\](?::\d+)?$/.exec(address)?.[1] ?? /^([\d.]+):\d+$/.exec(address)?.[1] ?? address;
  const plain = bare.split("%")[0]!;
  if (!isIPv6(plain)) return bare;
  const groups = groupsOf(plain);
  if (groups.slice(0, 5).every((group) => group === "0") && groups[5] === "ffff") {
    return groups
      .slice(6)
      .flatMap((group) => {
        const value = Number.parseInt(group, 16);
        return [value >> 8, value & 0xff];
      })
      .join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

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
