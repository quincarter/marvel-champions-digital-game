import { afterEach, describe, expect, it } from "vitest";
import { DEV_SYNC_URL, devSyncUrl, runtimeSyncUrl, syncServiceUrl, workerName } from "./transfer-config.js";

describe("syncServiceUrl", () => {
  it("prefers VITE_SYNC_URL and trims trailing slashes and spaces", () => {
    expect(syncServiceUrl({ VITE_SYNC_URL: " https://mc-sync.x.workers.dev// ", DEV: true })).toBe(
      "https://mc-sync.x.workers.dev",
    );
  });

  it("falls back to the local Worker in dev", () => {
    expect(syncServiceUrl({ DEV: true })).toBe(DEV_SYNC_URL);
    expect(syncServiceUrl({ VITE_SYNC_URL: "", DEV: true })).toBe(DEV_SYNC_URL);
  });

  it("is null outside dev with nothing set", () => {
    expect(syncServiceUrl({ DEV: false })).toBeNull();
    expect(syncServiceUrl({})).toBeNull();
  });
});

describe("the run-time sync address (#1476)", () => {
  const RUNTIME = "http://localhost:41234";
  const page = globalThis as { __mcSyncUrl?: unknown };
  afterEach(() => {
    delete page.__mcSyncUrl;
  });

  it("is the dev and e2e builds' sync address, ahead of the build's own", () => {
    expect(syncServiceUrl({ DEV: true, RUNTIME_SYNC_URL: RUNTIME })).toBe(RUNTIME);
    expect(
      syncServiceUrl({ DEV: true, VITE_SYNC_URL: "https://mc-sync.x.workers.dev", RUNTIME_SYNC_URL: RUNTIME }),
    ).toBe(RUNTIME);
    expect(devSyncUrl({ DEV: true, RUNTIME_SYNC_URL: RUNTIME })).toBe(RUNTIME);
    expect(devSyncUrl({ DEV: true })).toBe(DEV_SYNC_URL);
  });

  it("is ignored by a shipped build", () => {
    expect(syncServiceUrl({ DEV: false, RUNTIME_SYNC_URL: RUNTIME })).toBeNull();
    expect(
      syncServiceUrl({ DEV: false, VITE_SYNC_URL: "https://mc-sync.x.workers.dev", RUNTIME_SYNC_URL: RUNTIME }),
    ).toBe("https://mc-sync.x.workers.dev");
    expect(devSyncUrl({ DEV: false, RUNTIME_SYNC_URL: RUNTIME })).toBe(DEV_SYNC_URL);
  });

  it("a page reads it from its window, and only an http(s) address counts", () => {
    expect(runtimeSyncUrl({ __mcSyncUrl: `${RUNTIME}/`, document: {} })).toBe(RUNTIME);
    expect(runtimeSyncUrl({ __mcSyncUrl: "javascript:alert(1)", document: {} })).toBeNull();
    expect(runtimeSyncUrl({ __mcSyncUrl: "not an address", document: {} })).toBeNull();
    expect(runtimeSyncUrl({ document: {} })).toBeNull();
    // A page's own window.name is the page's, not an address.
    expect(runtimeSyncUrl({ name: `x sync=${RUNTIME}`, document: {} })).toBeNull();
  });

  it("a worker reads the address its page put in its name", () => {
    page.__mcSyncUrl = RUNTIME;
    const name = workerName("mc-live-room");
    expect(name.startsWith("mc-live-room")).toBe(true);
    expect(runtimeSyncUrl({ name })).toBe(RUNTIME);
    delete page.__mcSyncUrl;
    expect(workerName("mc-live-room")).toBe("mc-live-room");
    expect(runtimeSyncUrl({ name: "mc-live-room" })).toBeNull();
  });
});
