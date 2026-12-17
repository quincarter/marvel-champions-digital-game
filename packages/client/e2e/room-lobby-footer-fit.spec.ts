import { expect, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { test } from "./live-room-helpers.js";

/**
 * The room lobby's footer fits its buttons (#1544, reported by @GarethMagi): a host with the Ready check beside Open the
 * Briefing (a campaign room, the longest Start label) sees both buttons inside the footer with their whole labels, and the
 * two in the same display face. Checked at each size the lobby is played at, in English and in Spanish.
 *
 * The room is a real one (`live-room-helpers.ts`); the host alone is enough, since the Ready check is offered (dimmed)
 * before anyone else is seated. Written for the local gate; not CI.
 */

const SIZES = {
  desktop: [
    { name: "desktop", width: 1440, height: 980 },
    { name: "tablet", width: 1024, height: 768 },
    { name: "tablet-portrait", width: 768, height: 1024 },
    { name: "pixel-landscape", width: 915, height: 412 },
    { name: "small-landscape", width: 640, height: 360 },
  ],
  phone: [
    { name: "se", width: 375, height: 667 },
    { name: "pixel", width: 412, height: 924 },
    { name: "small-phone", width: 320, height: 640 },
  ],
} as const;

const storageFor = (baseURL: string) => ({
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: [
        {
          name: "mc-settings",
          value: JSON.stringify({ version: 1, villainAutoAdvance: "on", onlineName: "Hosty" }),
        },
      ],
    },
  ],
});

const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  (await routeStops(page, scene))?.stops.map((s) => s.key) ?? [];

/** The host's fresh Shadowland run, brought into a newly hosted room: the footer reads Ready check and Open the Briefing. */
async function hostCampaignRoom(page: Page, phone: boolean): Promise<void> {
  await page.goto("/?screen=shadowland-dossier&fresh=1");
  await waitForScene(page, "CampaignBriefing", 60000);
  await settle(page);
  await page.goto("/?screen=online");
  await waitForScene(page, "Online", 30000);
  await clickStop(page, "host", "Online");
  await waitForScene(page, "RoomLobby", 30000);
  // A phone shows the room's settings (where the game mode is) on a tab of their own.
  if (phone) await clickStop(page, "tab:settings", "RoomLobby");
  await clickStop(page, "epicmode:change", "RoomLobby");
  await waitForScene(page, "RoomModePickerOverlay", 15000);
  await clickStop(page, "mode:campaign", "RoomModePickerOverlay");
  await clickStop(page, "play", "RoomModePickerOverlay");
  await waitForScene(page, "RoomRunPickerOverlay", 15000);
  const run = await waitFor(
    async () => (await stopKeys(page, "RoomRunPickerOverlay")).find((k) => k.startsWith("run:")),
    "the run on the shelf",
    15000,
  );
  await clickStop(page, run, "RoomRunPickerOverlay");
  await waitFor(
    async () => ((await activeScenes(page)).includes("RoomRunPickerOverlay") ? null : true),
    "the run picker closing",
    30000,
  );
}

/** Each footer button's box, its label's box, whether the label is cut, and its font, read through the shadow roots. */
const footerFit = (page: Page) =>
  page.evaluate(() => {
    const deep = (root: Document | ShadowRoot, selector: string): Element | null => {
      const hit = root.querySelector(selector);
      if (hit) return hit;
      for (const el of root.querySelectorAll("*")) {
        const found = el.shadowRoot ? deep(el.shadowRoot, selector) : null;
        if (found) return found;
      }
      return null;
    };
    const footer = deep(document, "mc-lobby-footer");
    if (!footer?.shadowRoot) return null;
    const box = footer.getBoundingClientRect();
    const buttons = [...footer.shadowRoot.querySelectorAll("mc-lobby-button")].map((b) => {
      const inner = b.shadowRoot!.querySelector("mc-button")!;
      const label = inner.shadowRoot!.querySelector<HTMLElement>(".label")!;
      const r = b.getBoundingClientRect();
      return {
        stop: inner.getAttribute("data-key"),
        text: label.textContent,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        cut: label.scrollWidth > label.clientWidth + 0.5,
        font: getComputedStyle(label).fontFamily,
        size: getComputedStyle(label).fontSize,
      };
    });
    return {
      footer: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
      viewport: { width: innerWidth, height: innerHeight },
      buttons,
    };
  });

for (const locale of ["en-US", "es-ES"] as const) {
  test(`the footer holds Ready check and Open the Briefing whole at every size (${locale})`, async ({
    browser,
    baseURL,
  }, info) => {
    const sizes = SIZES[info.project.name as keyof typeof SIZES];
    test.skip(!sizes, "desktop and phone projects");
    test.setTimeout(240_000);
    const phone = info.project.name === "phone";
    const context = await browser.newContext({
      baseURL,
      locale,
      reducedMotion: "reduce",
      viewport: { width: sizes[0].width, height: sizes[0].height },
      ...(phone ? { hasTouch: true, isMobile: true } : {}),
      storageState: storageFor(baseURL!),
    });
    try {
      const page = await context.newPage();
      await installWave6Helpers(page);
      await quietGuide(page);
      await hostCampaignRoom(page, phone);
      for (const size of sizes) {
        await page.setViewportSize({ width: size.width, height: size.height });
        const fit = await waitFor(
          async () => {
            const f = await footerFit(page);
            const briefing = /^(open the briefing|abrir el informe)$/i.test(f?.buttons[1]?.text ?? "");
            return f && f.viewport.width === size.width && f.buttons.length === 2 && briefing ? f : null;
          },
          `the footer's two buttons at ${size.name}`,
          15000,
        );
        expect(
          fit.buttons.map((b) => b.stop),
          size.name,
        ).toEqual(["ready-check", "start"]);
        for (const b of fit.buttons) {
          const where = `${size.name}: ${b.stop} "${b.text}"`;
          expect(b.left, where).toBeGreaterThanOrEqual(fit.footer.left - 0.5);
          expect(b.right, where).toBeLessThanOrEqual(fit.footer.right + 0.5);
          expect(b.bottom, where).toBeLessThanOrEqual(fit.footer.bottom + 0.5);
          expect(fit.footer.right, where).toBeLessThanOrEqual(fit.viewport.width + 0.5);
          expect(b.cut, where).toBe(false);
        }
        // One face and size for the pair: Ready check wears Start's display label.
        const [ready, start] = fit.buttons;
        expect(ready!.font, size.name).toBe(start!.font);
        expect(ready!.size, size.name).toBe(start!.size);
        // At the display size itself: neither label was shrunk to fit its button.
        expect(start!.size, size.name).toBe("22px");
        // A short screen keeps the pair on one row, where it fits, rather than stacking it into the little height there is.
        if (size.height <= 480) expect(ready!.top, size.name).toBe(start!.top);
      }
    } finally {
      await context.close();
    }
  });
}
