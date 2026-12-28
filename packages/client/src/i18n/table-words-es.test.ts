/** The table's own words in a Spanish game (#659): they were written in English in the code, whatever the language. */
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import { afterEach, beforeEach, expect, test } from "vitest";
import { beatsFrom } from "../view/beats.js";
import { adjustmentText } from "../view/manual-adjust-model.js";
import { ringLabel, teamUpBlurbFor, teamUpPairsOf, teamUpStatus } from "../view/team-up-model.js";
import { UNDO_REASONS, undoneSummary } from "../view/undo.js";
import { useEnglish, useSpanish } from "./test-language.js";

beforeEach(useSpanish);
afterEach(useEnglish);

const card = "c1" as InstanceId;
const words = (event: object): string => beatsFrom([event as GameEvent])[0]!.text;

test("the words that float over a card", () => {
  expect(words({ type: "damagePrevented", targetInstanceId: card, amount: 3, reason: "tough" })).toBe("DURO");
  expect(words({ type: "statusRemoved", instanceId: card, status: "stunned", reason: "effect" })).toBe("−ATURDIDO");
  expect(words({ type: "threatPlaced", schemeInstanceId: card, amount: 2 })).toBe("+2 AMENAZA");
  expect(words({ type: "characterDefeated", instanceId: card })).toBe("DERROTADO");
});

test("why Undo is greyed, and what it took back", () => {
  expect(UNDO_REASONS.nothing).toBe("Nada que deshacer en este turno");
  const play = { type: "playCard", playerId: "p1" as PlayerId, cardInstanceId: card } as never;
  expect(undoneSummary(play, () => "Voltereta")).toBe("Voltereta (jugada)");
});

test("a Team-Up's label and what it waits for", () => {
  // A pair is built once and kept, so its name must follow a later change of language.
  useEnglish();
  const [pair] = teamUpPairsOf([{ keywords: [{ name: "teamUp", names: ["Gambit", "Rogue"] }] } as never]);
  expect(pair!.label).toBe("Gambit and Rogue");
  useSpanish();
  expect(ringLabel({ label: pair!.label, playable: true })).toBe("Equipo activo: Gambit y Rogue");
  const missing = { name: "Rogue", by: "", inPlay: false, showing: false };
  expect(teamUpStatus([missing]).text).toBe("Las cartas de Equipo necesitan a Rogue en juego.");
  expect(teamUpBlurbFor(() => true)).toBe("Equipo: necesita forma de héroe");
});

test("a correction by hand, as the log words it", () => {
  const text = (adjustment: object): string =>
    adjustmentText(
      adjustment as never,
      () => "Rhino",
      () => "Quin",
    );
  expect(text({ kind: "status", instanceId: card, status: "tough", present: true })).toBe(
    "Rhino recibe una carta de Duro",
  );
  expect(text({ kind: "draw", playerId: "p1", count: 2 })).toBe("2 cartas robadas para Quin");
});
