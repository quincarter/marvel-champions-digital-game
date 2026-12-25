/** Every box's "What's different in this mission" points, by campaign id (`difference.ts`). */
import { AOA_DIFFERENCES } from "./aoa.js";
import { AOS_DIFFERENCES } from "./aos.js";
import type { MissionDifference, MissionDifferences } from "./difference.js";
import { FNE_DIFFERENCES } from "./fne.js";
import { GMW_DIFFERENCES } from "./gmw.js";
import { MOJO_DIFFERENCES } from "./mojo.js";
import { MTS_DIFFERENCES } from "./mts.js";
import { MUT_GEN_DIFFERENCES } from "./mut_gen.js";
import { NEXT_EVOL_DIFFERENCES } from "./next_evol.js";
import { SHADOWLAND_DIFFERENCES } from "./shadowland.js";
import { SM_DIFFERENCES } from "./sm.js";
import { TRORS_DIFFERENCES } from "./trors.js";

export const MISSION_DIFFERENCES: Readonly<Record<string, MissionDifferences>> = {
  aoa: AOA_DIFFERENCES,
  aos: AOS_DIFFERENCES,
  fne: FNE_DIFFERENCES,
  gmw: GMW_DIFFERENCES,
  mojo: MOJO_DIFFERENCES,
  mts: MTS_DIFFERENCES,
  mut_gen: MUT_GEN_DIFFERENCES,
  next_evol: NEXT_EVOL_DIFFERENCES,
  shadowland: SHADOWLAND_DIFFERENCES,
  sm: SM_DIFFERENCES,
  trors: TRORS_DIFFERENCES,
};

/** The box whose points cover this scenario, for a box with no rulebook pages of its own (MojoMania). */
export const differencesBoxOf = (scenarioId: string): string | undefined =>
  Object.keys(MISSION_DIFFERENCES).find((campaignId) => Object.hasOwn(MISSION_DIFFERENCES[campaignId]!, scenarioId));

export const missionDifferencesFor = (campaignId: string, nodeId: string): readonly MissionDifference[] =>
  MISSION_DIFFERENCES[campaignId]?.[nodeId] ?? [];
