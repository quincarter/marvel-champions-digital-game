import type { GameState, InstanceId, PlayerId, StackEntry, TriggerEvent } from "@mc/engine";
import { afterEach, describe, expect, it } from "vitest";
import { dealtCaption, dealtReasonWords } from "../view/dealt-pile.js";
import {
  attackLineOf,
  consequenceLinesFrom,
  damageHeadline,
  defendDamageOf,
  hpLineFrom,
  stackRowLabel,
  targetCaptionOf,
} from "../view/defend-choice.js";
import { effectLineOf, triggerHeadlineOf, triggerWhyNowOf } from "../view/trigger-window-context.js";
import { boostCell } from "../view/villain-breakdown.js";
import { villainDecisionTuckLabel } from "../view/villain-decision-dock.js";
import { endOfTurnLine, type EndOfTurnDraws } from "../view/villain-end-of-turn.js";
import { flipLabel } from "../view/villain-phase-reveal.js";
import { fitTileLabel } from "../view/villain-recap-tile.js";
import { decisionTitleOf } from "../view/villain-replay.js";
import { emptyWalkthrough, stepTitleOf, inlineConfirmLabel, windowTitleOf } from "../view/villain-walkthrough.js";
import { useEnglish, useSpanish } from "./test-language.js";

afterEach(useEnglish);

const me = "p1" as PlayerId;
const ally = "p2" as PlayerId;
const id = (value: string): InstanceId => value as InstanceId;
const EMPTY = { stack: [], players: [], instances: {} } as unknown as GameState;
const draws = (cards: readonly (readonly [PlayerId, readonly string[]])[]): EndOfTurnDraws =>
  ({ bySeat: new Map(cards.map(([seat, ids]) => [seat, ids.map(id)])) }) as unknown as EndOfTurnDraws;
const bands = (low: number, high: number): Parameters<typeof damageHeadline>[0] =>
  [{ damageTaken: low }, { damageTaken: high }] as unknown as Parameters<typeof damageHeadline>[0];

describe("the villain phase panel in Spanish", () => {
  it("names the five steps, the windows and the panel's buttons", () => {
    useSpanish();
    expect(emptyWalkthrough(1).steps.map((step) => stepTitleOf(step.kind))).toEqual([
      "Colocar Amenaza",
      "El villano y los esbirros se activan",
      "Repartir cartas de Encuentro",
      "Mostrar cartas de Encuentro",
      "Ceder la ficha de Jugador inicial",
    ]);
    expect(windowTitleOf("interrupt")).toBe("Tu ventana de Interrupción");
    expect(windowTitleOf("response", "She-Hulk")).toBe("She-Hulk — Tu ventana de Respuesta");
    expect(inlineConfirmLabel(EMPTY, [], [])).toBe("Dejar que se resuelva");
    expect(inlineConfirmLabel(EMPTY, [], ["a", "b"])).toBe("Usar 2");
    expect(villainDecisionTuckLabel("tab")).toBe("Ver la mesa ▾");
    expect(flipLabel()).toBe("Poner boca arriba");
  });

  it("conjugates the end of turn draws for the player and for a teammate", () => {
    useSpanish();
    const line = endOfTurnLine(
      draws([
        [me, ["a", "b"]],
        [ally, ["c"]],
      ]),
      me,
      () => "Capitana Marvel",
      (card) => (card === "a" ? "Backflip" : "Genius"),
    );
    expect(line).toBe("Robaste 2 cartas: Backflip y Genius. Capitana Marvel robó 1 carta.");
  });

  it("words the boost cell, the dealt cards and the recap tiles that shorten to fit", () => {
    useSpanish();
    expect(boostCell(2, 1)).toEqual({ label: "AUMENTO", value: "1 (2 cartas)" });
    expect(dealtReasonWords("hazard", null)).toBe("Riesgo");
    expect(dealtCaption(1, [])).toMatch(/ · se muestra en la fase del villano$/);
    expect(dealtCaption(2, [])).toBe("2 cartas de Encuentro boca abajo · se muestran en la fase del villano");
    expect(fitTileLabel("MAZO DE ENCUENTROS", (text) => text.length <= 10)).toBe("MAZO ENC.");
    expect(fitTileLabel("JUGADOR INICIAL", (text) => text.length <= 10)).toBe("J. INICIAL");
  });

  it("says what a window is about, to the player and about a teammate", () => {
    useSpanish();
    const attack = (attackedPlayerId: PlayerId): TriggerEvent =>
      ({ kind: "enemyAttack", enemyInstanceId: id("rhino"), attackedPlayerId }) as unknown as TriggerEvent;
    expect(triggerHeadlineOf(EMPTY, attack(me), "interrupt", me)).toMatch(/ está a punto de atacarte$/);
    expect(triggerHeadlineOf(EMPTY, attack(ally), "response", me)).toMatch(/ atacó a p2$/);
    const phase = { kind: "phaseEnding" } as unknown as TriggerEvent;
    expect(triggerHeadlineOf(EMPTY, phase, "response", me)).toBe("Acaba de ocurrir: el final de una fase");
  });
});

describe("the lines around a held decision in Spanish", () => {
  it("heads the decision, says where the game is and what confirming does", () => {
    useSpanish();
    expect(decisionTitleOf({ seatCount: 1, deciderName: "Hulka", activation: "Rhino te ataca", subject: null })).toBe(
      "Tu decisión — Rhino te ataca",
    );
    const step = { phase: "villain", kind: "placeThreat" };
    expect(triggerWhyNowOf({ ...EMPTY, step } as never, { kind: "placeThreat" } as never)).toBe(
      "Fase del villano: el plan principal recibe su Amenaza",
    );
    expect(effectLineOf("Hulka", "Roba 1 carta.")).toBe("Usar Hulka: Roba 1 carta");
  });
});

describe("the defend panel in Spanish", () => {
  it("words the attack, its damage and what is left", () => {
    useSpanish();
    expect(attackLineOf("Rhino", null)).toBe("Rhino te ataca");
    expect(attackLineOf("Rhino", "Hulka")).toBe("Rhino ataca a Hulka");
    expect(targetCaptionOf("Tú", "Spider-Man")).toBe("Te ataca — Spider-Man");
    expect(damageHeadline(bands(1, 5))).toBe("1–5 de daño");
    expect(defendDamageOf(damageHeadline(bands(1, 5)))).toBe("1–5 DAÑO");
    expect(hpLineFrom(3, 4, bands(3, 4))).toBe("Ahora 3 de 4 PV → quedan 0");
    expect(hpLineFrom(3, 10, bands(2, 2))).toBe("Ahora 3 de 10 PV → queda 1");
    expect(hpLineFrom(3, 10, bands(2, 3))).toBe("Ahora 3 de 10 PV → quedan 0–1");
  });

  it("words the keywords' consequences and the stack", () => {
    useSpanish();
    const facts = { defeatAt: null, toughAbsorbsUpTo: 3, overkill: { amount: 2 }, retaliate: 1 };
    expect(consequenceLinesFrom(facts as never, "Hulka", "Spider-Man", "Rhino")).toEqual([
      "Duro lo absorbe: evita hasta 3 de daño.",
      "Brutalidad puede infligir hasta 2 a Spider-Man.",
      "Represalia 1 contra Rhino.",
    ]);
    const row = { kind: "event", eventKind: "enemyAttack", stage: "responses", frameId: "f" } as unknown as StackEntry;
    expect(stackRowLabel(EMPTY, row)).toBe("Ventana de Respuesta — un ataque enemigo");
  });

  it("leaves the English damage as it was", () => {
    expect(defendDamageOf(damageHeadline(bands(2, 5)))).toBe("2–5 DMG");
    expect(defendDamageOf(damageHeadline([]))).toBe("NO DMG");
  });
});
