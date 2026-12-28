/**
 * What the step panel of a docked villain phase (#659) keeps of the phase so far: each step's result on its row, and the
 * phase log under its steps, newest first. Every line is the walkthrough's own wording; this only chooses which to say.
 */
import { t } from "../i18n/translate.js";
import type { RevealedStep } from "./villain-phase-reveal.js";
import type { VillainStepKind, WalkthroughBeat } from "./villain-walkthrough.js";

export interface LogGroup {
  readonly number: number;
  readonly kind: VillainStepKind;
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

/** The hit's own damage, which the line "Rhino hit Spider-Man for 3 (...)" has already said. */
function repeatsTheHit(beats: readonly WalkthroughBeat[], at: number): boolean {
  const beat = beats[at]!;
  if (beat.eventType !== "damageDealt" || beat.friendlyHurt || beat.retaliate || beat.boostEffect) return false;
  const activation = beat.activation;
  if (activation?.kind !== "attack" || !activation.resolved) return false;
  if (beat.hurt !== (activation.resolved.damageTo ?? activation.resolved.targetInstanceId)) return false;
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

/**
 * The phase's log, the newest step first. `said` is the newest beat where the words above already tell it (#1342), else
 * null.
 */
export function phaseLogOf(steps: readonly RevealedStep[], said: string | null): readonly LogGroup[] {
  const newest = steps.flatMap((step) => step.beats).at(-1);
  const groups: LogGroup[] = [];
  for (const step of steps) {
    const lines = factsOf(step.beats)
      .filter((beat) => !(beat === newest && beat.text === said))
      .map((beat) => beat.text)
      .filter((line, at, all) => line !== all[at - 1])
      .reverse();
    if (lines.length > 0) groups.unshift({ number: step.number, kind: step.kind, lines });
  }
  return groups;
}

const textsOf = (beats: readonly WalkthroughBeat[], types: ReadonlySet<string>): readonly string[] =>
  beats.filter((beat) => types.has(beat.eventType ?? "")).map((beat) => beat.text);

/**
 * What a finished step did, for its row: the outcome for the threat, each activation's result, each card revealed, else
 * the step's last line. None for a step not yet over.
 */
export function stepResultsOf(step: RevealedStep): readonly string[] {
  if (step.revealStatus !== "done") return [];
  const facts = factsOf(step.beats);
  const last = facts.at(-1)?.text ?? "";
  const own =
    step.kind === "placeThreat"
      ? textsOf(facts, new Set(["threatPlaced"]))
      : step.kind === "enemyActivations"
        ? // Without the hero's other name and the sum, which the log says: a row has one short line.
          textsOf(facts, RESOLVES).map((text) => text.replace(/\s*\([^)]*\)/g, ""))
        : step.kind === "revealEncounterCards"
          ? textsOf(facts, new Set(["encounterCardRevealed"]))
          : [];
  if (own.length > 0) return own;
  if (!last) return [];
  // Taken as damage instead (Great Responsibility), or prevented: the threat first, then what happened.
  return step.kind === "placeThreat" ? [t("villain.steps.noThreat"), last] : [last];
}
