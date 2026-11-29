import { describe, expect, it, vi } from "vitest";
import type { Deck } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { preconDecks } from "../../view/deck-list-model.js";
import { ConflictAnswers, type NameConflictSheetData } from "./conflict-answers.js";

const precon = (id: string): Deck => preconDecks(POOL_VERSION).find((d) => (d.id as string) === `precon:${id}`)!;

/** Thor and Valkyrie, with the same-name table option on: Valkyrie's bare-named ally clashes in Thor's deck. */
const data = (over: Partial<NameConflictSheetData> = {}): NameConflictSheetData => ({
  from: "Seats",
  decks: [precon("valkyrie-aggression"), precon("thor-aggression")],
  swaps: [],
  kept: [],
  tableRules: { sameNameHeroAllyConflict: true },
  continueLabel: "Play",
  onChange: () => undefined,
  onContinue: () => undefined,
  ...over,
});

describe("ConflictAnswers", () => {
  it("lists the clashes, none answered, with no picker open and Continue's word as given", () => {
    const answers = new ConflictAnswers(data());
    expect(answers.entries.length).toBeGreaterThan(0);
    expect(answers.picker).toBeNull();
    expect(answers.allAnswered()).toBe(false);
    expect(answers.entries.every((entry) => answers.statusOf(entry) === "pending")).toBe(true);
    expect(answers.continueLabel).toBe("Play");
  });

  it("keeps a card as a resource and hands every answer back", () => {
    const onChange = vi.fn();
    const answers = new ConflictAnswers(data({ onChange }));
    const entry = answers.entries[0]!;
    answers.keep(entry);
    expect(answers.statusOf(entry)).toBe("kept");
    expect(onChange).toHaveBeenLastCalledWith([], [{ deckId: entry.conflict.deckId, cardId: entry.conflict.cardId }]);
  });

  it("opens the picker on the recommended candidate, replaces with it, and a later Keep undoes the swap", () => {
    const onChange = vi.fn();
    const answers = new ConflictAnswers(data({ onChange }));
    const entry = answers.entries.find((candidate) => answers.canReplace(candidate))!;
    answers.openPicker(entry);
    const picker = answers.picker!;
    expect(picker.candidates.length).toBeGreaterThan(0);
    expect(picker.selected).toBe(picker.candidates[0]!.card.id);
    expect(answers.select(picker.selected as string)).toBe(false);
    answers.confirm();
    expect(answers.picker).toBeNull();
    expect(answers.statusOf(entry)).toBe("replaced");
    expect(answers.replacementNameOf(entry)).toBe(picker.candidates[0]!.card.name);
    expect(onChange.mock.lastCall![0]).toEqual([
      { deckId: entry.conflict.deckId, from: entry.conflict.cardId, to: picker.selected },
    ]);
    answers.keep(entry);
    expect(answers.statusOf(entry)).toBe("kept");
    expect(onChange.mock.lastCall![0]).toEqual([]);
  });

  it("selects another candidate in the open picker", () => {
    const answers = new ConflictAnswers(data());
    const entry = answers.entries.find((candidate) => answers.canReplace(candidate))!;
    answers.openPicker(entry);
    const other = answers.picker!.candidates[1]?.card.id as string | undefined;
    if (other === undefined) return;
    expect(answers.select(other)).toBe(true);
    expect(answers.picker!.selected).toBe(other);
  });
});
