/** A NEW deck starts on the default house rule's printing (issue #1443); an existing deck is never touched. */
import { describe, expect, test, vi } from "vitest";
import { POOL_CARDS } from "../../content/pool.js";
import { identityOptions } from "../../view/deck-builder-model.js";
import type { BuilderHost } from "./builder-host.js";
import { BuilderState } from "./builder-state.js";

const hero = identityOptions(POOL_CARDS).find((c) => c.name === "Spider-Man")!;
const h = vi.hoisted(() => ({ defaults: [] as string[] }));
vi.mock("../../session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../session.js")>()),
  appSession: () => ({ settings: { houseRulesDefault: h.defaults } }),
}));
vi.mock("../../content/pool.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../content/pool.js")>()),
  currentStarterDecks: () => [],
}));
vi.mock("../../packs/pack-registry.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../packs/pack-registry.js")>()),
  loadedPacks: () => [{ id: "rule", printings: [{ id: `x.rule.${hero.id as string}`, identityCardId: hero.id }] }],
}));

const { BuilderActions } = await import("./builder-actions.js");

function begin(): BuilderState {
  const state = new BuilderState();
  const host = {
    state,
    compose: () => undefined,
    resetPool: () => undefined,
    readRecordFacts: () => undefined,
    overlayUp: () => false,
  } as unknown as BuilderHost;
  const actions = new BuilderActions(host);
  actions.handle({ type: "pick-hero", id: hero.id as string } as never);
  if (state.startFor) actions.handle({ type: "start", id: null } as never);
  return state;
}

describe("starting a new deck", () => {
  test("takes the default rule's printing of the hero", () => {
    h.defaults = ["rule"];
    expect(begin().deck?.identityPrinting).toBe(`x.rule.${hero.id as string}`);
  });

  test("takes none when the rule is not a default, and an already-built deck keeps what it has", () => {
    h.defaults = ["rule"];
    const existing = begin().deck!;
    h.defaults = [];
    expect(begin().deck?.identityPrinting).toBeUndefined();
    expect(existing.identityPrinting).toBe(`x.rule.${hero.id as string}`);
  });
});
