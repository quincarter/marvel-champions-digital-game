/**
 * Which house rules' rebuilt faces a game shows (docs/custom-content-packs.md §11.11). Pure: the session applies the
 * answer to `art-source.ts` while a game screen is up and clears it when the game ends, as `balanced-art.ts` does for
 * the Balanced scans. A Balanced game's GMW Fixes faces need nothing here: they follow the Balanced scans.
 */

/** The part of a game's config this reads: the packs it carries. */
export interface HouseRuleArtConfig {
  readonly packs?: readonly {
    readonly id: string;
    readonly version?: string;
    readonly houseRule?: { readonly traitAdditions?: readonly unknown[] };
    readonly printings?: readonly unknown[];
  }[];
}

/** A trait house rule a game was set up with: its pack id and the version embedded in the game. */
export interface HouseRuleFace {
  readonly id: string;
  readonly version: string;
  /**
   * The embedded copy's trait additions (cut to the printing-covered ones when the rule is off). Absent: the installed
   * pack's are read.
   */
  readonly additions?: readonly unknown[];
  /**
   * Whether the embedded copy carries derived identity printings (issue #1443): then a seat on the main printing shows
   * the printed face. An older copy has none and applies every trait pool-wide, so its identity faces stay rebuilt.
   */
  readonly derived?: boolean;
}

/**
 * The trait house rules a game carries (`SessionConfig.packs`), by pack id and embedded version: the rules it was set
 * up with. Only an installed pack at exactly this version shows its faces (`art-source.ts`), since the traits the game
 * plays with are this version's; another version's picture could print other traits.
 */
export function houseRuleFacesOf(config: HouseRuleArtConfig | null | undefined): readonly HouseRuleFace[] {
  return (config?.packs ?? [])
    .filter((pack) => (pack.houseRule?.traitAdditions?.length ?? 0) > 0)
    .map((pack) => ({
      id: pack.id,
      version: pack.version ?? "",
      additions: pack.houseRule?.traitAdditions ?? [],
      derived: (pack.printings?.length ?? 0) > 0,
    }));
}

/**
 * Decides when a game's house-rule faces show: only while a game screen is up (a setup deal or the Board; a hand-off
 * overlaps two, so it counts them), for the current game's config. `apply` is called only when the answer changes.
 */
export class HouseRuleArtGate {
  #screens = 0;
  #config: HouseRuleArtConfig | null = null;
  #key = "";

  constructor(private readonly apply: (rules: readonly HouseRuleFace[]) => void) {}

  /** The current game's config (null with no game): call it on every store update. */
  setConfig(config: HouseRuleArtConfig | null): void {
    this.#config = config;
    this.#refresh();
  }

  enter(): void {
    this.#screens += 1;
    this.#refresh();
  }

  leave(): void {
    this.#screens = Math.max(0, this.#screens - 1);
    this.#refresh();
  }

  #refresh(): void {
    const rules = this.#screens > 0 ? houseRuleFacesOf(this.#config) : [];
    const key = rules.map((rule) => `${rule.id}@${rule.version}`).join(",");
    if (key === this.#key) return;
    this.#key = key;
    this.apply(rules);
  }
}
