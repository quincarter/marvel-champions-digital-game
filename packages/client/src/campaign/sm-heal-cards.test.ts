import { campaignDefinitionOf } from "@mc/cards";
import { describe, expect, it } from "vitest";
import { SETUP_CALL_COPY_ES } from "./briefing-calls-es.js";
import { SM_DIFFERENCES } from "./differences/sm.js";
import { SM_HEAL_SCENARIOS } from "./sm-heal-cards.js";
import { SM_STORY } from "./stories/sm.js";

const nodes = campaignDefinitionOf("sm")!.graph.nodes;

describe("the wording of Sinister Motives' expert heal and rejoin questions", () => {
  it("covers every rejoin and heal instruction the campaign has, and no other", () => {
    const isRejoinOrHeal = (id: string): boolean => /\.(rejoin|heal)$/.test(id);
    const asked = nodes.flatMap((node) => node.setup.map((step) => step.id)).filter(isRejoinOrHeal);
    expect(asked).toHaveLength(8);
    expect(
      Object.keys(SM_STORY.setupCalls ?? {})
        .filter(isRejoinOrHeal)
        .sort(),
    ).toEqual([...asked].sort());
  });

  it.each(SM_HEAL_SCENARIOS)(
    "scenario %i names the %i card(s) the game charges, in the question and the guide",
    (n, cards) => {
      const node = nodes[n - 1]!;
      const rejoin = node.setup.find((step) => step.id === `sm.s${n}.setup.rejoin`);
      expect(JSON.stringify(rejoin)).toContain(`+${cards} facedown card`);
      for (const kind of ["rejoin", "heal"]) {
        const id = `sm.s${n}.setup.${kind}`;
        expect(SM_STORY.setupCalls![id]!.explain).toContain(`${cards} facedown encounter card`);
        expect(SETUP_CALL_COPY_ES[id]!.explain).toContain(`${cards} carta`);
      }
      expect(JSON.stringify(SM_DIFFERENCES[node.id as string])).toContain(`${cards} facedown encounter card`);
    },
  );

  it("promises to ask again only while another scenario follows", () => {
    for (const [n] of SM_HEAL_SCENARIOS) {
      const follows = n < nodes.length;
      const id = `sm.s${n}.setup.rejoin`;
      expect(SM_STORY.setupCalls![id]!.explain.includes("asked again")).toBe(follows);
      expect(SETUP_CALL_COPY_ES[id]!.explain.includes("vuelve a preguntar")).toBe(follows);
      expect(JSON.stringify(SM_DIFFERENCES[nodes[n - 1]!.id as string]).includes("asked again")).toBe(follows);
    }
  });
});
