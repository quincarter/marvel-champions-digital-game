import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CW_CARDS, CW_ENCOUNTER_SETS, CW_SCENARIOS, type AnyCard } from "@mc/content";
import { setArtLanguage } from "../art/art-source.js";
import { POOL_ENCOUNTER_SETS } from "../content/pool.js";
import {
  applyBuilderAction,
  builderViewOf,
  defaultStatusOf,
  openBuilderOn,
  type BuilderContext,
} from "./civil-war-builder-model.js";
import { blindSheetLines, hiddenSetName, hiddenStageName } from "./civil-war-blind.js";
import { civilWarTableSummaryOf } from "./civil-war-table-summary.js";
import { initialSetupDraft, setCivilWarBlind, setDifficulty, setModularSetIds } from "./setup-draft.js";

/** The Civil War builder in Spanish: every phrase it builds comes from the catalog, none from a literal. */
const CTX: BuilderContext = {
  cards: new Map<string, AnyCard>(CW_CARDS.map((c) => [c.id as string, c])),
  scenarios: CW_SCENARIOS,
  encounterSets: [...POOL_ENCOUNTER_SETS, ...CW_ENCOUNTER_SETS],
};
const IRON = "registration-iron-man";
const ready = () => openBuilderOn(initialSetupDraft({ scenarioId: "rhino", seatDeckId: "x", seed: 5 }), IRON).draft;

beforeEach(() => {
  vi.stubGlobal("__CARD_LANGS__", "en,es");
  setArtLanguage("es");
});
afterEach(() => {
  setArtLanguage("en");
  vi.unstubAllGlobals();
});

describe("the Civil War builder in Spanish", () => {
  test("the rail, the words and the summary lines", () => {
    const v = builderViewOf(ready(), CTX)!;
    expect(v.title).toBe("Crear un escenario de Civil War");
    expect(v.steps.map((s) => s.title)).toEqual([
      "Bando",
      "Líder",
      "Plan principal",
      "Conjuntos modulares",
      "Revisar y jugar",
    ]);
    expect(v.steps[0]!.incompleteLabel).toBe("incompleto");
    expect(v.words.random).toBe("Al azar");
    expect(v.words.randomBlind).toBe("Al azar y a ciegas");
    expect(v.words.start).toBe("Continuar a los héroes ▸");
    expect(v.words.chooseStage).toBe("Elegir esta etapa");
    expect(v.words.stageHidden).toBe("Etapa 2: oculta");
    expect(v.steps[2]!.phoneTitle).toBe("Paso 3 · Plan principal");
    expect(v.summary.slice(0, 5)).toEqual([
      "Preparado",
      "Líder: Iron Man (etapa I)",
      "Bando: Registration",
      "Etapa 1: Cut Off Support",
      "Etapa 2: Negative Zone Prison",
    ]);
    expect(v.summary.at(-1)).toBe("Dificultad: Estándar");
    expect(v.stageRows[0]!.label).toBe("Etapa 1 (va encima)");
    expect(v.stageRows[1]!.label).toBe("Etapa 2");
    expect(v.stageSummary).toBe("Cut Off Support, luego Negative Zone Prison.");
    expect(v.randomPins.map((p) => p.label)).toEqual([
      "Al azar puede cambiar el bando",
      "Al azar puede cambiar el líder",
      "Al azar saca 4 conjuntos",
    ]);
    expect(v.modular.counterLine).toBe("De 3 a 4 conjuntos. Elegidos: 4.");
    expect(v.leaderChoices[0]!.copy.choose).toBe("Elegir a este líder");
  });

  test("the status line reads the whole scenario in Spanish", () => {
    expect(defaultStatusOf(builderViewOf(ready(), CTX)!)).toBe(
      "Iron Man, Cut Off Support y luego Negative Zone Prison, 4 conjuntos modulares (se permiten 3 o 4).",
    );
    const blind = builderViewOf(setCivilWarBlind(ready(), true), CTX)!;
    expect(defaultStatusOf(blind)).toBe("Iron Man, plan principal oculto, 4 conjuntos modulares ocultos.");
  });

  test("a blind build, the expert note and the changed-leader notice", () => {
    const blind = builderViewOf(setCivilWarBlind(ready(), true), CTX)!;
    expect(blind.summary).toContain("Etapa 2: oculta");
    expect(blind.summary).toContain("Conjuntos modulares: 4 ocultos");
    expect(blind.summaryArt.stages[1]!.name).toBe("Oculta");
    const expert = builderViewOf(setDifficulty(ready(), "expert"), CTX)!;
    expect(expert.expertNote).toBe("Experto usa las etapas III y IV del líder");
    const custom = setModularSetIds(ready(), ["paladin", "cape_killer", "bomb_scare"]);
    const changed = applyBuilderAction(custom, "civil:side:resistance", CTX);
    expect(changed.status).toMatch(/^Cambiado a .+\. Las elecciones vuelven al escenario preparado de /);
  });

  test("the hidden pieces, the blind sheet and Table setup's summary", () => {
    expect(hiddenStageName()).toBe("Etapa 2 (oculta)");
    expect(hiddenSetName()).toBe("Conjunto modular oculto");
    const lines = blindSheetLines(
      { stage2Reached: false, stage2Id: null, modularSetIds: ["a", "b"], revealedSetIds: new Set(["a"]) },
      { stage: (id) => id, set: (id) => id },
      "s1",
    );
    expect(lines).toEqual(["Etapa 1: s1", "Etapa 2: oculta", "Conjuntos modulares: a, 1 ocultos"]);
    const summary = civilWarTableSummaryOf(ready(), CTX)!;
    expect(summary.editLabel).toBe("Editar escenario");
    expect(summary.build).toBe("Preparado");
    expect(summary.rows[0]).toMatchObject({ label: "Líder", value: "Iron Man (etapa I)" });
  });
});
