import { describe, expect, it, vi } from "vitest";
import { allowLocalNetwork, type LocalNetworkDeps } from "./local-network.js";

const APP = { Capacitor: { PluginHeaders: [{ name: "PowerSaving" }, { name: "LocalNetwork" }] } };

function setup(over: Partial<LocalNetworkDeps> = {}, allowed = true) {
  const allow = vi.fn(async (_options: { host: string; prompt: boolean }) => ({ allowed }));
  const deps: LocalNetworkDeps = {
    platform: "capacitor",
    global: APP,
    load: async () => ({ plugin: { allow } }),
    ...over,
  };
  return { allow, deps };
}

describe("allowLocalNetwork", () => {
  it("asks the Android app about the server's host, and passes on a refusal", async () => {
    const yes = setup();
    expect(await allowLocalNetwork("https://rooms.example.com:8443/mc", true, yes.deps)).toBe(true);
    expect(yes.allow).toHaveBeenCalledExactlyOnceWith({ host: "rooms.example.com", prompt: true });
    expect(await allowLocalNetwork("https://rooms.example.com", true, setup({}, false).deps)).toBe(false);
  });

  it("gives an IPv6 address without its brackets, as the app's lookup needs it", async () => {
    const { allow, deps } = setup();
    await allowLocalNetwork("https://[fd00::20]:8787", true, deps);
    expect(allow).toHaveBeenCalledWith({ host: "fd00::20", prompt: true });
  });

  it("asks nothing outside the app, or in an app build without the plugin", async () => {
    for (const over of [{ platform: "web" }, { platform: "tauri" }, { global: {} }] as const) {
      const { allow, deps } = setup(over, false);
      expect(await allowLocalNetwork("https://192.168.1.20", true, deps)).toBe(true);
      expect(allow).not.toHaveBeenCalled();
    }
  });

  it("does not read a failed call as a refusal", async () => {
    const { deps } = setup({ load: () => Promise.reject(new Error("no chunk")) });
    expect(await allowLocalNetwork("https://192.168.1.20", true, deps)).toBe(true);
  });
});
