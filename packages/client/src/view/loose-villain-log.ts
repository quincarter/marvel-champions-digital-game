/**
 * What the step panel of a docked villain phase (#659) keeps of the phase so far: each step's result on its row, and the
 * phase log under its steps, newest first. Every line is the walkthrough's own wording; this only chooses which to say.
 */
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { RevealedStep } from "./villain-phase-reveal.js";
import type { VillainStepKind, WalkthroughBeat } from "./villain-walkthrough.js";

export interface LogGroup {
  readonly number: number;
  /** Null: the draw that ended the player phase, before any step. */
  readonly kind: VillainStepKind | null;
  /** Newest first. */
  readonly lines: readonly string[];
}

const RESOLVES: ReadonlySet<string> = new Set(["attackResolved", "schemeResolved"]);

/** The resolution of the activation `beat` belongs to, among the step's beats. */
function resolvedIn(beats: readonly WalkthroughBeat[], at: number): boolean {
  const enemy = beats[at]!.activation?.enemyInstanceId;
  for (let i = at + 1; i < beats.length; i++) {
    const later = beats[i]!;
    // The same enemy activating again is a new activation.
    if (later.eventType === "enemyActivated") return false;
    if (RESOLVES.has(later.eventType ?? "") && later.activation?.enemyInstanceId === enemy) return true;
  }
  return false;
}

type AttackBeat = WalkthroughBeat & { readonly activation: { readonly kind: "attack" } };

/** Damage that is the attack's own on the character it hit, not another effect's in the same activation. */
function ofTheHit(beat: WalkthroughBeat, activation: AttackBeat["activation"]): boolean {
  if (!beat.taken || beat.friendlyHurt || beat.retaliate || beat.boostEffect || !activation.resolved) return false;
  const hit = activation.resolved.damageTo ?? activation.resolved.targetInstanceId;
  const source = beat.taken.sourceInstanceId;
  return beat.taken.targetInstanceId === hit && (source === null || source === activation.enemyInstanceId);
}

/** What the character hit at `at` really took; null where nothing after it says. */
function takenAfter(beats: readonly WalkthroughBeat[], at: number): number | null {
  const activation = beats[at]!.activation;
  if (activation?.kind !== "attack" || !activation.resolved) return null;
  let total: number | null = null;
  for (let i = at + 1; i < beats.length; i++) {
    const later = beats[i]!;
    if (later.eventType === "enemyActivated" || later.eventType === "attackResolved") break;
    if (ofTheHit(later, activation)) total = (total ?? 0) + later.taken!.amount;
  }
  return total;
}

/** The hit's own damage, which the line "Rhino hit Spider-Man for 3 (...)" has already said. */
function repeatsTheHit(beats: readonly WalkthroughBeat[], at: number): boolean {
  const beat = beats[at]!;
  if (beat.eventType !== "damageDealt" || beat.friendlyHurt || beat.retaliate || beat.boostEffect) return false;
  const activation = beat.activation;
  if (activation?.kind !== "attack" || !activation.resolved) return false;
  if (beat.hurt !== (activation.resolved.damageTo ?? activation.resolved.targetInstanceId)) return false;
  // Another amount than the hit's is news: something took part of it off.
  if (beat.taken?.amount !== activation.resolved.damageDealt) return false;
  // One such line for each hit: a second one is damage of its own.
  for (let i = at - 1; i >= 0; i--) {
    const earlier = beats[i]!;
    if (earlier.eventType === "attackResolved") return true;
    if (earlier.eventType === "damageDealt" && earlier.hurt === beat.hurt) return false;
  }
  return false;
}

/**
 * The lines of a step worth keeping: not a pause ("is about to attack you", "Auto-advance paused"), which is the screen
 * waiting and not something that happened; not "attacks you" once the hit is said; not the hit's damage a second time.
 * An attack a card started (Assault, quickstrike) is another event and stays: it says why there was one.
 */
function factsOf(beats: readonly WalkthroughBeat[]): readonly WalkthroughBeat[] {
  return beats.filter(
    (beat, at) =>
      !beat.pause && !(beat.eventType === "enemyActivated" && resolvedIn(beats, at)) && !repeatsTheHit(beats, at),
  );
}

/** The same line several times over is said once with its count: each was an event of its own. */
function counted(lines: readonly string[]): readonly string[] {
  const out: { line: string; n: number }[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (last?.line === line) last.n++;
    else out.push({ line, n: 1 });
  }
  return out.map(({ line, n }) => (n > 1 ? t("villain.steps.logTimes", { line, n }) : line));
}

/**
 * The phase's log, the newest step first. `said` is the newest beat where the words above already tell it (#1342), else
 * null. `draws` says what was drawn as the player phase ended: the first thing that happened, so the last group.
 */
export function phaseLogOf(steps: readonly RevealedStep[], said: string | null, draws = ""): readonly LogGroup[] {
  const newest = steps.flatMap((step) => step.beats).at(-1);
  const groups: LogGroup[] = [];
  for (const step of steps) {
    const lines = counted(
      factsOf(step.beats)
        .filter((beat) => !(beat === newest && beat.text === said))
        .map((beat) => beat.text)
        .reverse(),
    );
    if (lines.length > 0) groups.unshift({ number: step.number, kind: step.kind, lines });
  }
  if (draws) groups.push({ number: 0, kind: null, lines: [draws] });
  return groups;
}

const textsOf = (beats: readonly WalkthroughBeat[], types: ReadonlySet<string>): readonly string[] =>
  beats.filter((beat) => types.has(beat.eventType ?? "")).map((beat) => beat.text);

/** An activation's result for its row: what the attack really came to where that is not what its hit line says. */
function resultOf(
  facts: readonly WalkthroughBeat[],
  beat: WalkthroughBeat,
  nameOf: (instanceId: InstanceId) => string,
): string {
  // Without the hero's other name and the sum, which the log says: a row has one short line.
  const short = (words: string): string => words.replace(/\s*\([^)]*\)/g, "");
  const activation = beat.activation;
  if (beat.eventType === "attackResolved" && activation?.kind === "attack" && activation.resolved) {
    const taken = takenAfter(facts, facts.indexOf(beat));
    if (taken !== null && taken !== activation.resolved.damageDealt) {
      const names = {
        enemy: nameOf(activation.enemyInstanceId),
        target: nameOf(activation.resolved.damageTo ?? activation.resolved.targetInstanceId),
      };
      return short(
        taken === 0 ? t("villain.steps.rowNoDamage", names) : t("villain.steps.rowTook", { ...names, n: taken }),
      );
    }
  }
  return short(beat.text);
}

/**
 * What a finished step did, for its row: the outcome for the threat, each activation's result, each card revealed, else
 * the step's last line. None for a step not yet over.
 */
export function stepResultsOf(step: RevealedStep, nameOf: (instanceId: InstanceId) => string): readonly string[] {
  if (step.revealStatus !== "done") return [];
  const facts = factsOf(step.beats);
  const last = facts.at(-1)?.text ?? "";
  const own =
    step.kind === "placeThreat"
      ? textsOf(facts, new Set(["threatPlaced"]))
      : step.kind === "enemyActivations"
        ? facts.filter((beat) => RESOLVES.has(beat.eventType ?? "")).map((beat) => resultOf(facts, beat, nameOf))
        : step.kind === "revealEncounterCards"
          ? textsOf(facts, new Set(["encounterCardRevealed"]))
          : [];
  if (own.length > 0) return own;
  if (!last) return [];
  // Taken as damage instead (Great Responsibility), or prevented: the threat first, then what happened.
  return step.kind === "placeThreat" ? [t("villain.steps.noThreat"), last] : [last];
}
