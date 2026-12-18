import { afterEach, describe, expect, it } from "vitest";
import { changeFormButtonLabel } from "../view/change-form-label.js";
import { choicePeekLabel } from "../view/choice-peek.js";
import { commitLabelOf } from "../view/choice-focus.js";
import { costPartDid } from "../view/cost-help-model.js";
import { handTagWord } from "../view/hand-reason.js";
import { bindStageWords } from "../view/villain-tile-layout.js";
import { sourceTagText, underNoteFor, type PaymentSourceView } from "../view/payment-model.js";
import { lookAtCaption } from "../view/look-at-choice.js";
import { pileTitle } from "../view/pile-view-layout.js";
import { seatPeekQuestionPrefix } from "../view/seat-peek.js";
import { declineLabelOf } from "../view/trigger-window-context.js";
import { useEnglish, useSpanish } from "./test-language.js";

afterEach(useEnglish);

const decision = { maxSelections: 1 };
const lookAt = { maxSelections: 0 };
const trigger = { prompt: { kind: "chooseOption" } } as unknown as Parameters<typeof declineLabelOf>[1];

/** Issue #1579: in a Spanish game the board's own buttons and captions read in Spanish, as the log does (#1560). */
describe("the board's chrome in Spanish", () => {
  it("leaves the English words as they were", () => {
    expect(changeFormButtonLabel(1, "alterEgo", false)).toBe("Flip to hero");
    expect(changeFormButtonLabel(1, "hero", true)).toBe("Flip A-E");
    expect(changeFormButtonLabel(2, "hero", false)).toBe("Change form");
    expect(commitLabelOf(decision)).toBe("Confirm");
    expect(commitLabelOf(lookAt)).toBe("Done");
    expect(choicePeekLabel(false)).toBe("Peek at table ▾");
    expect(seatPeekQuestionPrefix(null)).toBe("Your decision");
    expect(declineLabelOf(null, trigger)).toBe("Decline");
    expect(pileTitle("Discard pile", 1)).toBe("DISCARD PILE · 1 CARD");
    expect(handTagWord("not an action")).toBe("not an action");
    expect(lookAtCaption()).toBe("tap to read it");
  });

  it("words the action bar's form button and the decision sheet's buttons in Spanish", () => {
    useSpanish();
    expect(changeFormButtonLabel(1, "alterEgo", false)).toBe("Pasar a héroe");
    expect(changeFormButtonLabel(1, "hero", false)).toBe("Pasar a alter ego");
    expect(changeFormButtonLabel(2, "hero", true)).toBe("Forma");
    expect(commitLabelOf(decision)).toBe("Confirmar");
    expect(commitLabelOf(lookAt)).toBe("Hecho");
    expect(declineLabelOf(null, trigger)).toBe("Rechazar");
    expect(choicePeekLabel(false)).toBe("Ver la mesa ▾");
    expect(choicePeekLabel(true)).toBe("Mesa ▾");
    expect(seatPeekQuestionPrefix(null)).toBe("Tu decisión");
    expect(seatPeekQuestionPrefix("Hulk")).toBe("Viendo a Hulk · tu decisión");
    expect(lookAtCaption()).toBe("toca para leerla");
  });

  it("titles a pile in Spanish, singular and plural", () => {
    useSpanish();
    expect(pileTitle("Pila de descartes", 1)).toBe("PILA DE DESCARTES · 1 CARTA");
    expect(pileTitle("Pila de descartes", 12)).toBe("PILA DE DESCARTES · 12 CARTAS");
  });

  it("words a hand card's tag in Spanish, keeping a trait the engine named", () => {
    useSpanish();
    expect(handTagWord("not an action")).toBe("no es una acción");
    expect(handTagWord("can't afford")).toBe("sin recursos");
    expect(handTagWord("needs Aerial")).toBe("requiere Aerial");
    expect(handTagWord("needs Avenger in play")).toBe("requiere Vengador en juego");
    expect(handTagWord("needs S.H.I.E.L.D. in play")).toBe("requiere S.H.I.E.L.D. en juego");
  });
});

const withSource = (source: PaymentSourceView, over: object): PaymentSourceView =>
  ({ ...source, ...over }) as unknown as PaymentSourceView;

describe("payment strip words in Spanish (#1579)", () => {
  it("names where a source comes from, and the bar's own notes", () => {
    const source = {
      helperName: null,
      amountNote: null,
      overpayOnly: false,
      pickedTucked: false,
      spendsHandCard: true,
    } as unknown as PaymentSourceView;
    expect(sourceTagText(source)).toBe("from hand");
    useSpanish();
    expect(sourceTagText(source)).toBe("de la mano");
    expect(sourceTagText(withSource(source, { spendsHandCard: false }))).toBe("en juego");
    expect(sourceTagText(withSource(source, { overpayOnly: true }), true)).toBe("extra");
    expect(sourceTagText(withSource(source, { notFor: true }))).toBe("no puede pagar");
    expect(underNoteFor("Gamma Slam")).toMatch(/^Gamma Slam se descarta/);
  });
});

describe("bindStageWords in Spanish (#1579)", () => {
  it("keeps Etapa and Cara on one line with their number or letter", () => {
    expect(bindStageWords("Villano · Etapa II")).toBe("Villano · Etapa\u00a0II");
    expect(bindStageWords("Líder · Cara A")).toBe("Líder · Cara\u00a0A");
    expect(bindStageWords("Villain · Stage I")).toBe("Villain · Stage\u00a0I");
    // Inside a longer word it is not the stage word.
    expect(bindStageWords("Encara A")).toBe("Encara A");
  });
});

describe("a helper's part of a cost in Spanish (#1579)", () => {
  it("fills the approval bar with Spanish words", () => {
    expect(costPartDid("damageSelf")).toBe("the damage");
    useSpanish();
    expect(costPartDid("damageSelf")).toBe("el daño");
    expect(costPartDid("discardRandomFromHand")).toBe("el descarte al azar de su mano");
  });
});
