/**
 * The pay step's overpaying line (issue #1827): the card's printed sentence in the card language, unmet and then met,
 * met only by what the card reads. Real cards, and a real Wonder Man game for Ionic Blast (58004, "for each [energy]
 * resource you overpaid").
 */
import { WAVE10_DEPS } from "@mc/cards";
import {
  cardOf,
  type GameState,
  type InstanceId,
  type PaymentSource,
  type PlayerId,
  type ResourcePool,
} from "@mc/engine";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { POOL_CARDS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardText } from "./card-text.js";
import { wastedPayHint } from "./guide-hints.js";
import { heroPackGame, HERO_PACK_POOL } from "./hero-pack-fixture.js";
import { overpayHint, overpaySentence } from "./overpay-hint.js";
import { beginPayment, paymentView, togglePayment } from "./payment-model.js";

const card = (id: string) => [...POOL_CARDS, ...HERO_PACK_POOL].find((c) => (c.id as string) === id)!;

beforeAll(async () => {
  await loadCardText("es");
});
afterEach(useEnglish);

describe("what the card says about overpaying", () => {
  const english: Readonly<Record<string, string>> = {
    "12011":
      "When Ant-Man enters play, place 1 pym counter on him (to a maximum of 4) for each resource you overpaid for " +
      "Ant-Man's cost.",
    "58005": "If you overpaid for this card with an energy resource, stun that enemy.",
    "58012": "If you overpaid for Firebird, put 1 rebirth counter on her.",
    "58018": "Remove 2 threat from each chosen scheme (3 threat instead if you overpaid for this card).",
  };

  test.each(Object.entries(english))("%s in English", (id, sentence) => {
    expect(overpayHint(card(id), ["total"], null, "en")).toEqual({
      text: `Overpay: ${sentence}`,
      short: "Overpaying does something: see the card",
      met: false,
    });
  });

  test.each(["12011", "13012", "58003", "58004", "58005", "58012", "58018"])("%s in Spanish", (id) => {
    useSpanish();
    const { text } = overpayHint(card(id), ["total"], null, "es");
    expect(text).toMatch(/^Pagar de más: .*pag\S* de más/i);
    expect(text).not.toMatch(/\[|Acción|Interrupción/);
  });

  test("unmet has a few words for a narrow box, in both languages", () => {
    const short = () => overpayHint(card("12011"), ["total"], null, "en").short;
    expect(short()).toBe("Overpaying does something: see the card");
    useSpanish();
    expect(short()).toBe("Pagar de más hace algo: mira la carta");
  });

  test("met is said in words and a check mark, not by color alone", () => {
    expect(overpayHint(card("58012"), ["total"], [{ kind: "total", count: 1 }], "en")).toEqual({
      text: "✓ Overpaid by 1: If you overpaid for Firebird, put 1 rebirth counter on her.",
      short: "✓ Overpaid by 1",
      amounts: [{ kind: "total", count: 1 }],
      met: true,
    });
  });

  test("a card that reads one type counts that type and names it, in both languages", () => {
    const met = [{ kind: "energy" as const, count: 1 }];
    expect(overpayHint(card("58004"), ["energy"], met, "en").text).toMatch(/^✓ Overpaid by 1 energy: Deal 2 /);
    useSpanish();
    expect(overpayHint(card("58004"), ["energy"], met, "es").text).toMatch(/^✓ Pagado de más: 1 de energía\. /);
  });

  test("a card with no text in the card language shows its English sentence", () => {
    // A mod's card: its words are in no text pack.
    const words = "If you overpaid for Fireball, draw 1 card.";
    const mod = { ...card("58012"), text: { printed: words, current: words } } as ReturnType<typeof card>;
    useSpanish();
    expect(overpayHint(mod, ["total"], null, "es").text).toBe(`Pagar de más: ${words}`);
  });

  test("a run of one resource icon is a count, in both languages", () => {
    expect(overpayHint(card("58004"), ["energy"], null, "en").text).toContain("(to a maximum of 3 energy)");
    useSpanish();
    expect(overpayHint(card("58004"), ["energy"], null, "es").text).toContain("(hasta un máximo de 3 de energía)");
  });

  test("a card whose text doesn't say names the type it reads", () => {
    const silent = card("01002");
    expect(overpayHint(silent, ["energy"], null, "en").text).toBe(
      "Overpaying with energy does something for this card.",
    );
    expect(overpayHint(silent, ["total"], null, "en").text).toBe("Overpaying does something for this card.");
    useSpanish();
    expect(overpayHint(silent, ["energy"], null, "es").text).toBe(
      "Pagar de más con un recurso de energía hace algo en esta carta.",
    );
  });

  test("a sentence that only mentions paying is not one about overpaying", () => {
    expect(overpaySentence("If you paid for this card using a [mental] resource, draw 1 card.", "en")).toBeNull();
    expect(
      overpaySentence("Si has pagado el coste de esta carta usando un recurso [energy], roba 1.", "es"),
    ).toBeNull();
  });
});

const total = (p: ResourcePool) => p.physical + p.mental + p.energy + p.wild;
const ONE_ENERGY: ResourcePool = { physical: 0, mental: 0, energy: 1, wild: 0 };

describe("the payment step for Ionic Blast", () => {
  let state: GameState;
  let me: PlayerId;
  let blast: InstanceId;

  beforeAll(() => {
    const game = heroPackGame("wonderMan");
    const seat = game.players[0]!;
    me = seat.playerId;
    const all = [...seat.hand, ...seat.deck];
    blast = all.find((id) => cardOf(game, id)?.id === "58004")!;
    const hand = [blast, ...all.filter((id) => id !== blast)];
    // The whole deck in hand, so every kind of resource is there to spend; Ionic Blast is a hero's attack.
    state = {
      ...game,
      players: game.players.map((p) => ({ ...p, hand, deck: [], identity: { ...p.identity, form: "hero" } })),
    };
  }, 120_000);

  const begin = () => beginPayment(state, me, { kind: "playCard", instanceId: blast }, null, WAVE10_DEPS);

  test("only what the card reads is no waste: the rest of an overpayment still warns", () => {
    const start = begin()!;
    const cost = (cardOf(state, blast) as { cost: number }).cost;
    const single = (type: "energy" | "physical" | "mental") =>
      start.query.sources.filter(
        (s) => s.kind === "handCard" && s.instanceId !== blast && s.pool[type] === 1 && total(s.pool) === 1,
      );
    const other = [...single("physical"), ...single("mental")];
    const view = (ids: readonly { optionId: string }[]) =>
      paymentView(
        state,
        me,
        ids.reduce((payment, s) => togglePayment(payment, s.optionId), { ...start, picked: [] as readonly string[] }),
        "x",
        WAVE10_DEPS,
      );
    const warned = (seen: ReturnType<typeof view>) => wastedPayHint(state, WAVE10_DEPS, me, seen);

    const useful = view([...other.slice(0, cost), single("energy")[0]!]);
    expect(warned(useful)).toBeNull();
    const mixed = view([...other.slice(0, cost + 2), single("energy")[0]!]);
    expect(warned(mixed)?.facts).toMatchObject({ required: cost, overpay: 2 });
    // Mr. Hollywood's energy is there to overpay; a spare physical resource beside it is still wasted.
    const held = view(other.slice(0, cost + 1));
    const hollywood = { ...held.spent.values().next().value!, overpayOnly: true, pool: ONE_ENERGY } as PaymentSource;
    const beside = {
      ...held,
      paid: held.paid + 1,
      overpaid: held.overpaid + 1,
      spent: new Map(held.spent).set("hollywood", hollywood),
      overpayHint: overpayHint(card("58004"), ["energy"], [{ kind: "energy", count: 1 }], "en"),
    };
    expect(warned(beside)?.facts).toMatchObject({ overpay: 1 });
  });

  test("says it from the start, and only an overpaid energy resource meets it", () => {
    const start = begin()!;
    const view = (payment: typeof start) => paymentView(state, me, payment, "x", WAVE10_DEPS);
    const cost = (cardOf(state, blast) as { cost: number }).cost;
    const sources = start.query.sources.filter((s) => s.kind === "handCard" && s.instanceId !== blast);
    const single = (type: "energy" | "mental" | "physical") =>
      sources.filter((s) => s.pool[type] === 1 && Object.values(s.pool).reduce((a, b) => a + b, 0) === 1);
    const other = [...single("physical"), ...single("mental")];
    const energy = single("energy");
    expect(other.length).toBeGreaterThan(cost);
    expect(energy.length).toBeGreaterThan(0);
    const pick = (ids: readonly { optionId: string }[]) =>
      ids.reduce((payment, s) => togglePayment(payment, s.optionId), { ...start, picked: [] as readonly string[] });

    expect(view(pick([])).overpayHint).toMatchObject({ met: false });
    expect(view(pick([])).overpayHint!.text).toContain("for each energy resource you overpaid");
    expect(view(pick(other.slice(0, cost))).overpayHint?.met).toBe(false);
    const overByOther = view(pick(other.slice(0, cost + 1)));
    expect(overByOther.overpaid).toBe(1);
    expect(overByOther.overpayHint?.met).toBe(false);
    expect(overByOther.overpaidNote).toBe("Overpaid by 1");
    const overByEnergy = view(pick([...other.slice(0, cost), energy[0]!]));
    expect(overByEnergy.overpayHint).toMatchObject({ met: true });
    expect(overByEnergy.overpayHint!.text).toMatch(/^✓ Overpaid by 1 energy: Deal 2 additional damage/);
    expect(overByEnergy.overpaidNote).toBeNull();
    // 3 past the cost, 2 of them physical: the card reads only the energy one.
    const mixed = view(pick([...other.slice(0, cost + 2), energy[0]!]));
    expect(mixed.overpaid).toBe(3);
    expect(mixed.overpayHint!.text).toMatch(/^✓ Overpaid by 1 energy: /);
    // The line counts less than was overpaid, so the whole count stays beside it; the same count is said once.
    expect(mixed.overpaidNote).toBe("Overpaid by 3");
  });
});
