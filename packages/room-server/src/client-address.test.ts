import { describe, expect, it } from "vitest";
import { countedAddress } from "./client-address.js";

describe("countedAddress", () => {
  it("counts every address of an IPv6 /64 as one, and another /64 apart", () => {
    const one = countedAddress("2001:db8:1:2::1");
    expect(one).toBe("2001:db8:1:2::/64");
    expect(countedAddress("2001:DB8:1:2:ffff:abcd:0:9")).toBe(one);
    expect(countedAddress("[2001:db8:1:2::77]:51234")).toBe(one);
    expect(countedAddress("2001:db8:1:3::1")).not.toBe(one);
    expect(countedAddress("::1")).toBe("0:0:0:0::/64");
    expect(countedAddress("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });

  it("reads IPv4 the same with a port or written as IPv6", () => {
    for (const address of ["198.51.100.7", "198.51.100.7:4711", "::ffff:198.51.100.7"]) {
      expect(countedAddress(address)).toBe("198.51.100.7");
    }
  });

  it("leaves anything else as it is", () => {
    expect(countedAddress("unknown")).toBe("unknown");
  });
});
