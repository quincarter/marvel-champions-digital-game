import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { pressAt, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { SHOT, boardUp } from "./x-men-helpers.js";

/**
 * Pull request #1449's review: no line of a defend option is drawn under the phone's minimum text size (8px), and an
 * ally the attack can defeat always says so. The layout only estimates how tall a card's text is, so this reads the
 * lines the sheet drew: their font size times their scale.
 *
 * The game is Iron Man against Rhino with a Charge attached (the attack has Overkill) and Mockingbird ready, at the
 * Declare Defender prompt: three options, and the ally's card has the most to say. `defend-overkill-ally.test.ts`
 * proves the fixture. The smallest phone docks the prompt beside the table first: that panel is read, then its Expand
 * opens the full sheet, which is read at each size as dealt and with the guide's stamp on Mockingbird, which pushes her
 * lines down.
 */

const REPLAY = JSON.parse(
  readFileSync(new URL("../src/view/fixtures/defend-overkill-ally-replay.json", import.meta.url), "utf8"),
) as { readonly config: unknown; readonly commands: readonly { readonly command: unknown }[] };

const MOCKINGBIRD = "i33";
const MIN_TEXT = 8;
const SIZES = [
  [375, 667],
  [390, 844],
  [812, 375],
  [860, 360],
] as const;

interface Line {
  readonly text: string;
  readonly size: number;
  readonly x: number;
  readonly y: number;
  readonly right: number;
  readonly bottom: number;
}

test("every line of a defend option is drawn at 8px or more, and the ally's card says when it is defeated", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async ({ config, commands }) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          start: (c: unknown) => Promise<void>;
          dispatch: (c: unknown) => Promise<unknown>;
          state: { error: string | null };
        };
      };
    };
    const store = appSession().store;
    await store.start(config);
    for (const [i, { command }] of commands.entries()) {
      if ((await store.dispatch(command)) === false) {
        throw new Error(
          `replay command ${i} was refused (${store.state.error ?? "no store error"}): ${JSON.stringify(command)}`,
        );
      }
    }
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  }, REPLAY as never);
  await boardUp(page);

  /**
   * The option cards, docked or on the sheet, and the lines of text drawn on each: a line is a card's when its top-left corner is on it, so one
   * that runs off the card still counts. The stamp is set and read in one go, since the board clears it outside a lesson.
   */
  const cardsDrawn = (docked: boolean, guidePick: string | null): Promise<{ rect: Rect; lines: Line[] }[]> =>
    page.evaluate(
      ([inDock, pick]) => {
        interface TextObject {
          type: string;
          text: string;
          visible: boolean;
          scaleY: number;
          style: { fontSize: string | number };
          getBounds: () => { x: number; y: number; right: number; bottom: number };
        }
        const w = window as unknown as {
          __mcGame: {
            scene: {
              getScene: (key: string) => {
                setGuidePick: (id: string | null) => void;
                children: { list: TextObject[] };
              };
            };
          };
          __mcChoiceDebug?: { allRects: () => [string, Rect | null][] };
          __mcVillainPhaseDebug?: {
            defendOptionIds?: () => string[];
            defendOptionRect?: (optionId: string) => Rect | null;
          };
        };
        const scene = w.__mcGame.scene.getScene(inDock ? "VillainPhaseOverlay" : "ChoiceOverlay");
        const dock = w.__mcVillainPhaseDebug;
        if (!inDock && w.__mcChoiceDebug) scene.setGuidePick(pick);
        const rects = inDock
          ? (dock?.defendOptionIds?.() ?? []).map((id) => dock!.defendOptionRect!(id))
          : (w.__mcChoiceDebug?.allRects() ?? []).filter(([key]) => key.startsWith("option:")).map(([, rect]) => rect);
        const lines = scene.children.list
          .filter((o) => o.type === "Text" && o.visible && o.text.trim() !== "")
          .map((o) => {
            const { x, y, right, bottom } = o.getBounds();
            return { text: o.text, size: Number.parseFloat(String(o.style.fontSize)) * o.scaleY, x, y, right, bottom };
          });
        return rects
          .flatMap((rect) => (rect ? [rect] : []))
          .map((rect) => ({
            rect,
            lines: lines.filter(
              (l) =>
                l.x >= rect.x - 1 && l.x <= rect.x + rect.width && l.y >= rect.y - 1 && l.y <= rect.y + rect.height,
            ),
          }));
      },
      [docked, guidePick] as const,
    );

  const readCards = async (at: string, docked: boolean, guidePick: string | null): Promise<void> => {
    const cards = await waitFor(
      async () => {
        const drawn = await cardsDrawn(docked, guidePick);
        return drawn.length === 3 && drawn.every((card) => card.lines.length > 0) ? drawn : null;
      },
      `the three option cards at ${at}`,
      15_000,
    );
    for (const { rect, lines } of cards) {
      for (const line of lines) {
        const where = `${at}: "${line.text}"`;
        expect.soft(line.size, `${where} text size`).toBeGreaterThanOrEqual(MIN_TEXT - 0.01);
        expect.soft(line.right, `${where} right edge`).toBeLessThanOrEqual(rect.x + rect.width + 1);
        expect.soft(line.bottom, `${where} bottom edge`).toBeLessThanOrEqual(rect.y + rect.height + 1);
      }
    }
    const said = cards.map((card) => card.lines.map((l) => l.text.replace(/\s+/g, " ")).join(" | "));
    const ally = said.find((words) => words.includes("Mockingbird"));
    expect.soft(ally, `${at}: the ally's card says when she is defeated`).toMatch(/DEFEATED AT 5\+|At 5\+ damage/);
    expect.soft(ally, `${at}: the ally's card says Overkill`).toContain("Overkill");
  };

  const [smallest] = SIZES;
  await page.setViewportSize({ width: smallest[0], height: smallest[1] });
  await settle(page, { quietMs: 800, maxMs: 4000 });
  await readCards(`${smallest[0]}x${smallest[1]} docked`, true, null);
  const expand = await waitFor(() => villainDebugRect(page, "expandRect"), "the docked panel's Expand", 10_000);
  await pressAt(page, expand.x + expand.width / 2, expand.y + expand.height / 2);

  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settle(page, { quietMs: 800, maxMs: 4000 });
    for (const guidePick of [null, MOCKINGBIRD]) {
      await readCards(`${width}x${height}${guidePick ? " with the guide's pick" : ""}`, false, guidePick);
      if (SHOT)
        await page.screenshot({ path: `${SHOT}/defend-text-${width}x${height}${guidePick ? "-guide" : ""}.png` });
    }
  }
  expect(errors).toEqual([]);
});
