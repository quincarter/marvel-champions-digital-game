import { expect } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";
import { test } from "./live-room-helpers.js";
import { expectFooterFits, footerFit } from "./lobby-footer-fit-helpers.js";
import { hostCampaignRoom, storageFor } from "./campaign-room-helpers.js";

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
        expectFooterFits(fit, size.name);
        // One face and size for the pair: Ready check wears Start's display label.
        const [ready, start] = fit.buttons;
        expect(ready!.font, size.name).toBe(start!.font);
        expect(ready!.size, size.name).toBe(start!.size);
        // At the display size itself: neither label was shrunk to fit its button.
        expect(start!.size, size.name).toBe("22px");
        // A short screen keeps the pair on one row, where it fits, rather than stacking it into the little height there is.
        if (size.height <= 480) expect(ready!.top, size.name).toBe(start!.top);
      }

      // Leaving asks the host first: the footer turns to Stay and Close room, which fit the same way at every size.
      await page.keyboard.press("Escape");
      for (const size of sizes) {
        await page.setViewportSize({ width: size.width, height: size.height });
        const fit = await waitFor(
          async () => {
            const f = await footerFit(page);
            const stops = f?.buttons.map((b) => b.stop).join(",");
            return f && f.viewport.width === size.width && stops === "stay,close" ? f : null;
          },
          `Stay and Close room at ${size.name}`,
          15000,
        );
        expectFooterFits(fit, `${size.name} (leaving)`);
      }
    } finally {
      await context.close();
    }
  });
}
