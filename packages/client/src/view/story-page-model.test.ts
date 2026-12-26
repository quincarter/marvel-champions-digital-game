import { describe, expect, test } from "vitest";
import type { CampaignId } from "@mc/content";
import { campaignDefinitionOf } from "@mc/cards";
import { parseCampaignArt, campaignStoryArtFor } from "../art/campaign-art.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import { loadCardText } from "./card-text.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import { STORY_PAGES } from "../campaign/story-pages/index.js";
import type { StoryPage } from "../campaign/story-pages/types.js";
import { rememberStoryPagesSeen, storyPagesSeen } from "../platform/story-pages-seen.js";
import {
  storyAfterFailure,
  FRAMED_MAX_SCALE,
  storyAnchor,
  storyBleed,
  storyCast,
  storyFrame,
  storyPagesAt,
  storyPicturesOf,
  storyWords,
} from "./story-page-model.js";

const all = Object.entries(STORY_PAGES).flatMap(([campaignId, pages]) => pages.map((page) => ({ campaignId, page })));
const definitionOf = (campaignId: string) => campaignDefinitionOf(campaignId as CampaignId)!;

const record = (history: readonly { nodeId: string; outcome: "won" | "lost" }[], shared: object = {}) =>
  ({ history, shared, seats: [] }) as unknown as Parameters<typeof storyPagesAt>[2];

const ids = (pages: readonly StoryPage[]) => pages.map((page) => page.id);

describe("story pages' data", () => {
  test("every page names a real campaign, scenario and log field, once", () => {
    for (const { campaignId, page } of all) {
      const definition = definitionOf(campaignId);
      expect(definition, campaignId).toBeDefined();
      const nodes = definition.graph.nodes.map((node) => node.id);
      expect(nodes, `${campaignId}/${page.id}`).toContain(page.moment.scenarioId);
      if (page.moment.kind === "after" && page.moment.when) {
        expect(definition.logFields.map((field) => field.id)).toContain(page.moment.when.flag);
      }
    }
    for (const pages of Object.values(STORY_PAGES)) expect(new Set(ids(pages)).size).toBe(pages.length);
  });

  test("every caption and speech line has Spanish, solo captions included", () => {
    for (const { page } of all) {
      for (const picture of page.pictures) {
        for (const text of [picture.caption, picture.solo, picture.speech?.text]) {
          if (text !== undefined) expect(comicTextIn(text, "es"), text).not.toBe(text);
        }
        if (picture.speech) expect(picture.speech.nameEs).toBeTruthy();
      }
    }
  });

  test("every crop lies inside its picture", () => {
    for (const { page } of all) {
      for (const { name, focus, clean } of page.pictures) {
        for (const crop of [focus.tall, focus.wide, ...(clean ? [clean.tall, clean.wide] : [])]) {
          expect(crop.x0 >= 0 && crop.x0 < crop.x1 && crop.x1 <= 1, name).toBe(true);
          expect(crop.y0 >= 0 && crop.y0 < crop.y1 && crop.y1 <= 1, name).toBe(true);
        }
      }
    }
  });
});

describe("when a page is due", () => {
  const gmw = STORY_PAGES["gmw"]!;

  test("the log-conditional page follows its scenario only when the log holds it", () => {
    const stop = { kind: "briefing", nodeId: "ronan-the-accuser" } as const;
    const held = { powerStoneControl: { kind: "cardRef", cardId: "01001a" } };
    const won = [{ nodeId: "nebula", outcome: "won" }] as const;
    expect(ids(storyPagesAt(gmw, stop, record(won, held)))).toEqual(["stone"]);
    expect(ids(storyPagesAt(gmw, stop, record(won, {})))).toEqual([]);
    expect(ids(storyPagesAt(gmw, stop, record(won, { powerStoneControl: { kind: "cardRef", cardId: "" } })))).toEqual(
      [],
    );
    // A loss of the next scenario is in between: too late to show it.
    const later = [...won, { nodeId: "ronan-the-accuser", outcome: "lost" }] as const;
    expect(ids(storyPagesAt(gmw, stop, record(later, held)))).toEqual([]);
  });

  test("the Market page is read at the Market only", () => {
    const nodeId = "infiltrate-the-museum";
    expect(ids(storyPagesAt(gmw, { kind: "market", nodeId }, record([])))).toEqual(["knowhere"]);
    expect(ids(storyPagesAt(gmw, { kind: "briefing", nodeId }, record([])))).toEqual(["museum"]);
  });

  test("a winning page follows its scenario's win", () => {
    const trors = STORY_PAGES["trors"]!;
    expect(ids(storyPagesAt(trors, { kind: "won", nodeId: "red-skull" }, record([])))).toEqual(["skull-falls"]);
    expect(ids(storyPagesAt(trors, { kind: "won", nodeId: "crossbones" }, record([])))).toEqual([]);
  });
});

describe("a page's pictures", () => {
  const alarm = STORY_PAGES["gmw"]!.find((page) => page.id === "alarm")!;

  test("an alternative is the same for the same run, and differs between runs", () => {
    const pick = (seed: string) => storyPicturesOf(alarm, seed, () => true).map((picture) => picture.name);
    expect(pick("run-a")).toHaveLength(1);
    expect(pick("run-a")).toEqual(pick("run-a"));
    expect(new Set(Array.from({ length: 40 }, (_, n) => pick(`run-${n}`)[0])).size).toBe(alarm.pictures.length);
  });

  test("a missing picture is skipped, and a page with none left has none", () => {
    const museum = STORY_PAGES["gmw"]!.find((page) => page.id === "museum")!;
    expect(storyPicturesOf(museum, "run", (name) => name === "museum-a").map((p) => p.name)).toEqual(["museum-a"]);
    expect(storyPicturesOf(alarm, "run", (name) => name === "alarm-c").map((p) => p.name)).toEqual(["alarm-c"]);
    expect(storyPicturesOf(alarm, "run", () => false)).toEqual([]);
  });

  test("the art catalog finds story pictures by name", () => {
    const catalog = parseCampaignArt({ "../art/campaigns/gmw/story/museum-a.webp": "/museum-a.webp" });
    expect(campaignStoryArtFor(catalog, "gmw", "museum-a")?.url).toBe("/museum-a.webp");
    expect(campaignStoryArtFor(catalog, "gmw", "museum-d")).toBeNull();
    expect(catalog.unrecognized).toEqual([]);
  });

  test("heroes are named short, in the player's language", async () => {
    // Only what the session loads at boot: no name table.
    await loadCardText("es");
    const cardOf = (id: string) => campaignCardsById().get(id);
    // Peter Parker's card is "Spider-Man (Peter Parker)" elsewhere: a caption says the hero's name only.
    expect(storyCast(["01001a"], undefined, "en", cardOf).you).toBe("Spider-Man");
    expect(storyCast(["01010a", "01001a"], "01010a", "es", cardOf)).toEqual({
      you: "Capitana Marvel",
      holder: "Capitana Marvel",
      together: true,
    });
  });

  test("heroes are named in the words", () => {
    const [picture] = storyPicturesOf(alarm, "run", () => true);
    expect(storyWords(picture!, { you: "Hulk" }, "es").caption).toContain("Hulk");
    expect(storyWords(picture!, { you: "Hulk" }, "en").caption).not.toContain("{");
  });
});

describe("layout", () => {
  const whole = { x0: 0, y0: 0, x1: 1, y1: 1 };

  test("a full-bleed picture covers the screen and never shows outside itself", () => {
    for (const [screen, crop] of [
      [
        { width: 375, height: 667 },
        { x0: 0.45, y0: 0, x1: 1, y1: 1 },
      ],
      [
        { width: 1440, height: 900 },
        { x0: 0, y0: 0, x1: 1, y1: 0.2 },
      ],
      [
        { width: 860, height: 360 },
        { x0: 0, y0: 0.8, x1: 1, y1: 1 },
      ],
    ] as const) {
      const source = { width: 2000, height: 3000 };
      const { x, y, scale } = storyBleed(screen, source, crop, 1.04);
      expect(x).toBeLessThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(0);
      expect(x + source.width * scale).toBeGreaterThanOrEqual(screen.width - 0.01);
      expect(y + source.height * scale).toBeGreaterThanOrEqual(screen.height - 0.01);
    }
  });

  test("it is centred on a crop that fits the screen", () => {
    const crop = { ...whole, y0: 0.4, y1: 0.5 };
    const { y, scale } = storyBleed({ width: 1000, height: 500 }, { width: 1000, height: 3000 }, crop);
    expect(250 - y).toBeCloseTo(0.45 * 3000 * scale);
  });

  test("a band too tall for the screen shows from its top", () => {
    const crop = { ...whole, y0: 0.1, y1: 0.6 };
    const { y, scale } = storyBleed({ width: 1000, height: 500 }, { width: 1000, height: 3000 }, crop);
    expect(-y).toBeCloseTo(0.1 * 3000 * scale);
  });

  test("nothing outside the clean part is shown, however little room the screen leaves", () => {
    const source = { width: 1000, height: 1500 };
    const clean = { x0: 0, y0: 0.2, x1: 0.6, y1: 0.9 };
    for (const screen of [
      { width: 375, height: 667 },
      { width: 1440, height: 900 },
    ]) {
      const { x, y, scale } = storyBleed(screen, source, whole, 1.04, clean);
      expect(-x / scale).toBeGreaterThanOrEqual(clean.x0 * source.width - 0.01);
      expect((screen.width - x) / scale).toBeLessThanOrEqual(clean.x1 * source.width + 0.01);
      expect(-y / scale).toBeGreaterThanOrEqual(clean.y0 * source.height - 0.01);
      expect((screen.height - y) / scale).toBeLessThanOrEqual(clean.y1 * source.height + 0.01);
    }
  });

  test("a solo run reads the solo caption", () => {
    const [, museum] = STORY_PAGES["gmw"]!.find((page) => page.id === "museum")!.pictures;
    expect(storyWords(museum!, { you: "Hulk" }, "en").caption).toContain("new guest.");
    expect(storyWords(museum!, { you: "Hulk", together: true }, "en").caption).toContain("new guests.");
  });

  test("a framed picture is not stretched past its cap", () => {
    const frame = storyFrame({ x: 0, y: 0, width: 2000, height: 2000 }, { w: 400, h: 600 });
    expect(frame.width).toBeCloseTo(400 * FRAMED_MAX_SCALE);
  });

  test("anchors stay inside the space between header and buttons", () => {
    const safe = { x: 12, y: 60, width: 351, height: 500 };
    const size = { width: 200, height: 50 };
    expect(storyAnchor("top-left", safe, size)).toEqual({ x: 12, y: 60 });
    expect(storyAnchor("bottom-right", safe, size)).toEqual({ x: 163, y: 510 });
    expect(storyAnchor("top", safe, size).x).toBeCloseTo(87.5);
  });
});

test("a read page is remembered for its run only", () => {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
  rememberStoryPagesSeen("run-a", ["museum"], storage);
  rememberStoryPagesSeen("run-a", ["alarm"], storage);
  expect([...storyPagesSeen("run-a", storage)]).toEqual(["museum", "alarm"]);
  expect(storyPagesSeen("run-b", storage).size).toBe(0);
});

test("a store that will not write still keeps the page read", () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
  };
  rememberStoryPagesSeen("run-full", ["museum"], storage);
  expect([...storyPagesSeen("run-full", storage)]).toEqual(["museum"]);
});

describe("a picture that will not load", () => {
  const [a, b] = [{ key: "a" }, { key: "b" }];
  const after = (beats: readonly { key: string }[], current: number, key: string) =>
    storyAfterFailure(beats, current, (beat) => beat.key === key);

  test("ends the story when the page on screen fails and nothing follows it", () => {
    expect(after([a, b], 1, "b")).toEqual({ beats: [a], current: 0, over: true });
  });

  test("leaves the reader on their page when another fails, later or earlier", () => {
    expect(after([a, b], 0, "b")).toEqual({ beats: [a], current: 0, over: false });
    const earlier = after([a, b], 1, "a");
    expect(earlier).toEqual({ beats: [b], current: 0, over: false });
    expect(earlier.beats[earlier.current]).toBe(b);
  });

  test("goes on to the next page when the one on screen fails", () => {
    expect(after([a, b], 0, "a")).toEqual({ beats: [b], current: 0, over: false });
  });

  test("ends the story when its only page fails", () => {
    expect(after([a], 0, "a")).toEqual({ beats: [], current: 0, over: true });
  });
});
