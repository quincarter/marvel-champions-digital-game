import { expect, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { hook, type Rect } from "./wave6-helpers-b.js";

/**
 * The card hover popover through a Lit screen's redraws (#1110): Scenario select and Take your seats redraw when the
 * mouse starts or stops moving (their key hints fold and unfold), and each redraw used to throw the popover away and
 * fade it in again from nothing, so the picture flashed. Shared by both screens' specs; reads the popover through the
 * screen's debug hook (`hoverPopover`, `HoverPreview.debugPopover`). Needs motion on (`reducedMotion: "no-preference"`).
 */

interface Popover {
  readonly key: string | null;
  readonly build: number;
  readonly alpha: number;
  readonly startAlpha: number;
  readonly draws: number;
}

const popover = (page: Page, debug: string): Promise<Popover | null> => hook<Popover>(page, debug, "hoverPopover");

const centerOf = (rect: Rect): { x: number; y: number } => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 3,
});

/** Moves onto `tile` and waits until its popover has faded all the way in. */
async function hoverUntilShown(page: Page, debug: string, tile: Rect): Promise<Popover> {
  const at = centerOf(tile);
  await page.mouse.move(at.x - 6, at.y);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  return waitFor(
    async () => {
      const shown = await popover(page, debug);
      return shown && shown.alpha >= 0.99 ? shown : null;
    },
    "the hover popover shows",
    10_000,
  );
}

/**
 * Hovers `tile`, turns the key hints on, then sweeps the mouse to and fro on the same picture with pauses (each start and
 * stop redraws the screen) while sampling the popover: it is the same build at full alpha throughout. Then a window
 * resize, which changes the popover's area, rebuilds it without a fade, and moving to `other` builds a new one that fades
 * in.
 */
export async function expectHoverHoldsThroughRedraws(
  page: Page,
  debug: string,
  tile: Rect,
  otherOf: () => Promise<Rect>,
): Promise<void> {
  const first = await hoverUntilShown(page, debug, tile);
  // A new popover fades in.
  expect(first.startAlpha).toBe(0);
  await page.keyboard.press("Shift");
  const at = centerOf(tile);
  const samples: Popover[] = [];
  const sample = async (): Promise<void> => {
    const now = await popover(page, debug);
    expect(now, "the popover stays up").not.toBeNull();
    samples.push(now!);
  };
  for (let sweep = 0; sweep < 3; sweep++) {
    const dx = sweep % 2 === 0 ? tile.width * 0.3 : -tile.width * 0.3;
    for (let step = 1; step <= 6; step++) {
      await page.mouse.move(at.x + (dx * step) / 6, at.y);
      await sample();
    }
    // The pause: the mouse stops, the hints unfold, the screen redraws.
    for (let wait = 0; wait < 8; wait++) {
      await page.waitForTimeout(100);
      await sample();
    }
  }
  const last = samples.at(-1)!;
  // The screen did redraw while the popover was up, so the check below is about redraws.
  expect(last.draws).toBeGreaterThan(first.draws);
  for (const seen of samples) {
    expect(seen.key).toBe(first.key);
    expect(seen.build, "the redraw kept the same popover").toBe(first.build);
    expect(seen.alpha, "the popover never faded").toBeGreaterThanOrEqual(0.99);
  }

  // A resize changes the area the popover is sized in: it is rebuilt, at once rather than faded in again.
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width, height: viewport.height - 40 });
  const rebuilt = await waitFor(
    async () => {
      const now = await popover(page, debug);
      return now && now.build > first.build ? now : null;
    },
    "the popover is rebuilt for the new size",
    10_000,
  );
  expect(rebuilt.key).toBe(first.key);
  expect(rebuilt.startAlpha).toBe(1);
  await page.setViewportSize(viewport);
  await settle(page);

  // Another card is a new popover, which fades in.
  const next = await hoverUntilShown(page, debug, await otherOf());
  expect(next.key).not.toBe(first.key);
  expect(next.build).toBeGreaterThan(rebuilt.build);
  expect(next.startAlpha).toBe(0);
}
