/** The installed app reads its downloaded card languages after the session is made: the V2 wording has to follow. */
import { afterAll, expect, test, vi } from "vitest";
import { artLanguageNow, refreshArtLanguage } from "./art/art-source.js";
import { setInstalledCardLanguages } from "./art/card-language.js";
import { v2TextReady } from "./art/v2-text.js";
import { appSession } from "./session.js";

vi.hoisted(() => {
  const stored = new Map([["mc-settings", JSON.stringify({ version: 1, cardLanguage: "es", coreArt: "v2" })]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
});
vi.mock("./engine/create-host.js", () => ({ createEngineHost: () => ({ subscribe: () => () => {} }) }));

afterAll(() => setInstalledCardLanguages([]));

test("a Spanish player's V2 wording comes in once their downloaded cards are found", async () => {
  expect(appSession().settings).toMatchObject({ cardLanguage: "es", coreArt: "v2" });
  expect(artLanguageNow()).toBe("en");
  setInstalledCardLanguages(["es"]);
  refreshArtLanguage();
  expect(artLanguageNow()).toBe("es");
  await vi.waitFor(() => expect(v2TextReady("es")).toBe(true));
});
