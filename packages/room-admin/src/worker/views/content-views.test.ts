import type { AdminSettings, AdminStoreMod } from "../../api/admin-api.types.js";
import { textOf } from "../../i18n/index.js";
import { formatOf } from "../format.js";
import { contentView } from "./content-views.js";

const en = formatOf("en", textOf("en"));
const mod = (id: string, name: string, creator = "Ava", needs: string[] = []): AdminStoreMod => ({
  id,
  name,
  creator,
  needs,
});
const STORE = [
  mod("nino", "El Niño"),
  mod("wasp-pack", "Wasp", "Zoë"),
  mod("x-men", "X-Men"),
  mod("cap", "Captain Marvel"),
];
const rules = (over: Partial<AdminSettings> = {}) =>
  ({ welcome: "Hi", modRule: "chosen", chosenMods: [], ...over }) as unknown as AdminSettings;
const mods = (over: Partial<AdminSettings>, store: Parameters<typeof contentView>[1] = STORE, query = "") =>
  contentView(rules(over), store, query, en).players.mods!;
const ids = (rows: readonly { id: string }[]) => rows.map(({ id }) => id);

describe("the Content page's mods", () => {
  it("are only listed while the rule is the owner's list", () => {
    expect(contentView(rules({ modRule: "any" }), STORE, "", en).players).toEqual({
      welcome: "Hi",
      rule: "any",
      mods: null,
    });
    expect(contentView(rules({ modRule: "none", chosenMods: ["nino"] }), STORE, "", en).players.mods).toBeNull();
  });

  it("shows the list with the store's names, and one it doesn't have by its ID", () => {
    expect(mods({ chosenMods: ["wasp-pack", "my-own"] }).chosen).toEqual([
      { id: "wasp-pack", name: "Wasp", detail: "By Zoë · wasp-pack" },
      { id: "my-own", name: "my-own", detail: en.text.content.mods.byId },
    ]);
    // A store that was not read can't say a mod is not in it.
    expect(mods({ chosenMods: ["wasp-pack"] }, "away").chosen).toEqual([
      { id: "wasp-pack", name: "wasp-pack", detail: "" },
    ]);
  });

  it("offers what is not on the list, found by name, maker or ID, without accents and with a slip", () => {
    const found = (query: string) => ids(mods({ chosenMods: ["x-men", "cap"] }, STORE, query).search.found);
    expect(found("")).toEqual(["nino", "wasp-pack"]);
    expect(found("El nino!")).toEqual(["nino"]);
    expect(mods({}, STORE, "captan").search.found[0]?.id).toBe("cap");
    expect(found("zoe")[0]).toBe("wasp-pack");
  });

  it("adds a mod by its exact ID when the store has none like it, or can't be read, and never a wrong one", () => {
    const { search } = mods({}, STORE, " qqqq-zzzz ");
    expect(search).toMatchObject({ found: [{ id: "qqqq-zzzz" }], note: "" });
    expect(mods({}, "away", "my-own").search).toMatchObject({
      found: [{ id: "my-own" }],
      note: en.text.content.mods.away,
    });
    expect(mods({}, STORE, "qqqq_zzzz!").search).toMatchObject({ found: [], note: en.text.content.mods.none });
    // One of the store's that is only like it comes first, and is never offered twice.
    expect(ids(mods({}, STORE, "wasp-pack-2").search.found).at(-1)).toBe("wasp-pack-2");
    expect(ids(mods({}, STORE, "wasp-pack").search.found)).toEqual(["wasp-pack"]);
    expect(mods({ chosenMods: ["my-own"] }, "away", "my-own").search.found).toEqual([]);
  });

  it("says what the list leaves out, that the store is being read, and that nothing is left", () => {
    const many = Array.from({ length: 8 }, (_, i) => mod(`m-${i}`, `Mod ${i}`));
    expect(mods({}, many).search.found).toHaveLength(6);
    expect(mods({}, many).search.note).toContain("2 more mods");
    expect(mods({}, null).search.note).toBe(en.text.content.mods.loading);
    expect(mods({ chosenMods: ids(STORE) }).search.note).toBe(en.text.content.mods.all);
    expect(mods({ chosenMods: ["my-own"] }, STORE, "my-own").search.note, "just added by its id").toBe("");
  });

  it("names the mods a mod needs: what adding it brings, and what its list still lacks", () => {
    const store = [mod("saga", "Saga", "Ava", ["foe", "cards"]), mod("foe", "Foe"), mod("cards", "Saga cards")];
    const detail = (chosen: string[]) => {
      const { chosen: listed, search } = mods({ chosenMods: chosen }, store);
      return [...listed, ...search.found].find(({ id }) => id === "saga")!.detail;
    };
    expect(detail([])).toBe("By Ava · saga · Adds the 2 mods it needs too");
    expect(detail(["foe"])).toBe("By Ava · saga · Adds Saga cards too, which it needs");
    expect(detail(["saga", "foe"])).toBe("By Ava · saga · Needs mods that aren't on your list: Saga cards");
    expect(detail(["saga", "foe", "cards"])).toBe("By Ava · saga");
  });
});
