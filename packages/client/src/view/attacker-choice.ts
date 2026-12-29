/**
 * "Who attacks?" — every character that could make a basic attack (or thwart) right now, and what doing so costs.
 *
 * `legalActions` already lists one `basicAttack` per character (the hero and each ally), but the action bar's
 * Attack button used to take whichever came first — the hero — so an ally only ever attacked once the hero
 * couldn't, and a stunned hero's Attack spent the stun without the player ever seeing the allies were an option.
 * This reads every legal entry of one kind and says, per character, what the player needs to pick an order:
 * its stat, whether a status cancels the power (RRG "Stun"/"Confuse": the character still exhausts and the status
 * is discarded), and an ally's consequential damage.
 */

import type { EngineDeps, GameState, InstanceId, LegalAction, LegalActions } from "@mc/engine";
import { basicPowerStatOf, characterProfile, hasKeyword, statusActive } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { attackAmountsOf, sharedAdditional } from "./attack-amount.js";
import { cardName } from "./names-shown.js";
import { readyEntries } from "./pending-targets.js";
import { artOf, type TargetingPanel } from "./targeting-panel.js";

export type PowerKind = "attack" | "thwart";

export interface PowerSource {
  readonly instanceId: InstanceId;
  readonly name: string;
  /** "ATK 2" / "THW 1", "THW 2–3" when it depends on the target; "THW 1 · ATK 2" when the legal schemes include an assault one and a normal one. */
  readonly stat: string;
  /** Set for an attack whose additional damage is the same against every target: the stat, the addition, the total. */
  readonly additional?: { readonly stat: string; readonly amount: number; readonly total: string };
  /** Set when a status cancels this power: the character exhausts and the status is discarded, nothing else. */
  readonly cancelledBy: "stunned" | "confused" | null;
  /** Set when this thwart reads ATK instead of THW and why ("ATK · assault"); null otherwise. */
  readonly why: string | null;
  /** The most consequential damage an ally may take for this power, 0 for the hero (the non-assault column when the schemes are mixed). */
  readonly consequential: number;
  /** One line under the name: what happens if this character goes. */
  readonly note: string;
  /** `note` for a phone-width bar, where a button is a third of 375px. */
  readonly shortNote: string;
  readonly entry: LegalAction;
}

const KIND: Record<PowerKind, "basicAttack" | "basicThwart"> = { attack: "basicAttack", thwart: "basicThwart" };

/**
 * RRG 1.8 "Assault" (p. 8): a character thwarting a scheme with the assault keyword uses its ATK, and an ally takes
 * the consequential damage under its ATK. The keyword is read through the engine's `hasKeyword` (a granted assault
 * counts). True only when there is at least one scheme and every one of them has assault.
 */
export function thwartUsesAtk(state: GameState, deps: EngineDeps, schemeIds: readonly InstanceId[]): boolean {
  return schemeIds.length > 0 && schemeIds.every((id) => hasKeyword(state, id, "assault", deps));
}

/**
 * What follows "Attack" or "Thwart" in the targeting panel's source line, the same number as the picker before it: "3".
 * With assault in play, "1 · ATK 3 vs assault" when the schemes are mixed and "ATK 3 · assault" when every one has it.
 */
export function powerStatSuffix(source: PowerSource): string {
  if (source.why === null) return source.stat.replace(/^(THW|ATK) /, "");
  const rest = source.stat.replace(/^THW /, "");
  return source.why === "ATK vs assault" ? `${rest} vs assault` : `${rest} · assault`;
}

/**
 * The targeting panel's source line for a basic attack: "Spider-Man — Attack 2", with any additional damage in the
 * total, "The Thing — Attack 3 (2 ATK + 1 additional)" (issue #1655). A `divided` attack adds it to every target that
 * takes a share, so there is no one total: the line is the ATK alone, and the picker's tiles say the rest.
 */
export function attackSourceLabel(state: GameState, deps: EngineDeps, entry: LegalAction, divided = false): string {
  const source = powerSources(state, [entry], "attack", deps)[0]!;
  const { additional, name } = source;
  if (!additional) return t("attackAmount.plain", { name, total: powerStatSuffix(source) });
  if (divided) return t("attackAmount.plain", { name, total: additional.stat });
  return t("attackAmount.source", { name, total: additional.total, atk: additional.stat, extra: additional.amount });
}

/** The characters who could attack or thwart as a question on the table itself: each says its number and what going costs. */
export function sourcePanelOf(
  state: GameState,
  power: PowerKind,
  sources: readonly PowerSource[],
): { readonly panel: TargetingPanel; readonly question: string } | null {
  const first = sources[0];
  if (!first) return null;
  const title = t(power === "attack" ? "board.bar.attackWith" : "board.bar.thwartWithWho");
  return {
    question: t(power === "attack" ? "board.aim.whoAttacks" : "board.aim.whoThwarts"),
    panel: {
      title,
      source: { label: title, name: title, instanceId: first.instanceId, art: null },
      options: sources.map(({ instanceId, name, stat, shortNote }) => {
        const lines = [stat, shortNote].filter((line) => line !== "");
        return { instanceId, name, lines, outcome: lines, confirmLine: lines.join(" "), art: artOf(state, instanceId) };
      }),
      excluded: [],
    },
  };
}

/** "2", or "2–3" when it depends on the target. */
const span = (values: readonly number[]): string => {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? `${low}` : `${low}–${high}`;
};

/** Every legal basic attack (or thwart) entry, in `legalActions`' order: the hero, then each ally. */
export function powerEntries(actions: LegalActions | null | undefined, power: PowerKind): readonly LegalAction[] {
  if (actions?.kind !== "turn") return [];
  // None is offered while any of them is still waiting on its targets (`view/pending-targets.ts`, #1365).
  return readyEntries(actions.legal).filter((entry) => entry.action.kind === KIND[power]);
}

/**
 * For each of `entries`, whether a status card will replace the power (`PowerSource.cancelledBy`). The action bar asks on
 * every redraw, and `powerSources` reads the engine once per character and target, so it is for an open picker only.
 */
export function powerCancelled(
  state: GameState,
  entries: readonly LegalAction[],
  power: PowerKind,
  deps: EngineDeps,
): readonly boolean[] {
  return entries.flatMap(({ action }) =>
    "instanceId" in action
      ? [statusActive(state, action.instanceId, power === "attack" ? "stunned" : "confused", deps)]
      : [],
  );
}

export function powerSources(
  state: GameState,
  entries: readonly LegalAction[],
  power: PowerKind,
  deps: EngineDeps,
  /** The scheme being thwarted, when the player has chosen one; otherwise every target the entry lists. */
  targetId?: InstanceId,
): readonly PowerSource[] {
  return entries.flatMap((entry): PowerSource[] => {
    const ref = entry.action;
    if (ref.kind !== "basicAttack" && ref.kind !== "basicThwart") return [];
    const id = ref.instanceId;
    const profile = characterProfile(state, id, deps);
    // A thwart whose target is not chosen yet reads ATK only when every legal scheme has assault; when the entry lists
    // both kinds the source shows both numbers and the per-target panel says which applies.
    const targets = targetId ? [targetId] : entry.targets;
    const assault = power === "thwart" && thwartUsesAtk(state, deps, targets);
    const withAssault =
      power === "thwart" ? targets.filter((target) => hasKeyword(state, target, "assault", deps)) : [];
    const mixed = !assault && withAssault.length > 0;
    const useAtk = power === "attack" || assault;
    /**
     * What the engine will use against `ids`, a range when it depends on which is chosen ("+1 THW while thwarting this
     * scheme"; "takes -1 consequential damage after he thwarts a side scheme": Captain Britain, 41012).
     */
    const against = (ids: readonly InstanceId[], atk: boolean) => {
      const reads = ids.map((targetInstanceId) =>
        basicPowerStatOf(state, deps, entry.example.playerId, {
          characterInstanceId: id,
          power,
          targetInstanceId,
          useAtk: false,
        }),
      );
      return reads.length > 0
        ? {
            value: span(reads.map((read) => read.value)),
            damage: span(reads.map((read) => read.consequential)),
            consequential: Math.max(...reads.map((read) => read.consequential)),
          }
        : { value: (atk ? profile?.atk : profile?.thw) ?? "—", damage: "0", consequential: 0 };
    };
    const main = against(mixed ? targets.filter((target) => !withAssault.includes(target)) : targets, useAtk);
    const other = mixed ? against(withAssault, true) : main;
    const status = power === "attack" ? "stunned" : "confused";
    const cancelledBy = statusActive(state, id, status, deps) ? status : null;
    const { consequential } = main;
    // "Takes 1 damage (2 vs assault)" only when the two columns differ; one number otherwise.
    const split = mixed && other.damage !== main.damage;
    const damageNote = (long: boolean): string => {
      if (consequential === 0 && !split) return long ? "No consequential damage" : "No damage";
      const base = long ? `Takes ${main.damage} consequential damage` : `Takes ${main.damage} damage`;
      return split ? `${base} (${other.damage} vs assault)` : base;
    };
    const note = cancelledBy
      ? `${cancelledBy === "stunned" ? "Stunned" : "Confused"}: exhausts, removes the ${cancelledBy === "stunned" ? "stun" : "confusion"}, no ${power}`
      : damageNote(true);
    const shortNote = cancelledBy
      ? `${cancelledBy === "stunned" ? "Stunned" : "Confused"}: no ${power}`
      : damageNote(false);
    // Additional damage shared by every target is part of what this attacker would do (`view/attack-amount.ts`).
    const amounts = power === "attack" ? attackAmountsOf(state, deps, entry.example.playerId, id, targets) : null;
    const extra = amounts ? sharedAdditional(amounts) : 0;
    const additional =
      amounts && extra !== null && extra > 0
        ? { stat: `${main.value}`, amount: extra, total: span([...amounts.values()].map((a) => a.stat + extra)) }
        : null;
    return [
      {
        instanceId: id,
        name: cardName(state, id),
        stat: mixed
          ? `THW ${main.value} · ATK ${other.value}`
          : `${useAtk ? "ATK" : "THW"} ${main.value}${additional ? ` + ${additional.amount}` : ""}`,
        ...(additional ? { additional } : {}),
        why: assault ? "ATK · assault" : mixed ? "ATK vs assault" : null,
        cancelledBy,
        consequential,
        note,
        shortNote,
        entry,
      },
    ];
  });
}
