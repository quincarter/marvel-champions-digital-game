import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook, openApp, type Rect } from "./wave6-helpers-b.js";
import { expectHoverHoldsThroughRedraws } from "./hover-redraw.js";

/**
 * Take your seats as one page element over the canvas (`mc-seats-page`, its sections in `components/seats/`),
 * hero tiles that show the small copy of each picture, taps that seat a hero, a drag that ends over a tile seating
 * nothing (the "no tap on finger lift" rule, issue #227), the search field narrowing the tiles, and "See all" opening a
 * pack as a full grid. Runs on the desktop and phone projects.
 */

const seats = async (page: Page): Promise<string[]> => (await hook<string[]>(page, "__mcSeatsDebug", "seats")) ?? [];

interface HeroPicture {
  readonly src: string | null;
  readonly loaded: boolean;
  readonly width: number;
}

const pictures = async (page: Page): Promise<HeroPicture[]> =>
  (await hook<HeroPicture[]>(page, "__mcSeatsDebug", "heroPictures")) ?? [];

async function open(page: Page): Promise<void> {
  await openApp(page, "screen=seats&players=1", { landing: "Seats" });
  await waitFor(async () => ((await pictures(page)).length > 0 ? true : null), "the hero tiles", 30_000);
  await settle(page);
}

test.describe("Take your seats panels", () => {
  test("the screen is panels, and the tiles load the small copy of each hero picture", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    const regions = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#mc-outlet > [data-scene="Seats"]')).map(
        (wrap) => wrap.querySelector(":scope > mc-seats-page")?.tagName,
      ),
    );
    expect(regions).toEqual(["MC-SEATS-PAGE"]);
    // Pictures load lazily: wait for the ones in view, then check none is a full-size 4000 px picture.
    await waitFor(async () => ((await pictures(page)).some((p) => p.loaded) ? true : null), "a loaded picture", 30_000);
    const loaded = (await pictures(page)).filter((p) => p.loaded);
    expect(loaded.length).toBeGreaterThan(0);
    for (const picture of loaded) expect(picture.width, picture.src ?? "").toBeLessThanOrEqual(1400);
    expect(errors).toEqual([]);
  });

  test("a tap on a hero tile seats it, and a drag that ends over a tile seats nothing", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    const before = await seats(page);
    const stops = (await hook<{ key: string; x: number; y: number; width: number; height: number }[]>(
      page,
      "__mcSeatsDebug",
      "stops",
    ))!;
    const list = (await hook<{ x: number; y: number; width: number; height: number }>(
      page,
      "__mcSeatsDebug",
      "listRect",
    ))!;
    const tile = stops.find(
      (s) =>
        s.key.startsWith("hero:") &&
        s.x >= list.x &&
        s.x + s.width <= list.x + list.width &&
        s.y > list.y &&
        s.y + s.height < list.y + list.height,
    );
    expect(tile, "a hero tile fully in view").toBeTruthy();
    // A press that wanders well past the tap slop and lifts over the tile presses nothing.
    const cx = tile!.x + tile!.width / 2;
    const cy = tile!.y + tile!.height / 2;
    await page.mouse.move(cx - 60, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy, { steps: 6 });
    await page.mouse.up();
    await settle(page);
    expect(await seats(page)).toEqual(before);
    // A tap seats it (a hero with several decks opens the deck submenu instead; it is then picked there). Random draws
    // from the roster's decks, which load and are judged after the tiles are drawn: on a busy machine a press before
    // they load seats nothing, so wait for them (as seats-random-hero.spec.ts does).
    await waitFor(
      async () => {
        const decks = (await hook<number>(page, "__mcSeatsDebug", "deckCount")) ?? 0;
        const judging = (await hook<number>(page, "__mcSeatsDebug", "judging")) ?? 1;
        return decks > 0 && judging === 0 ? true : null;
      },
      "the roster's decks judged",
      60_000,
    );
    await pressHookStop(page, "__mcSeatsDebug", "hero-random");
    await waitFor(
      async () => ((await seats(page)).length > before.length || (await seats(page))[0] !== before[0] ? true : null),
      "a hero seated",
      15_000,
    );
    expect(errors).toEqual([]);
  });

  test("the search field narrows the tiles", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(
      info.project.name === "phone",
      "the phone's search field is behind its toggle (covered by the e2e filter specs)",
    );
    const errors = trackPageErrors(page);
    await open(page);
    const count = async (): Promise<number> => (await pictures(page)).length;
    const all = await count();
    const field = page.locator('#mc-outlet [data-scene="Seats"] mc-search-field input').first();
    await field.click();
    await field.fill("spider");
    await waitFor(async () => ((await count()) < all ? true : null), "fewer tiles", 15_000);
    expect(await count()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test("opening the search on a phone's layout puts the cursor in the field, by touch or by key", async ({
    page,
  }, info) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const toggle = page.locator('[data-stop="hero-search-toggle"]');
    if (info.project.name === "phone") await toggle.tap();
    else {
      const ringOn = (): Promise<string | null> =>
        page.evaluate(
          () =>
            (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null }> }).__mcFocusState[
              "Seats"
            ]!().focus,
        );
      for (let i = 0; i < 40 && (await ringOn()) !== "hero-search-toggle"; i++) await page.keyboard.press("Tab");
      expect(await ringOn()).toBe("hero-search-toggle");
      await page.keyboard.press("Enter");
    }
    await expect(page.locator('[data-stop="hero-search"] input')).toBeFocused();
    const all = (await pictures(page)).length;
    await page.keyboard.type("spider", { delay: 40 });
    await waitFor(async () => ((await pictures(page)).length < all ? true : null), "fewer tiles", 15_000);
    await expect(page.locator('[data-stop="hero-search"] input')).toHaveValue("spider");
  });

  test("See all opens a pack as a grid, and Back to all packs returns", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    const link = page.locator('#mc-outlet [data-scene="Seats"] mc-hero-shelf button.all').first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await waitFor(
      async () => ((await hook<string | null>(page, "__mcSeatsDebug", "drilledPack")) ? true : null),
      "a pack open",
      15_000,
    );
    await pressHookStop(page, "__mcSeatsDebug", "drill-back");
    await waitFor(
      async () => ((await hook<string | null>(page, "__mcSeatsDebug", "drilledPack")) === null ? true : null),
      "all packs",
      15_000,
    );
    expect(errors).toEqual([]);
  });

  test("the first press on a hero tile after a search, and on Play, is never lost", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(info.project.name === "phone", "mouse presses");
    const errors = trackPageErrors(page);
    await openApp(page, "screen=seats&unlock=all", { landing: "Seats" });
    await waitFor(async () => ((await pictures(page)).length > 0 ? true : null), "the hero tiles", 30_000);
    const field = page.locator('#mc-outlet [data-scene="Seats"] mc-search-field input').first();
    await field.click();
    await field.fill("Maria Hill");
    await settle(page);
    type Stop = { key: string; x: number; y: number; width: number; height: number };
    const stopOf = async (prefix: string): Promise<Stop> =>
      (await hook<Stop[]>(page, "__mcSeatsDebug", "stops"))!.find((s) => s.key.startsWith(prefix))!;
    // One real click, no repeat: the tile seats its hero, or opens its deck list when the hero has several decks.
    const tile = await stopOf("hero:");
    await page.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await waitFor(
      async () =>
        (await seats(page)).length > 0 || (await hook<boolean>(page, "__mcSeatsDebug", "decksOpen")) ? true : null,
      "the first press on the tile did something",
      5000,
    );
    // Play: seat someone, then one real click on Play goes on to Table setup.
    if (await hook<boolean>(page, "__mcSeatsDebug", "decksOpen")) await page.keyboard.press("Escape");
    if ((await seats(page)).length === 0) await pressHookStop(page, "__mcSeatsDebug", "hero-random");
    await waitFor(async () => ((await stopOf("play")) ? true : null), "Play", 10_000);
    await settle(page);
    const play = await stopOf("play");
    await page.mouse.click(play.x + play.width / 2, play.y + play.height / 2);
    await waitFor(
      async () => ((await activeScenes(page)).includes("Setup") ? true : null),
      "the first press on Play went on",
      5000,
    );
    expect(errors).toEqual([]);
  });

  test("a tile's native button and the screen's keyboard route are one: Enter acts on the focused tile only", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    const focusKey = (): Promise<string | null> =>
      page.evaluate(
        () =>
          (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null }> }).__mcFocusState[
            "Seats"
          ]!().focus,
      );
    // The second tile of the roster takes native focus (what a screen reader's focus or a click does).
    const key = await page.evaluate(() => {
      // Through the open shadow roots: every hero tile's native button, in document order.
      const found: HTMLButtonElement[] = [];
      const visit = (root: ParentNode): void => {
        for (const node of root.querySelectorAll<HTMLElement>("*")) {
          if (node instanceof HTMLButtonElement && /^hero(-rec)?:/.test(node.dataset.stop ?? "")) found.push(node);
          if (node.shadowRoot) visit(node.shadowRoot);
        }
      };
      visit(document.querySelector('#mc-outlet > [data-scene="Seats"] mc-seats-page')!.shadowRoot!);
      const button = found[1]!;
      button.focus();
      return button.dataset.stop ?? "";
    });
    expect(key.startsWith("hero")).toBe(true);
    await waitFor(async () => ((await focusKey()) === key ? true : null), "the route follows the native focus", 5000);
    // Enter presses that tile once (a hero seated, or its decks opened): never the tile the route had before.
    const before = await seats(page);
    await page.keyboard.press("Enter");
    await waitFor(
      async () =>
        (await seats(page)).join() !== before.join() ||
        (await findText(page, "Pick the one this seat plays")).length > 0
          ? true
          : null,
      "Enter pressed the focused tile",
      5000,
    );
    // The deck sheet (a hero with several decks) takes the route while it is up; otherwise focus stays on the tile.
    if (!(await hook<boolean>(page, "__mcSeatsDebug", "decksOpen"))) expect(await focusKey()).toBe(key);
    expect(errors).toEqual([]);
  });
});

test.describe("Take your seats footer", () => {
  const foot = (page: Page, which: "deck-check" | "play") =>
    page.locator(`#mc-outlet [data-scene="Seats"] mc-seats-footer .${which}`);

  /** Counts the footer's `mc-seats` events, by action, from here on. */
  const countPresses = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { __footerPresses: string[] };
      w.__footerPresses = [];
      const footer = document
        .querySelector('#mc-outlet [data-scene="Seats"] mc-seats-page')!
        .shadowRoot!.querySelector("mc-seats-footer")!;
      footer.addEventListener("mc-seats", (event) =>
        w.__footerPresses.push(((event as CustomEvent).detail as { action?: string }).action ?? "?"),
      );
    });
  const presses = (page: Page) =>
    page.evaluate(() => (window as unknown as { __footerPresses: string[] }).__footerPresses);

  test("a real pointer click on Deck check opens the deck check, and one on Play goes on, each raising exactly one press", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    await expect(foot(page, "deck-check")).not.toHaveAttribute("disabled", /.*/);
    await countPresses(page);
    await foot(page, "deck-check").click();
    await waitFor(
      async () => ((await activeScenes(page)).includes("DeckCheck") ? true : null),
      "the deck check opens",
      15_000,
    );
    expect(await presses(page)).toEqual(["deck-check"]);
    // Back from the deck check (the overlay's own Escape), then Play: one press and the next screen.
    await page.keyboard.press("Escape");
    await waitFor(
      async () => (!(await activeScenes(page)).includes("DeckCheck") ? true : null),
      "the deck check closes",
      15_000,
    );
    await countPresses(page);
    await foot(page, "play").click();
    await waitFor(
      async () => (!(await activeScenes(page)).includes("Seats") ? true : null),
      "Play leaves Take your seats",
      15_000,
    );
    expect(await presses(page)).toEqual(["play"]);
    expect(errors).toEqual([]);
  });

  test("with a controller the Play button carries its glyph beside the word, and the word stays whole", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.addInitScript(() => {
      const button = () => ({ pressed: false, touched: false, value: 0 });
      const pad = {
        connected: true,
        id: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
        index: 0,
        mapping: "standard",
        timestamp: 0,
        buttons: Array.from({ length: 17 }, button),
        axes: [0, 0, 0, 0],
      };
      (window as unknown as { __fakePad: unknown }).__fakePad = pad;
      Object.defineProperty(navigator, "getGamepads", {
        value: () => {
          pad.timestamp = performance.now();
          return [pad];
        },
        configurable: true,
      });
    });
    await open(page);
    // Wake the pad (a D-pad Down held until the glyphs appear), as a player's first press does.
    await page.evaluate(() => {
      const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
      pad.buttons[13] = { pressed: true, touched: true, value: 1 };
    });
    const play = foot(page, "play");
    await waitFor(
      async () => ((await play.evaluate((el) => (el as unknown as { glyph: unknown }).glyph)) !== null ? true : null),
      "the pad's glyph on Play",
      15_000,
    );
    await page.evaluate(() => {
      const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
      pad.buttons[13] = { pressed: false, touched: false, value: 0 };
    });
    const boxes = await play.evaluate((el) => {
      const root = el.shadowRoot!;
      const rect = (node: Element | null) => node?.getBoundingClientRect();
      const glyph = rect(root.querySelector("mc-glyph"));
      const label = rect(root.querySelector("mc-button")!.shadowRoot!.querySelector(".label"));
      const host = rect(el)!;
      return {
        glyph: glyph && { x: glyph.x, right: glyph.right },
        label: label && { x: label.x, right: label.right, width: label.width },
        host: { x: host.x, right: host.right },
      };
    });
    expect(boxes.glyph).toBeTruthy();
    expect(boxes.label).toBeTruthy();
    expect(boxes.label!.width).toBeGreaterThan(0);
    // The glyph sits inside the button, left of the word, and the word does not run past the button.
    expect(boxes.glyph!.x).toBeGreaterThanOrEqual(boxes.host.x);
    expect(boxes.glyph!.right).toBeLessThanOrEqual(boxes.label!.x + 1);
    expect(boxes.label!.right).toBeLessThanOrEqual(boxes.host.right + 1);
    expect(errors).toEqual([]);
  });

  for (const size of [
    { name: "se", width: 375, height: 667 },
    { name: "pixel", width: 412, height: 924 },
  ]) {
    test(`on a ${size.name} phone in Spanish both buttons sit whole inside the screen (${size.width}x${size.height})`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "phone", "a phone");
      test.setTimeout(120_000);
      const errors = trackPageErrors(page);
      await page.addInitScript(() => localStorage.setItem("mc-settings", '{"cardLanguage":"es"}'));
      await page.setViewportSize({ width: size.width, height: size.height });
      await open(page);
      const boxes = [];
      for (const which of ["deck-check", "play"] as const) {
        await expect(foot(page, which)).toBeVisible();
        const box = await foot(page, which).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
        expect(box!.height).toBeGreaterThanOrEqual(44);
        boxes.push(box!);
      }
      expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x + 1);
      expect(errors).toEqual([]);
    });
  }
});

// #1096: the seats are one team bubble (on a phone too) until it is opened.
test.describe("Take your seats team bubble", () => {
  const stopKeys = async (page: Page): Promise<string[]> =>
    ((await hook<{ key: string }[]>(page, "__mcSeatsDebug", "stops")) ?? []).map((stop) => stop.key);

  test("seats are avatars in one bubble that opens to the seat cards, and choosing a seat shuts it", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    let keys = await stopKeys(page);
    expect(keys).toContain("team-toggle");
    expect(
      keys.filter((key) => key.startsWith("seat:")),
      "the cards are folded away",
    ).toEqual([]);
    await expect(page.locator("#mc-outlet [data-scene='Seats'] mc-seats-team mc-seats-avatar")).toHaveCount(4);
    expect((await findText(page, "Editing seat 1", "Seats")).length).toBeGreaterThan(0);

    await pressHookStop(page, "__mcSeatsDebug", "team-toggle");
    await waitFor(async () => ((await stopKeys(page)).includes("seat:0") ? true : null), "the seat cards", 10_000);
    keys = await stopKeys(page);
    for (const key of ["seat:0", "seat:1"]) expect(keys).toContain(key);
    expect((await findText(page, "Done", "Seats")).length).toBeGreaterThan(0);

    // Choosing a seat makes it the picking seat and shuts the bubble.
    await pressHookStop(page, "__mcSeatsDebug", "seat:1");
    await waitFor(async () => ((await stopKeys(page)).includes("seat:1") ? null : true), "the bubble shuts", 10_000);
    expect(await stopKeys(page)).toContain("team-toggle");
    expect((await findText(page, "Seat 2 is picking", "Seats")).length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

for (const view of [
  { name: "Pixel held sideways", size: { width: 860, height: 360 } },
  { name: "a tablet held upright", size: { width: 768, height: 1024 } },
  { name: "an iPhone SE", size: { width: 375, height: 667 } },
]) {
  test.describe(`Take your seats team bubble on ${view.name}`, () => {
    test.use({ viewport: view.size });

    test("the bubble keeps its toggle reachable inside the screen and opens to the seat chips", async ({ page }) => {
      test.setTimeout(120_000);
      const errors = trackPageErrors(page);
      await open(page);
      const stops = async () =>
        (await hook<{ key: string; x: number; y: number; width: number; height: number }[]>(
          page,
          "__mcSeatsDebug",
          "stops",
        )) ?? [];
      const toggle = (await stops()).find((stop) => stop.key === "team-toggle");
      expect(toggle, "the bubble is a stop").toBeDefined();
      expect(toggle!.x).toBeGreaterThanOrEqual(0);
      expect(toggle!.x + toggle!.width).toBeLessThanOrEqual(view.size.width + 1);
      expect((await stops()).filter((stop) => stop.key.startsWith("seat:"))).toEqual([]);
      await expect(page.locator("#mc-outlet [data-scene='Seats'] mc-seats-team mc-seats-avatar")).toHaveCount(4);
      // The word that opens it is drawn whole inside the bubble.
      const box = await page.evaluate(() => {
        const team = document
          .querySelector("#mc-outlet [data-scene='Seats'] mc-seats-page")!
          .shadowRoot!.querySelector("mc-seats-team")!;
        const bubble = team.shadowRoot!.querySelector(".bubble")!.getBoundingClientRect();
        const action = team.shadowRoot!.querySelector(".action")!.getBoundingClientRect();
        return { right: bubble.right, actionRight: action.right, actionWidth: action.width };
      });
      expect(box.actionWidth).toBeGreaterThan(20);
      expect(box.actionRight).toBeLessThanOrEqual(box.right + 1);

      await pressHookStop(page, "__mcSeatsDebug", "team-toggle");
      await waitFor(
        async () => ((await stops()).some((stop) => stop.key === "seat:0") ? true : null),
        "the seats",
        10_000,
      );
      await pressHookStop(page, "__mcSeatsDebug", "seat:1");
      await waitFor(
        async () => ((await stops()).some((stop) => stop.key === "seat:1") ? null : true),
        "it shuts",
        10_000,
      );
      expect(errors).toEqual([]);
    });
  });
}

test.describe("Take your seats hover popover through redraws (#1110)", () => {
  test.use({ reducedMotion: "no-preference" });

  const tileOf = async (page: Page, key: string): Promise<Rect | null> =>
    ((await hook<(Rect & { key: string })[]>(page, "__mcSeatsDebug", "stops")) ?? []).find((s) => s.key === key) ??
    null;

  test("stays up without flashing while the mouse sweeps and pauses on a hero (desktop)", async ({ page }, info) => {
    test.skip(info.project.name === "phone", "a mouse feature");
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    const captainMarvel = "hero:precon:core-captain-marvel-leadership";
    const tile = await waitFor(() => tileOf(page, captainMarvel), "the Captain Marvel tile", 20_000);
    await expectHoverHoldsThroughRedraws(page, "__mcSeatsDebug", tile, async () =>
      waitFor(() => tileOf(page, "hero:precon:core-iron-man-aggression"), "the Iron Man tile", 10_000),
    );
    expect(errors).toEqual([]);
  });
});

test.describe("Take your seats hover popover waits for its picture (#1138)", () => {
  test.use({ reducedMotion: "no-preference" });

  /** The page's popover (`services/hover/hover-service.ts`) as one frame drew it, while it showed. */
  interface Sample {
    readonly imageShown: boolean;
    readonly complete: boolean;
    readonly naturalWidth: number;
    readonly face: boolean;
  }

  test("opens straight on the card's scan, never an empty or plain box (desktop)", async ({ page }, info) => {
    test.skip(info.project.name === "phone", "a mouse feature");
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await open(page);
    // A web visit: from here on every picture comes over a slow network, slower than the hover delay, so a popover that
    // opened before its scan was in would show the empty box (Playwright's routing also turns the HTTP cache off).
    // Every picture asked for from here on is held until the test lets it go, so the hovered card's scan is still on its
    // way when the hover delay ends (Playwright's routing also turns the HTTP cache off).
    const held = new Set<string>();
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.(png|jpe?g|webp)(\?|$)/, async (route) => {
      held.add(route.request().url());
      await released;
      await route.continue().catch(() => undefined);
    });
    // A hero not hovered yet in this page: its popover's scan is not loaded when the mouse comes onto it.
    const key = "hero:precon:core-she-hulk-aggression";
    const tile = await waitFor(
      async () =>
        ((await hook<(Rect & { key: string })[]>(page, "__mcSeatsDebug", "stops")) ?? []).find((s) => s.key === key) ??
        null,
      "the She-Hulk tile",
      20_000,
    );
    // Every frame from the mouse coming onto the tile until the popover has been up a while.
    const sampling = page.evaluate(
      () =>
        new Promise<Sample[]>((resolve) => {
          const samples: Sample[] = [];
          const start = performance.now();
          const tick = (): void => {
            const box = document.querySelector<HTMLElement>(".mc-hover-popover");
            if (box && getComputedStyle(box).display !== "none") {
              const image = box.querySelector("img");
              samples.push({
                imageShown: !!image && getComputedStyle(image).display !== "none",
                complete: image?.complete ?? false,
                naturalWidth: image?.naturalWidth ?? 0,
                face: !!box.querySelector(".mc-generated-face"),
              });
            }
            if (performance.now() - start < 3000) requestAnimationFrame(tick);
            else resolve(samples);
          };
          requestAnimationFrame(tick);
        }),
    );
    const at = { x: tile.x + tile.width / 2, y: tile.y + tile.height / 3 };
    await page.mouse.move(at.x - 6, at.y);
    await page.mouse.move(at.x, at.y, { steps: 3 });
    // Past the hover delay, inside the scan's wait: the scan is held, and no box shows for it.
    await page.waitForTimeout(1000);
    const box = page.locator(".mc-hover-popover");
    await expect(box).toBeHidden();
    expect(held.size, "a picture is on its way").toBeGreaterThan(0);
    release();
    await expect(box).toBeVisible();
    const src = await box.locator("img").evaluate((image: HTMLImageElement) => image.src);
    expect([...held], "the popover's own scan was the one held").toContain(src);
    const samples = await sampling;
    expect(samples.length, "the popover opened").toBeGreaterThan(0);
    expect(
      samples.filter((s) => !s.imageShown || !s.complete || s.naturalWidth === 0 || s.face),
      "every frame of the popover is the card's loaded scan",
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
});
