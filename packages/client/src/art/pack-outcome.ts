/**
 * A pack scenario's own Game Over scene (`pack.json` `pictures` roles `villain-wins` / `villain-loses`, keyed by the
 * villain's card code), with the credit line its `pictureCredits` gives it. Ahead of the generic victory or defeat
 * picture; a pack with neither behaves as before. A concession shows neither: the villain did not win, and was not beaten.
 * The lookups are handed in (`pack-art.ts`'s `packPictureFor` / `packPictureCreditFor`), so this is plain TypeScript.
 */
import type { ArtSource } from "./art-source.js";
import type { Picture } from "./pictures.js";

export interface PackOutcomeScene {
  readonly picture: Picture;
  /** The series, issue and creators of the art, when the pack names them. */
  readonly credit?: string;
}

export interface PackOutcomeLookup {
  picture(role: string, code: string, packId?: string): ArtSource | null;
  credit(role: string, code: string, packId?: string): string | undefined;
}

/** `codes` in order of preference (the scenario's villain, then the villain that ended the game); the first with a picture wins. */
export function packOutcomeScene(
  result: "win" | "loss" | "conceded",
  codes: readonly (string | undefined)[],
  /** The pack that owns the active scenario: asked first, for a villain from the base game or a required pack. */
  scenarioPackId: string | undefined,
  lookup: PackOutcomeLookup,
  /** Texture keys whose picture failed to decode: skipped, so the generic scene shows instead of an empty backdrop. */
  failed: ReadonlySet<string> = new Set(),
): PackOutcomeScene | null {
  if (result === "conceded") return null;
  const role = result === "win" ? "villain-loses" : "villain-wins";
  // The scenario's own pack first, then the villain's own pack (the card code's), so a pack scenario's scene wins.
  for (const packId of [scenarioPackId, undefined]) {
    for (const code of codes) {
      if (!code) continue;
      const source = lookup.picture(role, code, packId);
      if (!source || failed.has(source.key)) continue;
      const credit = lookup.credit(role, code, packId)?.trim();
      return { picture: { key: source.key, url: source.url }, ...(credit ? { credit } : {}) };
    }
  }
  return null;
}

/**
 * What to ask `packOutcomeScene` for at game end: the result and the villain codes (the scenario's villain, then the one
 * that ended the game), or null for a game with no pack scene to show: no outcome yet, or a competitive game (the
 * result sheet draws its own leader pictures).
 */
export function packOutcomeAsk(
  outcome: "win" | "loss" | "conceded" | null,
  scenarioVillainCardId: string | undefined,
  endedVillainCardId: string | undefined,
  competitive: boolean,
  scenarioPackId?: string,
  /** False for a base-game scenario: its `packCode` ("core", "hood") is a printed product, never an installed pack's id. */
  isPackScenario = true,
): {
  readonly result: "win" | "loss" | "conceded";
  readonly codes: readonly (string | undefined)[];
  readonly scenarioPackId: string | undefined;
} | null {
  if (outcome === null || competitive || outcome === "conceded") return null;
  return {
    result: outcome,
    codes: [scenarioVillainCardId, endedVillainCardId],
    scenarioPackId: isPackScenario ? scenarioPackId : undefined,
  };
}
