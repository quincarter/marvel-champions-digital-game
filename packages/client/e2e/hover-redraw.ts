import { expect, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { hook, type Rect } from "./wave6-helpers-b.js";

/**
 * The card hover popover through a Lit screen's redraws (#1110): Scenario select and Take your seats redraw when the
 * mouse starts or stops moving (their key hints fold and unfold), and on main each redraw threw the canvas popover away
 * and faded it in again from nothing, so the picture flashed. Here both screens are routed pages whose popover is the
 * shell's DOM one (`services/hover/hover-service.ts`), which shows at full strength at once; the check is that a redraw
 * never takes it down and shows it again. Shared by both screens' specs; reads the popover through the screen's debug
 * hook (`hoverPopover`, `HoverService.debugPopover`).
 */

interface Popover {
  readonly dom: true;
  readonly key: string;
  /** One per showing: a redraw that kept the popover keeps the number. */
  readonly build: number;
}

const popover = (page: Page, debug: string): Promise<Popover | null> => hook<Popover>(page, debug, "hoverPopover");

const centerOf = (rect: Rect): { x: number; y: number } => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 3,
});

/** Moves onto `tile` and waits until its popover shows. */
async function hoverUntilShown(page: Page, debug: string, tile: Rect): Promise<Popover> {
  const at = centerOf(tile);
  await page.mouse.move(at.x - 6, at.y);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  return waitFor(() => popover(page, debug), "the hover popover shows", 10_000);
}

/** The popover once no new showing has happened for 600 ms. */
async function settledPopover(page: Page, debug: string): Promise<Popover> {
  let last = await popover(page, debug);
  let since = Date.now();
  return waitFor(
    async () => {
      const now = await popover(page, debug);
      if (!now || now.build !== last?.build) {
        last = now;
        since = Date.now();
        return null;
      }
      return Date.now() - since >= 600 ? now : null;
    },
    "the hover popover settles",
    10_000,
  );
}

/**
 * Hovers `tile`, turns the key hints on, then sweeps the mouse to and fro on the same picture with pauses (each start and
 * stop redraws the screen) while sampling the popover: it is up, for the same card and the same showing, throughout.
 * Then moving to `other` shows that card in a new showing.
 */
export async function expectHoverHoldsThroughRedraws(
  page: Page,
  debug: string,
  tile: Rect,
  otherOf: () => Promise<Rect>,
): Promise<void> {
  await hoverUntilShown(page, debug, tile);
  const first = await settledPopover(page, debug);
  expect(first.dom).toBe(true);
  await page.keyboard.press("Shift");
  const at = centerOf(tile);
  const samples: Popover[] = [];
  const sample = async (): Promise<void> => {
    const now = await popover(page, debug);
    expect(now, "the popover stays up").not.toBeNull();
    samples.push(now!);
  };
  // To and fro across the middle of the picture in small steps, as a hand moves: the popover follows the pointer.
  const reach = tile.width * 0.3;
  let from = at.x;
  for (const to of [at.x + reach, at.x - reach, at.x + reach]) {
    for (let step = 1; step <= 10; step++) {
      await page.mouse.move(from + ((to - from) * step) / 10, at.y);
      await sample();
    }
    from = to;
    // The pause: the mouse stops, the hints unfold, the screen redraws.
    for (let wait = 0; wait < 8; wait++) {
      await page.waitForTimeout(100);
      await sample();
    }
  }
  for (const seen of samples) {
    expect(seen.key).toBe(first.key);
    expect(seen.build, "the redraw kept the same popover").toBe(first.build);
  }

  // Another card is a new showing.
  await hoverUntilShown(page, debug, await otherOf());
  const next = await waitFor(
    async () => {
      const now = await popover(page, debug);
      return now && now.key !== first.key ? now : null;
    },
    "the other card's popover shows",
    10_000,
  );
  expect(next.build).toBeGreaterThan(first.build);
}
