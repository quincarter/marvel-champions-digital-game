/** An IPv6 address as its eight groups, lower case and without leading zeros; a dotted IPv4 tail becomes two groups. */
function groupsOf(address: string): string[] {
  const hex = address.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) =>
    [Number(a) * 256 + Number(b), Number(c) * 256 + Number(d)].map((group) => group.toString(16)).join(":"),
  );
  const [head = "", tail] = hex.split("::");
  const front = head === "" ? [] : head.split(":");
  const back = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - front.length - back.length);
  return [...front, ...Array<string>(gap).fill("0"), ...back].map((group) =>
    (Number.parseInt(group || "0", 16) || 0).toString(16),
  );
}

/**
 * The name a client is counted under by every limit. An IPv6 client counts as its /64 (one subscriber holds the whole
 * prefix, and could send each try from another address of it), IPv4 by address, also when it is written as IPv6. A
 * port or a zone, which some proxies add, is left out.
 */
export function clientKey(ip: string): string {
  const bare = /^\[([^\]]+)\](?::\d+)?$/.exec(ip)?.[1] ?? /^([\d.]+):\d+$/.exec(ip)?.[1] ?? ip;
  if (!bare.includes(":")) return bare;
  const groups = groupsOf(bare.split("%")[0]!);
  if (groups.length === 8 && groups.slice(0, 5).every((group) => group === "0") && groups[5] === "ffff") {
    return groups
      .slice(6)
      .flatMap((group) => [Number.parseInt(group, 16) >> 8, Number.parseInt(group, 16) & 0xff])
      .join(".");
  }
  return `v6:${groups.slice(0, 4).join(":")}`;
}
