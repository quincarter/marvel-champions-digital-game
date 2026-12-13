import type { networkInterfaces } from "node:os";
import { homeAddresses } from "./home-addresses.js";

it("suggests the addresses other machines at home can reach, and no others", () => {
  const on = (address: string, family = "IPv4", internal = false) => ({ address, family, internal });
  const interfaces = {
    Ethernet: [on("fe80::1", "IPv6"), on("192.168.1.20"), on("169.254.3.4"), on("203.0.113.9")],
    "Loopback Pseudo-Interface 1": [on("127.0.0.1", "IPv4", true)],
    "vEthernet (WSL)": [on("172.24.0.1")],
    docker0: [on("172.17.0.1")],
    en1: [on("10.0.0.5")],
  } as unknown as ReturnType<typeof networkInterfaces>;
  expect(homeAddresses(interfaces, 8787)).toEqual(["http://192.168.1.20:8787", "http://10.0.0.5:8787"]);
});
