import { expect, test } from "vitest";
import type { LegalAction } from "@mc/engine";
import { cardId } from "@mc/content";
import { setPackArtResolver } from "../art/art-source.js";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { playToFormTurn, type FormDeckHero } from "../store/dev-form-decks-game.js";
import { codeOf, nextTurn } from "../store/dev-game-steps.js";
import { SessionStore } from "../store/session-store.js";
import type { FormSource } from "./change-form-choice.js";
import { formEntries, formSources } from "./change-form-choice.js";
import { askedForms, asksWhichForm, formPanels } from "./form-panels.js";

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

test("a pack's further hero form has the picture filed under the next letter", async () => {
  const { game } = await firstTurn("ant-leadership");
  const { cardId: id } = game.instances[game.players[0]!.identity.instanceId]!;
  const pack = { ...game, cardPool: { ...game.cardPool, [id]: { ...game.cardPool[id]!, id: cardId("x.t.1a") } } };
  const { playerId } = game.players[0]!;
  const sources = [0, 1].map(
    (heroForm) =>
      ({
        label: "",
        entry: { action: { kind: "changeForm", to: { heroForm } }, example: { playerId } },
      }) as unknown as FormSource,
  );
  setPackArtResolver((code) => (["x.t.1a", "x.t.1b", "x.t.1c"].includes(code) ? { key: code, url: code } : null));
  try {
    expect(formPanels(pack, sources)!.map((form) => form.ownPicture)).toEqual([true, true]);
  } finally {
    setPackArtResolver(() => null);
  }
});

test("a pack's hero forms with one picture between them share it, whichever of them are offered, and its alter-ego has its own", async () => {
  const { game } = await firstTurn("ant-leadership");
  const { cardId: id } = game.instances[game.players[0]!.identity.instanceId]!;
  const pack = { ...game, cardPool: { ...game.cardPool, [id]: { ...game.cardPool[id]!, id: cardId("x.t.1a") } } };
  const { playerId } = game.players[0]!;
  const sources = (["alterEgo", { heroForm: 1 }] as const).map(
    (to) =>
      ({ label: "", entry: { action: { kind: "changeForm", to }, example: { playerId } } }) as unknown as FormSource,
  );
  setPackArtResolver((code) => (code === "x.t.1c" ? null : { key: code, url: code }));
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

/** The decision a hero's game stops on once `act` is done: a flip, or a card played from hand. */
async function askedBy(hero: FormDeckHero, side: "hero" | "alter-ego", hand: string | null) {
  const store = new SessionStore(new LocalEngineHost());
  await playToFormTurn(store, hero, side, hand ? [hand] : []);
  const turn = (await nextTurn(store))!;
  const entry = turn.legal.find(({ action }) =>
    hand
      ? action.kind === "playCard" && codeOf(store.state.game!, action.instanceId) === hand
      : action.kind === "changeForm",
  )!;
  expect(await store.dispatch(entry.example)).toBe(true);
  // A response to the payment (Avian Anatomy) is passed on.
  if (store.state.game!.pendingChoice!.prompt.kind === "chooseTriggers") await store.resolveChoice([]);
  const game = store.state.game!;
  return { game, choice: game.pendingChoice! };
}

const said = (forms: ReturnType<typeof askedForms>) =>
  forms!.map(({ id, name, stats, handSize }) => ({
    id,
    name,
    stats: stats.map(({ stat, value, added }) => `${added ? "+" : ""}${value} ${stat}`).join(),
    handSize,
  }));

test("Spectrum's flip asks which energy form, each with what it adds to her", async () => {
  const { game, choice } = await askedBy("spectrum", "alter-ego", null);
  const forms = askedForms(game, choice, POOL_DEPS);
  expect(said(forms).map(({ id: _, ...form }) => form)).toEqual([
    { name: "Gamma", stats: "+2 atk", handSize: null },
    { name: "Photon", stats: "+2 thw", handSize: null },
    { name: "Pulsar", stats: "+2 def", handSize: null },
  ]);
  expect(forms!.map(({ id }) => id)).toEqual(choice.options.map(({ optionId }) => optionId));
});

test("a card that changes her energy form asks for one of the other two", async () => {
  const { game, choice } = await askedBy("spectrum", "hero", "21010");
  expect(askedForms(game, choice, POOL_DEPS)).toHaveLength(2);
});

test("a card that changes Angel's form asks with the faces he may change to, by the engine's own options", async () => {
  const { game, choice } = await askedBy("angel", "hero", "42005");
  expect(said(askedForms(game, choice, POOL_DEPS))).toEqual([
    { id: "alterEgo", name: "Warren Worthington III", stats: "3 rec", handSize: 6 },
    { id: "1", name: "Archangel", stats: "0 thw,2 atk,3 def", handSize: 5 },
  ]);
});

test("a pick of other cards, or of more than one, is no question of forms", async () => {
  const { game, choice } = await askedBy("spectrum", "alter-ego", null);
  const [first, second] = choice.options;
  const villain = { ...second!, ref: { kind: "card" as const, instanceId: game.villains[0]!.instanceId } };
  expect(asksWhichForm(game, { ...choice, options: [first!, villain] })).toBe(false);
  expect(asksWhichForm(game, { ...choice, maxSelections: 2 })).toBe(false);
  expect(asksWhichForm(game, { ...choice, options: [first!] })).toBe(false);
});
