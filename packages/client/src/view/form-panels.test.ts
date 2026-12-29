import { expect, test } from "vitest";
import type { LegalAction } from "@mc/engine";
import { cardId } from "@mc/content";
import { setPackArtResolver } from "../art/art-source.js";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import type { FormSource } from "./change-form-choice.js";
import { formEntries, formSources } from "./change-form-choice.js";
import { formPanels } from "./form-panels.js";

type To = "alterEgo" | { readonly heroForm: number };

/** The hero's game on the first turn, and the form changes the engine offers. */
async function firstTurn(starterDeckId: string) {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({ scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId }], seed: 1 });
  for (let step = 0; step < 10 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const game = store.state.game!;
  const offered = formSources(game, formEntries(store.state.legal?.actions), POOL_DEPS);
  return { game, offered };
}

/** What `formPanels` makes of the changes to `to`, or of those offered. */
async function panelsOf(starterDeckId: string, to?: readonly To[], lang: "en" | "es" = "en") {
  const { game, offered } = await firstTurn(starterDeckId);
  const { example } = offered[0]!.entry;
  const sources = to?.map((goal): FormSource => ({
    label: "",
    entry: { action: { kind: "changeForm", to: goal }, example } as LegalAction,
  }));
  const panels = formPanels(game, sources ?? offered, lang)!;
  return panels.map(({ name, size, stats, handSize, face }) => ({
    name,
    size,
    stats: stats.map(({ stat, value, star }) => `${stat} ${value}${star ? "*" : ""}`).join(),
    handSize,
    face: "index" in face ? face.index : face.kind,
  }));
}

test("Ant-Man's two hero forms are told apart by size, small first, with their printed numbers", async () => {
  expect(await panelsOf("ant-leadership")).toEqual([
    { name: "Tiny", size: "tiny", stats: "thw 2,atk 1,def 2", handSize: 5, face: "hero" },
    { name: "Giant", size: "giant", stats: "thw 1,atk 3,def 3", handSize: 4, face: 1 },
  ]);
});

test("the way back is named for the alter-ego and shows its recovery", async () => {
  expect(await panelsOf("ant-leadership", [{ heroForm: 1 }, "alterEgo"])).toEqual([
    { name: "Scott Lang", size: "plain", stats: "rec 3", handSize: 6, face: "alterEgo" },
    { name: "Giant", size: "giant", stats: "thw 1,atk 3,def 3", handSize: 4, face: 1 },
  ]);
});

test("Wasp's Giant form shows the stars printed by its numbers", async () => {
  expect((await panelsOf("wsp-aggression"))[1]).toMatchObject({ name: "Giant", stats: "thw 2*,atk 2*,def 3" });
});

test("forms with names of their own keep them", async () => {
  expect((await panelsOf("angel-protection")).map(({ name }) => name)).toEqual(["Angel", "Archangel"]);
});

test("in Spanish the sizes are the words the Spanish cards use", async () => {
  expect((await panelsOf("ant-leadership", undefined, "es")).map(({ name }) => name)).toEqual(["Diminuto", "Gigante"]);
});

test("a seat playing another printing of the hero sees that printing's faces", async () => {
  const { game, offered } = await firstTurn("ant-leadership");
  const players = game.players.map((seat) => ({ ...seat, identityPrinting: cardId("x.t.1g") }));
  const [tiny, giant] = formPanels({ ...game, players }, offered)!;
  expect([tiny!.face, giant!.face]).toEqual([
    { kind: "hero", printing: "x.t.1g" },
    { kind: "heroForm", index: 1 },
  ]);
});

test("a pack's hero forms share one picture, whichever of them are offered, and its alter-ego has its own", async () => {
  const { game } = await firstTurn("ant-leadership");
  const { cardId: id } = game.instances[game.players[0]!.identity.instanceId]!;
  const pack = { ...game, cardPool: { ...game.cardPool, [id]: { ...game.cardPool[id]!, id: cardId("x.t.1a") } } };
  const { playerId } = game.players[0]!;
  const sources = (["alterEgo", { heroForm: 1 }] as const).map(
    (to) =>
      ({ label: "", entry: { action: { kind: "changeForm", to }, example: { playerId } } }) as unknown as FormSource,
  );
  setPackArtResolver((code) => ({ key: code, url: code }));
  try {
    expect(formPanels(pack, sources)!.map((form) => form.ownPicture)).toEqual([true, false]);
  } finally {
    setPackArtResolver(() => null);
  }
  expect(formPanels(game, sources)!.map((form) => form.ownPicture)).toEqual([true, true]);
});

test("a change that names no face is left to the plain buttons", async () => {
  const { game } = await firstTurn("ant-leadership");
  const entry = { action: { kind: "changeForm" }, example: {} } as LegalAction;
  expect(formPanels(game, [{ label: "Change form", entry }])).toBeNull();
});
