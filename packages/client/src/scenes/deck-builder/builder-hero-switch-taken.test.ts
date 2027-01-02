/**
 * Saving a hero switch the campaign no longer allows (review of the hero-switch work): another seat already switched to
 * (or plays) the same hero, so the engine would refuse the switch (RRG 1.8 "Unique Icon", p. 45). The builder says so in
 * the player's language, is not left busy, and asks the service for nothing; nothing is thrown.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { ScreenHost } from "../../services/screen-host.js";
import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { t } from "../../i18n/translate.js";
import type { BuilderHost } from "./builder-host.js";
import { BuilderState } from "./builder-state.js";

const h = vi.hoisted(() => ({ switched: 0, unreadable: false }));
const record = {
  id: "run-1",
  seats: [
    { seatNumber: 1, identityCardId: "old-hero", heroSwitchOffers: [{ identityCardId: "namor" }] },
    { seatNumber: 2, identityCardId: "namor" },
  ],
};
vi.mock("../../session.js", () => ({
  deckStorage: () => ({}),
  campaignService: () => ({
    load: async () => {
      if (h.unreadable) throw new Error("IndexedDB said no");
      return record;
    },
    switchSeatHero: async () => void h.switched++,
  }),
}));
vi.mock("../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));

const { saveDeck, toggleReward } = await import("./builder-flows.js");

const deck = { id: "deck-1", name: "Namor", identityCardId: "namor", cards: [], source: { kind: "custom" } };

function hostOf(): BuilderHost {
  const state = new BuilderState();
  state.deck = deck as unknown as Deck;
  state.campaign = {
    runId: "run-1",
    seatNumber: 1,
    switchTo: "namor",
    grants: [],
    returnTo: { key: "campaignDossier", data: {} },
  } as never;
  const screen = { alive: () => true, leave: () => undefined } as unknown as ScreenHost;
  return { state, screen, compose: () => undefined } as unknown as BuilderHost;
}

test("a run that cannot be read refuses a Save and a reward in words, and leaves neither busy", async () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  h.unreadable = true;
  for (const press of [saveDeck, (host: BuilderHost) => toggleReward(host, "reward" as never, true)]) {
    const host = hostOf();
    await press(host);
    expect(host.state).toMatchObject({ busy: false, status: t("deckBuilder.saveFailed") });
  }
  h.unreadable = false;
  errors.mockRestore();
});

describe("a hero switch another seat already took", () => {
  afterEach(useEnglish);

  test("is refused with a message, not busy, and the service is never asked", async () => {
    const host = hostOf();
    await saveDeck(host);
    expect(host.state.busy).toBe(false);
    expect(host.state.status).toBe(
      "Another player in this campaign already plays namor, so this switch can't be made.",
    );
    expect(h.switched).toBe(0);
  });

  test("in Spanish", async () => {
    useSpanish();
    const host = hostOf();
    await saveDeck(host);
    expect(host.state.status).toBe(
      "Otro jugador de esta campaña ya juega con namor, así que este cambio no se puede hacer.",
    );
  });
});
