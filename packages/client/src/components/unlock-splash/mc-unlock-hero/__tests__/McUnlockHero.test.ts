// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../../campaign/test-support.js";
import type { UnlockHeroModel } from "../../unlock-splash.types.js";
import type { McUnlockHero } from "../McUnlockHero.js";
import "../mc-unlock-hero.js";

afterEach(() => document.body.replaceChildren());

const open: UnlockHeroModel = { key: "bishop", cardId: "28001a", name: "Bishop", picture: null, open: true, hint: "" };
const locked: UnlockHeroModel = {
  key: "iceman",
  cardId: "",
  name: "Iceman",
  picture: null,
  open: false,
  hint: "Beat Unus",
};

describe("mc-unlock-hero", () => {
  it("shows an open hero in colour with its name, no padlock, and the card hover on its picture", async () => {
    const el = await mount<McUnlockHero>("mc-unlock-hero", { hero: open });
    expect(wordsOf(el)).toBe("Bishop");
    expect(el.hasAttribute("locked")).toBe(false);
    expect(find(el, ".lock")).toBeNull();
    expect(find(el, "mc-picture-tile")?.getAttribute("card-id")).toBe("28001a");
  });

  it("shows a locked hero as a silhouette with a padlock and the hint under the name, and no card hover", async () => {
    const el = await mount<McUnlockHero>("mc-unlock-hero", { hero: locked });
    expect(el.hasAttribute("locked")).toBe(true);
    expect(find(el, ".lock")).not.toBeNull();
    expect(wordsOf(el)).toBe("Iceman Beat Unus");
    expect(find(el, "mc-picture-tile")?.getAttribute("card-id")).toBe("");
  });

  it("draws nothing without a hero", async () => {
    const el = await mount<McUnlockHero>("mc-unlock-hero");
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});
