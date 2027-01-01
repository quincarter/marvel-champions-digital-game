import { afterEach, expect, it, vi } from "vitest";
import crisis from "../../../../content-packs/sample-scenario/campaigns/sample-scenario-crisis.json";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { Extras, NO_EXTRAS_PROGRESS, packWinKey, unlockHint } from "./extras.js";
import { openExtrasOf } from "../view/extras-news.js";
import { packArtEntriesOf } from "./pack-extras.js";

const h = vi.hoisted(() => ({ lang: "en", read: true, asked: 0 }));
vi.mock("../art/pack-art.js", async (original) => ({
  ...(await original<object>()),
  packFileArt: (pack: string, file: string) => {
    h.asked++;
    return h.read ? { key: file, url: `${pack}:${file}` } : null;
  },
}));
vi.mock("../art/art-source.js", async (original) => ({ ...(await original<object>()), artLanguageNow: () => h.lang }));
afterEach(() => Object.assign(h, { lang: "en", read: true, asked: 0 }));

const extras = [
  {
    file: "art/a.webp",
    title: "The Clock",
    credit: "An Artist",
    at: { after: 1 },
    translations: { es: { title: "El reloj" } },
  },
  { file: "art/b.webp", title: "The End", at: { end: true } },
];
const pack = {
  id: "sample-scenario",
  name: "Sample",
  version: "1.0.0",
  campaigns: [{ ...crisis, art: { extras } }],
} as unknown as PackRuntime;

it("opens each picture with the win it names, and says which while locked", () => {
  const [clock, end] = packArtEntriesOf([pack]);
  expect(unlockHint(clock!.unlock)).toBe(`Win issue #1 of ${crisis.name}`);
  expect(unlockHint(end!.unlock)).toContain(crisis.name);
  const openWith = (progress: object): boolean[] => {
    const shelf = new Extras({ ...NO_EXTRAS_PROGRESS, ...progress });
    return [clock!, end!].map((entry) => shelf.isOpen(entry.unlock));
  };
  expect(openWith({})).toEqual([false, false]);
  const first = crisis.definition.graph.nodes[0]!.id;
  expect(openWith({ packIssuesWon: [packWinKey(pack.id, crisis.id, first)] })).toEqual([true, false]);
  // A campaign won opens them all: its last issue may never be marked won.
  expect(openWith({ packCampaignsWon: [packWinKey(pack.id, crisis.id)] })).toEqual([true, true]);
  // Another pack's campaign of the same id opens nothing.
  expect(openWith({ packCampaignsWon: [packWinKey("other", crisis.id)] })).toEqual([false, false]);
});

it("shows the picture with its credit, in the player's language", () => {
  const [clock] = packArtEntriesOf([pack]);
  expect(clock).toMatchObject({ title: "The Clock", subtitle: crisis.name, content: { lines: ["An Artist"] } });
  expect(clock!.thumb?.url).toBe("sample-scenario:art/a.webp");
  h.lang = "es";
  expect(packArtEntriesOf([pack]).map((entry) => entry.title)).toEqual(["El reloj", "The End"]);
});

it("is listed before its picture has been read, and the check for new extras reads none", () => {
  h.read = false;
  const entries = packArtEntriesOf([pack]);
  const everything = new Extras(NO_EXTRAS_PROGRESS, { everything: true });
  expect([...openExtrasOf(everything, entries).values()].map((item) => item.title)).toEqual(["The Clock", "The End"]);
  expect(h.asked).toBe(0);
  const content = entries[0]!.content;
  const slide = content.kind === "gallery" ? content.slides[0]! : undefined;
  expect(slide?.picture).toBeNull();
  h.read = true;
  expect(slide?.picture?.url).toBe("sample-scenario:art/a.webp");
});
