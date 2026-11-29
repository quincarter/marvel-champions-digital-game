import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";

/**
 * A row button (the Saga's and the Cover's big button: a label, a subtitle, a chevron, and a controller glyph hung at the
 * left) fits its label to the room its own text box has, after the glyph's slot, the padding and the chevron. On the narrowest
 * phone, in Spanish (the longest words), with the pad glyph showing, the label is never cut by an ellipsis nor run under the
 * chevron, and a subtitle too long for its line is the only thing that is cut.
 */

interface Fit {
  readonly hasGlyph: boolean;
  readonly cut: boolean;
  readonly overChevron: boolean;
  readonly label: string;
  readonly size: number;
}

/** Reads the row button of a stop in a page's open shadow roots: its label's fit and where it sits against the chevron. */
async function fitOf(page: Page, stop: string): Promise<Fit | null> {
  return page.evaluate((key) => {
    const walk = (root: ParentNode): HTMLElement | null => {
      for (const el of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
        if (el.dataset?.stop === key && el.tagName === "MC-HINT-BUTTON") return el;
        if (el.shadowRoot) {
          const found = walk(el.shadowRoot);
          if (found) return found;
        }
      }
      return null;
    };
    const hint = walk(document);
    const button = hint?.shadowRoot?.querySelector("mc-button");
    const label = button?.shadowRoot?.querySelector<HTMLElement>(".label");
    if (!hint || !button || !label) return null;
    const chevron = button.shadowRoot?.querySelector<HTMLElement>(".chevron");
    const labelBox = label.getBoundingClientRect();
    return {
      hasGlyph: !!hint.shadowRoot?.querySelector("mc-glyph"),
      cut: label.scrollWidth > label.clientWidth + 1,
      overChevron: !!chevron && labelBox.right > chevron.getBoundingClientRect().left + 1,
      label: label.textContent ?? "",
      size: parseFloat(getComputedStyle(label).fontSize),
    };
  }, stop);
}

test("a row button on the narrowest phone, in Spanish, with a pad glyph, keeps its whole label clear of the chevron", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => {
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es", glyphSource: "pad" }));
  });
  await installWave6Helpers(page);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title", 30_000);
  await page.evaluate(async () => {
    await (window as unknown as { __mcCampaign: { seed(stop: string): Promise<unknown> } }).__mcCampaign.seed(
      "afterIssue2",
    );
  });
  await page.goto("/?unlock=all&screen=saga");
  await waitForScene(page, "CampaignSaga");
  await waitFor(
    async () => ((await routeStops(page, "CampaignSaga"))?.stops.some((s) => s.key === "cta") ? true : null),
    "the Saga's big button",
    20_000,
  );
  await settle(page);

  const saga = await waitFor(async () => {
    const read = await fitOf(page, "cta");
    return read?.hasGlyph ? read : null;
  }, "the Saga's big button with its glyph");
  expect(saga.cut, `the Saga's "${saga.label}" is not cut`).toBe(false);
  expect(saga.size, "its size is a readable one").toBeGreaterThanOrEqual(14);

  await clickStop(page, "cta", "CampaignSaga");
  await waitForScene(page, "CampaignCover", 20_000);
  await waitFor(
    async () => ((await routeStops(page, "CampaignCover"))?.stops.some((s) => s.key === "cta") ? true : null),
    "the Cover's big button",
    20_000,
  );
  await settle(page);
  const cover = await waitFor(async () => {
    const read = await fitOf(page, "cta");
    return read?.hasGlyph ? read : null;
  }, "the Cover's big button with its glyph");
  expect(cover.cut, `the Cover's "${cover.label}" is not cut`).toBe(false);
  expect(cover.overChevron, "the label stops short of the chevron").toBe(false);
  expect(cover.size, "its size is a readable one").toBeGreaterThanOrEqual(14);
});
