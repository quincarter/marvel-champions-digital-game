import type { networkInterfaces } from "node:os";
import { hostReach } from "./host-reach.js";

/** Adapters other machines at home can't reach: virtual machines, containers and VPNs. */
const VIRTUAL = /^(vethernet|veth|docker|br-|virbr|vmnet|vmware|virtualbox|vboxnet|tailscale|zt|wg|tun|utun|tap)/i;
/** What a machine gives itself when no router answers: the others at home may have no such address. */
const UNROUTED = /^169\.254\./;

/** The addresses players on the same network can probably use, for an owner who doesn't know theirs. */
export const homeAddresses = (interfaces: ReturnType<typeof networkInterfaces>, port: number): string[] =>
  Object.entries(interfaces)
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .filter(({ family, internal, address }) => family === "IPv4" && !internal && !UNROUTED.test(address))
    .filter(({ address }) => hostReach(address) === "home")
    .map(({ address }) => `http://${address}:${port}`);
