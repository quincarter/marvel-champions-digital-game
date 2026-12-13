/** From how far away a host in an address can mean this server. */
import { BlockList, isIP } from "node:net";

/** Only this machine itself, the server's own network, or anywhere. */
export type HostReach = "machine" | "home" | "anywhere";

type Family = "ipv4" | "ipv6";
const list = (ranges: readonly (readonly [network: string, prefix: number, family: Family])[]): BlockList => {
  const blocks = new BlockList();
  for (const range of ranges) blocks.addSubnet(...range);
  return blocks;
};
const MACHINE = list([
  ["127.0.0.0", 8, "ipv4"],
  ["0.0.0.0", 32, "ipv4"],
  ["::", 127, "ipv6"],
]);
const HOME = list([
  ["10.0.0.0", 8, "ipv4"],
  ["172.16.0.0", 12, "ipv4"],
  ["192.168.0.0", 16, "ipv4"],
  ["169.254.0.0", 16, "ipv4"],
  ["fc00::", 7, "ipv6"],
  ["fe80::", 10, "ipv6"],
]);
/** Names a home router or the machines themselves give out: a bare one, or one that ends in these. */
const HOME_NAME = /^[^.]+$|\.(local|lan|home|internal|home\.arpa)$/;

/** `hostname`: as a `URL` has it, so a number is in its plain form and IPv6 is in brackets. */
export function hostReach(hostname: string): HostReach {
  const host = hostname.replace(/^\[|\]$|\.$/g, "");
  const version = isIP(host);
  if (version === 0) {
    if (host === "localhost" || host.endsWith(".localhost")) return "machine";
    return HOME_NAME.test(host) ? "home" : "anywhere";
  }
  const family = version === 4 ? "ipv4" : "ipv6";
  if (MACHINE.check(host, family)) return "machine";
  return HOME.check(host, family) ? "home" : "anywhere";
}
