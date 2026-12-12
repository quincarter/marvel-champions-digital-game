import type { networkInterfaces } from "node:os";

/** Adapters other machines at home can't reach: virtual machines, containers and VPNs. */
const VIRTUAL = /^(vethernet|veth|docker|br-|virbr|vmnet|vmware|virtualbox|vboxnet|tailscale|zt|wg|tun|utun|tap)/i;
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** The addresses players on the same network can probably use, for an owner who doesn't know theirs. */
export const homeAddresses = (interfaces: ReturnType<typeof networkInterfaces>, port: number): string[] =>
  Object.entries(interfaces)
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .filter(({ family, internal, address }) => family === "IPv4" && !internal && PRIVATE.test(address))
    .map(({ address }) => `http://${address}:${port}`);
