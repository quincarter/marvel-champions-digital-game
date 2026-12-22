// @vitest-environment happy-dom
import { html } from "lit";
import { describe, expect, it, vi } from "vitest";
import { routeForPath, TITLE_ROUTE } from "../../router/routes.js";
import type { McApp } from "../../router/mc-app.js";
import type { MediaDownloadStore } from "../../shared/stores/media-download.store.js";
import "../../router/mc-app.js";
import { startMediaStrip } from "./mount-media-strip.js";

vi.mock(import("../../art/art-source.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  artLanguageNow: () => "en" as const,
}));

const store = {
  available: true,
  running: { get: () => true },
  summary: { get: () => ({ fraction: 0.5, current: null, doneBytes: 1, totalBytes: 2, failed: [] }) },
  secondsLeft: { get: () => null },
} as unknown as MediaDownloadStore;

const MEDIA_SETUP_ROUTE = routeForPath("/welcome")!;

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("media download strip", () => {
  it("shows on Title after the first-launch flow's page, with no progress tick in between", async () => {
    const app = document.createElement("mc-app") as McApp;
    app.pages = new Map([
      [MEDIA_SETUP_ROUTE.id, () => html`<mc-media-setup-route></mc-media-setup-route>`],
      [TITLE_ROUTE.id, () => html`<p>Title</p>`],
    ]);
    document.body.append(app);
    app.show(MEDIA_SETUP_ROUTE, 1);
    await app.updateComplete;
    startMediaStrip(store);
    const strip = document.querySelector("mc-media-strip")!;
    expect(strip.hidden).toBe(true);

    app.show(TITLE_ROUTE, 2);
    await app.updateComplete;
    await settle();
    expect(app.querySelector("mc-media-setup-route")).toBeNull();
    expect(strip.hidden).toBe(false);
  });
});
