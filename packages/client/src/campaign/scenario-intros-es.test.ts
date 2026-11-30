import { describe, expect, test } from "vitest";
import { POOL_SCENARIOS } from "../content/pool.js";
import { SCENARIO_INTRO_ES } from "./scenario-intros-es.js";
import { scenarioIntroFor, scenarioIntroIn } from "./scenario-intros.js";

/** Every scenario with an intro, as the pool names them. */
const INTROS = POOL_SCENARIOS.map((scenario) => scenarioIntroFor(scenario.id as string)).filter(
  (intro) => intro !== null,
);

describe("Spanish scenario intros", () => {
  test("the pool has the scripted intros this covers", () => {
    expect(INTROS.map((intro) => intro.scenarioId)).toEqual(expect.arrayContaining(["rhino", "sabretooth"]));
  });

  test("every lettered beat of every scenario has Spanish text, so no English fallback is hit", () => {
    for (const intro of INTROS) {
      const lettered = intro.page.beats.filter((beat) => beat.caption || beat.sfx || beat.lines.length > 0);
      if (lettered.length === 0) continue; // a rulebook page: the lettering is printed into the art
      const es = SCENARIO_INTRO_ES[intro.scenarioId];
      expect(es, `${intro.scenarioId} has Spanish copy`).toBeDefined();
      for (const beat of intro.page.beats) {
        expect(beat.id, `${intro.scenarioId} beat has an id`).toBeTruthy();
        const copy = es!.beats[beat.id!];
        expect(copy, `${intro.scenarioId}/${beat.id}`).toBeDefined();
        if (beat.caption) expect(copy!.caption, `${beat.id} caption`).toBeTruthy();
        if (beat.sfx) expect(copy!.sfx, `${beat.id} sfx`).toBeTruthy();
        expect(copy!.lines, `${beat.id} lines`).toHaveLength(beat.lines.length);
        beat.lines.forEach((line, index) => {
          expect(copy!.lines[index]!.text, `${beat.id} line ${index}`).toBeTruthy();
          if (line.fallback) expect(copy!.lines[index]!.fallback, `${beat.id} fallback ${index}`).toBeTruthy();
        });
      }
    }
  });

  test("the Spanish copy names only beats that exist (ids match, no orphans)", () => {
    for (const [scenarioId, es] of Object.entries(SCENARIO_INTRO_ES)) {
      const ids = scenarioIntroFor(scenarioId)!.page.beats.map((beat) => beat.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(Object.keys(es.beats).slice().sort()).toEqual([...ids].slice().sort());
    }
  });

  test("the intro in Spanish carries the translated text and the official speaker names", () => {
    const rhino = scenarioIntroIn("rhino", "es")!;
    expect(rhino.title).toBe("Rino");
    expect(rhino.page.beats[0]!.caption).toContain("Midtown");
    expect(rhino.page.beats[0]!.lines[0]!.speaker).toMatchObject({ kind: "hero", name: "Spiderman (Peter Parker)" });
    expect(rhino.page.beats[1]!.sfx).toBe("¡BUM! ¡BUM!");
    expect(rhino.page.beats[1]!.lines[0]!.speaker).toMatchObject({ kind: "npc", name: "Rino" });
    const sabretooth = scenarioIntroIn("sabretooth", "es")!;
    expect(sabretooth.title).toBe("Dientes de Sable");
    expect(sabretooth.page.beats.map((beat) => (beat.lines[0]!.speaker as { name: string }).name)).toEqual([
      "Dientes de Sable",
      "Lobezno (Logan)",
      "Dientes de Sable",
      "Lobezno (Logan)",
    ]);
  });

  test("English is untouched, and the placements and panels carry over in Spanish", () => {
    const en = scenarioIntroIn("rhino", "en")!;
    expect(en).toBe(scenarioIntroFor("rhino"));
    const es = scenarioIntroIn("rhino", "es")!;
    es.page.beats.forEach((beat, index) => {
      expect(beat.panel).toEqual(en.page.beats[index]!.panel);
      beat.lines.forEach((line, lineIndex) =>
        expect(line.placement).toEqual(en.page.beats[index]!.lines[lineIndex]!.placement),
      );
    });
  });

  test("a rulebook intro has no lines to translate and keeps its picture in Spanish", () => {
    const es = scenarioIntroIn("thanos", "es")!;
    expect(es.page.beats[0]!.lines).toEqual([]);
    expect(es.art).toEqual(scenarioIntroFor("thanos")!.art);
    expect(scenarioIntroIn("klaw", "es")).toBeNull();
  });
});
