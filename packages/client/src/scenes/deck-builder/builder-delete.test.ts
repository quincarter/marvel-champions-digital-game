/**
 * Delete from the builder when storage refuses: the screen is never left busy, the failure is said, nothing is left
 * unhandled, and a second try (asked again first) deletes and leaves. A failure after the player left touches nothing.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { ScreenHost } from "../../services/screen-host.js";
import { t } from "../../i18n/translate.js";
import type { BuilderHost } from "./builder-host.js";
import { BuilderState } from "./builder-state.js";

const h = vi.hoisted(() => ({ removals: [] as { resolve: () => void; reject: (error: unknown) => void }[] }));
vi.mock("../../session.js", () => ({
  deckStorage: () => ({
    remove: () => new Promise<void>((resolve, reject) => h.removals.push({ resolve, reject })),
  }),
  campaignService: () => ({}),
}));

const { deleteDeck } = await import("./builder-flows.js");

const saved = {
  id: "deck-1",
  name: "Mine",
  identityCardId: "hero",
  cards: [],
  source: { kind: "custom" },
} as unknown as Deck;

function hostOf(): { host: BuilderHost; left: string[]; composes: () => number; end: () => void } {
  const state = new BuilderState();
  state.savedDeck = saved;
  state.deck = saved;
  let alive = true;
  let composes = 0;
  const left: string[] = [];
  const screen = { alive: () => alive, leave: (key: string) => void left.push(key) } as unknown as ScreenHost;
  const host = {
    state,
    screen,
    compose: () => void composes++,
  } as unknown as BuilderHost;
  return { host, left, composes: () => composes, end: () => void (alive = false) };
}

describe("deleteDeck when storage refuses", () => {
  let errors: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    h.removals.length = 0;
    errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => errors.mockRestore());

  test("a rejected delete clears busy and says so; a retry, asked again, deletes and leaves", async () => {
    const { host, left, composes } = hostOf();
    const { state } = host;
    await deleteDeck(host);
    const failed = deleteDeck(host);
    expect(state.busy).toBe(true);
    h.removals[0]!.reject(new Error("IndexedDB said no"));
    await expect(failed).resolves.toBeUndefined();
    expect(state.busy).toBe(false);
    expect(state.status).toBe(t("deckBuilder.deleteFailed"));
    expect(state.deleteArmed).toBe(false);
    expect(left).toEqual([]);
    const drawn = composes();

    // The retry asks first again, then removes and goes back to Decks.
    await deleteDeck(host);
    expect(state.deleteArmed).toBe(true);
    expect(composes()).toBeGreaterThan(drawn);
    const retry = deleteDeck(host);
    expect(h.removals).toHaveLength(2);
    h.removals[1]!.resolve();
    await retry;
    expect(state.busy).toBe(false);
    expect(left).toEqual(["Decks"]);
  });

  test("a delete that fails after the player left neither redraws nor leaves", async () => {
    const { host, left, composes, end } = hostOf();
    await deleteDeck(host);
    const failed = deleteDeck(host);
    end();
    const drawn = composes();
    h.removals[0]!.reject(new Error("IndexedDB said no"));
    await failed;
    expect(composes()).toBe(drawn);
    expect(left).toEqual([]);
    expect(host.state.busy).toBe(false);
  });
});
