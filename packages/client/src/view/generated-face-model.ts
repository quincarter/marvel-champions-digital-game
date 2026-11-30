/**
 * What a generated card face says, with no drawing: the model read from a card's record (name, type line, cost, the stat line
 * in words, traits, rules text, resource pips) and the text scale. Pure, so the Phaser drawing (`ui/generated-card-face.ts`)
 * and the DOM one (`services/hover/generated-face.ts`) read the same facts.
 */
import type { AnyCard } from "@mc/content";
import type { CardFace } from "../art/art-source.js";
import { cardInspectModel, type InspectModel } from "./inspect-model.js";

/** The glyph a resource pip carries, so its type survives colorblindness and a 10 px chip. */
export const PIP_GLYPH = { physical: "P", mental: "M", energy: "E", wild: "*" } as const;

/** The part of an `InspectModel` the face reads. */
export type GeneratedFaceModel = Pick<
  InspectModel,
  "name" | "typeLine" | "cost" | "traits" | "rulesText" | "resourceIcons"
> & { readonly stats: readonly { readonly label: string; readonly value: string }[] };

type StatSource = Record<string, unknown>;
const isObject = (v: unknown): v is StatSource => typeof v === "object" && v !== null;

/**
 * The printed stats of a record, for a face with no game behind it (the inspect model only fills stats from a live
 * character): a hero's side, an ally, a minion or a villain's first stage. A per-player HP reads "12/P".
 */
export function printedStatsOf(card: AnyCard, face: CardFace): { label: string; value: string }[] {
  const raw = card as unknown as StatSource;
  let from: StatSource = raw;
  if (face.kind === "hero" && isObject(raw.hero)) from = { ...raw.hero, hp: raw.hp };
  else if (face.kind === "alterEgo" && isObject(raw.alterEgo)) from = { ...raw.alterEgo, hp: raw.hp };
  else if (face.kind === "villainStage" && Array.isArray(raw.sides)) {
    const stage = (raw.sides as StatSource[])[face.sideIndex]?.stages;
    from = Array.isArray(stage) && isObject(stage[face.stageIndex]) ? (stage[face.stageIndex] as StatSource) : raw;
  }
  const value = (v: unknown): string | null => {
    if (typeof v === "number") return String(v);
    if (isObject(v) && typeof v.perPlayer === "number" && v.perPlayer > 0) return `${v.perPlayer}/P`;
    if (isObject(v) && typeof v.base === "number") return String(v.base);
    return null;
  };
  const fields: [string, unknown][] = [
    ["ATK", from.atk],
    ["THW", from.thw],
    ["DEF", from.def],
    ["SCH", from.sch],
    ["REC", from.rec],
    ["HP", from.hp ?? from.hitPoints],
  ];
  return fields.flatMap(([label, v]) => {
    const text = value(v);
    return text === null ? [] : [{ label, value: text }];
  });
}

/** The face's model for a record, which may come from an untrusted preview: a card the model cannot read shows its name. */
export function faceModelOf(card: AnyCard, face: CardFace): GeneratedFaceModel {
  try {
    const model = cardInspectModel(card, face);
    return model.stats.length > 0 ? model : { ...model, stats: printedStatsOf(card, face) };
  } catch {
    return { name: card.name, typeLine: "", cost: null, stats: [], traits: [], rulesText: "", resourceIcons: [] };
  }
}

/** The stat line: "ATK 3 · THW 1 · DEF 2 · HP 12". */
export function statLineOf(stats: GeneratedFaceModel["stats"]): string {
  return stats.map((stat) => `${stat.label} ${stat.value}`).join("  ·  ");
}

/** The size a face's text scale takes from its width: 1 at 150 px wide. */
export const faceScaleOf = (width: number): number => Math.max(0.62, Math.min(1.8, width / 150));
