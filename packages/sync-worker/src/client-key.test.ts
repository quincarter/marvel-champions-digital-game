import { describe, expect, it } from "vitest";
import { clientKey } from "./client-key.js";

describe("clientKey", () => {
  it("counts every address of an IPv6 /64 as one, however it is written, and another /64 apart", () => {
    const one = clientKey("2001:db8:1:2::1");
    expect(one).toBe("v6:2001:db8:1:2");
    for (const same of ["2001:0DB8:0001:2:ffff:abcd:0:9", "[2001:db8:1:2::77]:51234", "[2001:db8:1:2::77]"]) {
      expect(clientKey(same)).toBe(one);
    }
    expect(clientKey("2001:db8:1:3::1")).not.toBe(one);
    expect(clientKey("::1")).toBe("v6:0:0:0:0");
    expect(clientKey("fe80::1%eth0")).toBe("v6:fe80:0:0:0");
  });

  it("counts IPv4 the same with a port or written as IPv6", () => {
    for (const address of ["198.51.100.7", "198.51.100.7:4711", "::ffff:198.51.100.7", "::FFFF:c633:6407"]) {
      expect(clientKey(address)).toBe("198.51.100.7");
    }
  });

  it("leaves what is no address as it is", () => {
    expect(clientKey("unknown")).toBe("unknown");
  });
});
