import { afterEach, expect, it, vi } from "vitest";
import crisis from "../../../../content-packs/sample-scenario/campaigns/sample-scenario-crisis.json";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { Extras, NO_EXTRAS_PROGRESS, unlockHint } from "./extras.js";
import { packArtEntriesOf } from "./pack-extras.js";

const h = vi.hoisted(() => ({ lang: "en", read: true }));
vi.mock("../art/pack-art.js", async (original) => ({
  ...(await original<object>()),
  packFileArt: (pack: string, file: string) => (h.read ? { key: file, url: `${pack}:${file}` } : null),
}));
vi.mock("../art/art-source.js", async (original) => ({ ...(await original<object>()), artLanguageNow: () => h.lang }));
afterEach(() => Object.assign(h, { lang: "en", read: true }));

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
  expect(openWith({ packIssuesWon: [`${crisis.id}/${first}`] })).toEqual([true, false]);
  expect(openWith({ packCampaignsWon: [crisis.id] })).toEqual([false, true]);
});

it("shows the picture with its credit, in the player's language", () => {
  const [clock] = packArtEntriesOf([pack]);
  expect(clock).toMatchObject({ title: "The Clock", subtitle: crisis.name, content: { lines: ["An Artist"] } });
  expect(clock!.thumb?.url).toBe("sample-scenario:art/a.webp");
  h.lang = "es";
  expect(packArtEntriesOf([pack]).map((entry) => entry.title)).toEqual(["El reloj", "The End"]);
});

it("is listed before its picture has been read", () => {
  h.read = false;
  expect(packArtEntriesOf([pack])[0]).toMatchObject({ thumb: null, content: { slides: [] } });
});
