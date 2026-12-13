import { afterEach, describe, expect, it, vi } from "vitest";
import { cutOffFrom, onOwnNetwork } from "./own-network.js";

afterEach(() => vi.unstubAllGlobals());

describe("onOwnNetwork", () => {
  it("is true for this computer and a home network's addresses and names", () => {
    for (const host of [
      "127.0.0.1:8790",
      "localhost",
      "10.1.2.3",
      "172.16.0.1",
      "172.31.255.1",
      "192.168.86.75:8790",
      "169.254.1.1",
      "[::1]",
      "[fd00::20]",
      "[fe80::1]",
      "nas.local",
    ])
      expect(onOwnNetwork(`http://${host}`), host).toBe(true);
  });

  it("is false for the internet and for what is no address", () => {
    for (const host of ["8.8.8.8", "172.32.0.1", "192.169.0.1", "100.64.0.1", "rooms.example.com", "[2001:db8::1]"])
      expect(onOwnNetwork(`https://${host}`), host).toBe(false);
    expect(onOwnNetwork(null)).toBe(false);
    expect(onOwnNetwork("nonsense")).toBe(false);
  });

  it("only an address elsewhere is out of reach with no connection", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(cutOffFrom("https://rooms.example.com")).toBe(true);
    expect(cutOffFrom("http://192.168.1.5:8790")).toBe(false);
    vi.stubGlobal("navigator", { onLine: true });
    expect(cutOffFrom("https://rooms.example.com")).toBe(false);
  });
});
