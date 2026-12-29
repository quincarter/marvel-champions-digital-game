/**
 * For the recap's tests: the walkthrough's beats that the list says nowhere. A beat may go unsaid only where another
 * line is known to carry its news, and each of those cases is named here; anything else is a fact lost.
 */
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import type { RecapList } from "./villain-recap-list.js";
import type { VillainRecap } from "./villain-recap.js";
import type { Walkthrough, WalkthroughBeat } from "./villain-walkthrough.js";

export function untoldBeats(walkthrough: Walkthrough, recap: VillainRecap, list: RecapList): string[] {
  const entries = recap.columns.flatMap((column) => column.entries);
  const lines = list.lines.map((line) => line.text.toLowerCase());
  const everything = list.lines.flatMap((line) => [line.text, ...line.detail]).map((text) => text.toLowerCase());
  const saidAnywhere = (part: string): boolean => everything.some((text) => text.includes(part.toLowerCase()));
  const nameOf = (beat: WalkthroughBeat): string | null => {
    const mention = beat.cards?.[0];
    return mention ? beat.text.slice(mention.start, mention.end) : null;
  };
  const defeated = new Set<string>();
  const untold: string[] = [];
  for (const step of walkthrough.steps) {
    let placementOf: string | null = null;
    let placedInStepOne = false;
    let advanced = step.beats.some((beat) => beat.eventType === "mainSchemeAdvanced");
    for (const beat of step.beats) {
      const type = beat.eventType;
      if (beat.pause || !type) continue;
      if (type === "schemeResolved") placementOf = beat.activation!.enemyInstanceId;
      // A row with no result to tell has the beat for its line, without the full stop.
      const said = [beat.text, beat.text.replace(/\.$/, "")].some((text) => lines.includes(text.toLowerCase()));
      let carried = false;
      switch (type) {
        // The activation's own line: who acted, its boost cards under it, its sum and its result.
        case "enemyActivated":
        case "boostCardFlipped":
        case "defenseDeclined":
        case "attackResolved":
        case "schemeResolved":
          carried = true;
          break;
        // The attack's row names its enemy and whom it was against.
        case "triggerEvent":
          carried =
            !!beat.announces &&
            entries.some((e) => e.outcome && "enemyName" in e.outcome && beat.text.includes(e.outcome.enemyName));
          break;
        // Who defended is in that attack's own row.
        case "defenderDeclared": {
          const activation = beat.activation;
          carried =
            activation?.kind === "attack" &&
            entries.some(
              (e) =>
                e.outcome?.kind === "attack" &&
                (activation.enemyName === undefined || e.outcome.enemyName === activation.enemyName) &&
                e.outcome.defender?.instanceId === activation.defender?.instanceId,
            );
          break;
        }
        case "damageDealt":
        case "damagePlaced":
          carried = !!beat.ownHit;
          break;
        case "threatPlaced":
          if (step.number === 1 && !placedInStepOne) carried = placedInStepOne = true;
          else if (
            placementOf !== null &&
            beat.activation?.enemyInstanceId === placementOf &&
            !beat.boostEffect &&
            // A share sent to another scheme is told on its own line.
            beat.activation.kind === "scheme" &&
            beat.change?.targetInstanceId === beat.activation.resolved?.schemeInstanceId
          ) {
            carried = true;
            placementOf = null;
          }
          break;
        case "statusRemoved":
          carried = !!beat.cancelled && saidAnywhere(`was ${beat.cancelled}`);
          break;
        case "characterDefeated":
          if (beat.leftPlay) defeated.add(beat.leftPlay.instanceId);
          carried = list.lines.some((line) => /defeated/.test(line.text) && !line.under);
          break;
        // Said with the defeat, in its own beat or in the attack's line ("The Shadow King defeated Throg").
        case "cardDiscardedFromPlay":
          carried =
            !!beat.leftPlay &&
            (defeated.has(beat.leftPlay.instanceId) ||
              lines.some((line) => beat.text.toLowerCase().startsWith(line.split("defeated ")[1] ?? "\u0000")));
          break;
        // Folded into one line that names every card.
        case "cardDiscardedFromEncounterDeck": {
          const name = nameOf(beat);
          carried =
            !!name &&
            lines.some((line) => /discarded from the encounter deck/.test(line) && line.includes(name.toLowerCase()));
          break;
        }
        case "mainSchemeCompleted":
          carried = advanced;
          break;
        // "You revealed …", the card's own line.
        case "encounterCardRevealed":
          carried = saidAnywhere("revealed");
          break;
        case "activeVillainChanged":
          carried = saidAnywhere("active villain");
          break;
        case "cardMoved":
          carried = !!beat.deal;
          break;
        case "firstPlayerChanged":
          carried = step.number === 5;
          break;
      }
      if (!said && !carried) untold.push(`${step.number} ${type}: ${beat.text}`);
    }
  }
  return untold;
}

/** What the list says more often than it happened: a beat's words may be shown no more times than it was told. */
export function toldTwice(walkthrough: Walkthrough, list: RecapList): string[] {
  const happened = new Map<string, number>();
  for (const step of walkthrough.steps)
    for (const beat of step.beats) if (!beat.pause) happened.set(beat.text, (happened.get(beat.text) ?? 0) + 1);
  const shown = new Map<string, number>();
  for (const line of list.lines)
    for (const text of [line.text, ...line.detail]) if (happened.has(text)) shown.set(text, (shown.get(text) ?? 0) + 1);
  return [...shown].filter(([text, times]) => times > happened.get(text)!).map(([text]) => text);
}

/**
 * The recap against the engine's own events of the phase, not the walkthrough's reading of them: each scheme's number
 * is what went onto its scheme, and each attack is against a player an attack was initiated against.
 */
export function engineFaults(events: readonly GameEvent[], recap: VillainRecap): string[] {
  const entries = recap.columns.flatMap((column) => column.entries);
  const placed: number[] = [];
  const announced: PlayerId[] = [];
  let open: { enemy: InstanceId; scheme: InstanceId; amount: number | null } | null = null;
  const settle = (): void => {
    if (open) placed.push(open.amount ?? 0);
    open = null;
  };
  for (const event of events) {
    if (event.type === "triggerEvent" && event.phase === "initiated" && event.event.kind === "enemyAttack")
      announced.push(event.event.attackedPlayerId);
    if (event.type === "schemeResolved") {
      settle();
      open = { enemy: event.enemyInstanceId, scheme: event.schemeInstanceId, amount: null };
      if (event.threatPlaced === 0) settle();
    } else if (open && event.type === "threatPlaced" && event.schemeInstanceId === open.scheme) {
      open.amount ??= event.amount;
    } else if (
      open &&
      event.type === "triggerEvent" &&
      event.phase !== "initiated" &&
      event.event.kind === "placeThreat" &&
      event.event.sourceInstanceId === open.enemy &&
      event.event.schemeInstanceId === open.scheme
    ) {
      settle();
    }
  }
  settle();
  const faults: string[] = [];
  const said = entries.flatMap((e) => (e.outcome?.kind === "scheme" ? [e.outcome.threat] : []));
  if (said.join() !== placed.join()) faults.push(`schemes say ${said.join()} where ${placed.join()} was placed`);
  const left = [...announced];
  for (const entry of entries) {
    if (entry.outcome?.kind !== "attack") continue;
    const at = left.indexOf(entry.outcome.attackedPlayerId);
    if (at < 0) faults.push(`an attack against ${entry.outcome.attackedPlayerId} that nobody announced`);
    else left.splice(at, 1);
  }
  return faults;
}
