/**
 * The Briefing's setup variants (`Scenario.setupVariants`, #1194): a pack scenario's optional rule such as Doom Mode, chosen
 * for the composed issue the way the Table setup chooses it for a single game.
 *
 * **The client never decides what is offered.** `setupVariantsFor` (`@mc/cards`) does, for the scenario of the game the composed
 * issue would launch and its modes. **Where the choice lives:** on the stored record as `CampaignRecord.setupVariant`, the node
 * and variant it was switched on for, which survives a deck edit or a mode change (the attempt is composed again) and is dropped
 * when the game is folded, so a retry starts with it off, as the easier start does. `withSetupVariant` is the one place it reaches
 * the game (`SessionConfig.setupVariantId`).
 */
import { setupVariantsFor } from "@mc/cards";
import type { ScenarioSetupVariant } from "@mc/content";
import { runPacksOf } from "../campaign/run-packs.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { SessionConfig } from "../engine/host.js";

type RecordPart = Pick<CampaignRecord, "attempt" | "setupVariant" | "pack" | "heroPacks">;

/** What the Briefing draws for one variant. */
export interface SetupVariantBriefing {
  readonly id: string;
  /** The pack's own name for the option. */
  readonly name: string;
  /** The pack's printed rule, one or two sentences. */
  readonly description: string;
  readonly on: boolean;
  /** The villain stages the variant uses, first and last. */
  readonly villainStages: readonly [number, number];
}

/** The variants the composed issue's game may turn on: a pack scenario's, in the modes the issue is played under. */
export function setupVariantsOffered(
  record: RecordPart,
  config: Pick<SessionConfig, "scenarioId" | "modes" | "difficulty">,
): readonly ScenarioSetupVariant[] {
  if (!record.attempt) return [];
  const scenario = runPacksOf(record)
    .flatMap((pack) => pack.scenarios ?? [])
    .find((candidate) => (candidate.id as string) === config.scenarioId);
  const modes = { ...config.modes, ...(config.difficulty === "expert" ? { expert: true as const } : {}) };
  return setupVariantsFor(scenario, modes);
}

/** The variant switched on for the record's composed issue (stored for exactly the node it was set on), else null. */
export const setupVariantOn = (record: Pick<CampaignRecord, "attempt" | "setupVariant">): string | null =>
  record.attempt !== undefined && record.setupVariant?.nodeId === record.attempt.nodeId ? record.setupVariant.id : null;

/** The rows for the Briefing: none unless the composed issue offers a variant. */
export function setupVariantsBriefingOf(
  record: RecordPart,
  config: Pick<SessionConfig, "scenarioId" | "modes" | "difficulty">,
): readonly SetupVariantBriefing[] {
  const on = setupVariantOn(record);
  return setupVariantsOffered(record, config).map((variant) => ({
    id: variant.id,
    name: variant.name,
    description: variant.description,
    on: variant.id === on,
    villainStages: [variant.villainStages[0], variant.villainStages[1]],
  }));
}

/** `config` with the record's variant applied: unchanged unless one is on and the game still offers it. */
export function withSetupVariant(config: SessionConfig, record: RecordPart): SessionConfig {
  const on = setupVariantOn(record);
  return on !== null && setupVariantsOffered(record, config).some((variant) => variant.id === on)
    ? { ...config, setupVariantId: on }
    : config;
}
