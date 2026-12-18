/**
 * Decks' paste and MarvelCDB import when the read-back fails after the put went through: the deck shows once, the input
 * clears, success is reported, and a later refresh reconciles. A failed put is still an import error that keeps the input.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { DecksState } from "./decks-state.js";

const h = vi.hoisted(() => ({
  stored: [] as unknown[],
  putError: null as Error | null,
  listError: null as Error | null,
  warnings: [] as string[],
}));
vi.mock("../../session.js", () => ({
  deckStorage: () => ({
    put: async (deck: unknown) => {
      if (h.putError) throw h.putError;
      h.stored.push(deck);
    },
    list: async () => {
      if (h.listError) throw h.listError;
      return [...h.stored];
    },
  }),
}));
vi.mock("../../content/pool.js", () => ({ POOL_VERSION: "test", currentPool: () => ({}) }));
vi.mock("../../platform/marvelcdb-import.js", () => ({
  importedDeckNote: (name: string) => `Imported ${name}`,
  importMarvelCdbDeck: async () => ({ ok: true, deck: { id: "imported", name: "Imported" }, warnings: h.warnings }),
}));
vi.mock("../../view/deck-import-model.js", () => ({
  importFromPasteText: () => ({ ok: true, deck: { id: "imported", name: "Imported" }, warnings: h.warnings }),
}));

const { DecksImport } = await import("./decks-import.js");

function visit() {
  const st = {
    savedDecks: [] as Deck[],
    status: null,
    busy: false,
    pasteText: "Hero\n1x Card",
    marvelcdbText: "12345",
    selectedDeckId: null,
    scrollToDeckId: null,
  } as unknown as DecksState;
  return { st, imports: new DecksImport(st, () => {}) };
}

const ids = (st: DecksState): string[] => st.savedDecks.map((d) => d.id as string);

describe("Decks import when the read-back fails after the put", () => {
  let errors: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    h.stored = [];
    h.putError = null;
    h.listError = null;
    h.warnings = [];
    errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => errors.mockRestore());

  for (const [name, run] of [
    ["paste", (i: InstanceType<typeof DecksImport>) => i.paste()],
    ["MarvelCDB", (i: InstanceType<typeof DecksImport>) => i.marvelcdb()],
  ] as const) {
    test(`${name}: a rejected list after a committed put shows one copy, clears the input and reports success`, async () => {
      const { st, imports } = visit();
      h.listError = new Error("read failed");
      await run(imports);
      expect(h.stored).toHaveLength(1);
      expect(ids(st)).toEqual(["imported"]);
      expect(st.pasteText).toBe("");
      expect(st.marvelcdbText).toBe("");
      expect(st.status?.tone).toBe("success");
      expect(st.selectedDeckId).toBe("imported");
      expect(st.busy).toBe(false);

      // A later refresh reads the one stored copy.
      h.listError = null;
      st.savedDecks = [...(await (await import("../../session.js")).deckStorage().list())] as Deck[];
      expect(ids(st)).toEqual(["imported"]);
    });

    test(`${name}: a failed put is an import error that keeps the input and the list`, async () => {
      const { st, imports } = visit();
      h.putError = new Error("IndexedDB said no");
      await run(imports);
      expect(st.status).toEqual({ text: "IndexedDB said no", tone: "error" });
      expect(st.savedDecks).toEqual([]);
      expect(st.pasteText).not.toBe("");
      expect(st.marvelcdbText).not.toBe("");
      expect(st.busy).toBe(false);
    });

    test(`${name}: the deck saved is handed on once the import is over, and a failed one hands on nothing (#1558)`, async () => {
      const st = visit().st;
      const heard: [string, number, boolean][] = [];
      const imports = new DecksImport(
        st,
        () => {},
        (id, skipped) => heard.push([id, skipped, st.busy]),
      );
      await run(imports);
      expect(heard).toEqual([["imported", 0, false]]);
      h.putError = new Error("IndexedDB said no");
      await run(imports);
      expect(heard).toHaveLength(1);
      // Skipped lines are counted, so Decks can stay to show them before going back.
      h.putError = null;
      h.warnings = ["Line 2 skipped", "Line 3 skipped"];
      await run(imports);
      expect(heard.at(-1)).toEqual(["imported", 2, false]);
    });
  }
});
