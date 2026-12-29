/**
 * For the recap's tests: the walkthrough's beats that the list says nowhere. A beat may go unsaid only where another
 * line is known to carry its news, and each of those cases is named here; anything else is a fact lost.
 */
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import type { RecapList } from "./villain-recap-list.js";
import type { VillainRecap } from "./villain-recap.js";
import type { Walkthrough, WalkthroughBeat } from "./villain-walkthrough.js";

/** The card a line says was revealed, without the log's "(from surge)", whose deck it came from, or a full stop. */
const revealedIn = (text: string): string | undefined =>
  / revealed (.+?)(?: \(from surge\)| from .+ deck)?\.*$/.exec(text)?.[1];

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
          carried = entries.some(
            (e) =>
              e.kind === "activation" &&
              e.cardInstanceId === (beat.announces ?? (beat.restates && beat.activation?.enemyInstanceId)),
          );
          break;
        // Who defended is in that attack's own row.
        case "defenderDeclared": {
          const activation = beat.activation;
          carried =
            activation?.kind === "attack" &&
            entries.some(
              (e) =>
                e.outcome?.kind === "attack" &&
                e.cardInstanceId === activation.enemyInstanceId &&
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
        case "encounterCardRevealed": {
          const card = revealedIn(beat.text);
          carried = card !== undefined && list.lines.some((line) => revealedIn(line.text) === card);
          break;
        }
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
  const twice = [...shown].filter(([text, times]) => times > happened.get(text)!).map(([text]) => text);
  // A reveal's own line in step 4 is worded apart from the log's, so those are counted by the card.
  const beats = walkthrough.steps.flatMap((step) => step.beats);
  const isReveal = (beat: WalkthroughBeat): boolean => beat.eventType === "encounterCardRevealed";
  const others = new Set(beats.filter((beat) => !isReveal(beat)).map((beat) => beat.text));
  const count = (texts: readonly string[], card: string): number =>
    texts.filter((text) => revealedIn(text) === card).length;
  const lines = list.lines.map((line) => line.text).filter((text) => !others.has(text));
  const cards = new Set(lines.flatMap((text) => revealedIn(text) ?? []));
  const told = beats.filter(isReveal).map((beat) => beat.text);
  for (const card of cards) if (count(lines, card) > count(told, card)) twice.push(`revealed ${card}`);
  return twice;
}

/**
 * The recap against the engine's own events of the phase, not the walkthrough's reading of them: each scheme's number
 * is what went onto its scheme, each attack and scheme is against the player it was initiated against, and there is one
 * row for each activation.
 */
export function engineFaults(events: readonly GameEvent[], recap: VillainRecap): string[] {
  const entries = recap.columns.flatMap((column) => column.entries);
  const placed: { enemy: InstanceId; player: PlayerId | undefined; amount: number }[] = [];
  const schemers = new Map<InstanceId, PlayerId>();
  let attacks = 0;
  let unfinished = 0;
  const announced: PlayerId[] = [];
  let open: { enemy: InstanceId; scheme: InstanceId; amount: number | null } | null = null;
  const settle = (): void => {
    if (open) placed.push({ enemy: open.enemy, player: schemers.get(open.enemy), amount: open.amount ?? 0 });
    open = null;
  };
  let inPhase = false;
  for (const event of events) {
    // The phase's first command may start before it, and its last go on after.
    if (event.type === "stepChanged") inPhase = event.to.phase === "villain" || event.to.phase === "gameOver";
    if (!inPhase) continue;
    if (event.type === "triggerEvent" && event.phase === "initiated" && event.event.kind === "enemyAttack")
      announced.push(event.event.attackedPlayerId);
    if (event.type === "triggerEvent" && event.phase === "initiated" && event.event.kind === "enemyScheme") {
      settle();
      schemers.set(event.event.enemyInstanceId, event.event.playerId);
    }
    if (event.type === "attackResolved") attacks++;
    // Stunned or confused, skipped, cancelled, or stopped by the game ending: a row with no result.
    if (
      event.type === "playerEliminated" ||
      (event.type === "stepChanged" && event.to.phase === "gameOver") ||
      event.type === "activationSkipped" ||
      event.type === "activationCancelled" ||
      (event.type === "statusRemoved" && event.reason.startsWith("cancelled")) ||
      (event.type === "triggerEvent" && event.phase === "cancelled")
    )
      unfinished++;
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
  const rows = entries.filter((entry) => entry.kind === "activation");
  const count = (kind: string): number => rows.filter((entry) => entry.outcome?.kind === kind).length;
  if (count("attack") !== attacks) faults.push(`${count("attack")} rows for ${attacks} attacks`);
  if (count("scheme") !== placed.length) faults.push(`${count("scheme")} rows for ${placed.length} schemes`);
  const without = rows.filter((entry) => !entry.outcome).map((entry) => entry.headline);
  if (without.length > unfinished) faults.push(`rows with no result: ${without.join(", ")}`);
  const schemes = [...placed];
  for (const { outcome, cardInstanceId } of rows) {
    if (outcome?.kind !== "scheme") continue;
    const at = schemes.findIndex(
      ({ enemy, player, amount }) =>
        enemy === cardInstanceId && amount === outcome.threat && (player ?? outcome.playerId) === outcome.playerId,
    );
    if (at < 0) faults.push(`${outcome.enemyName} schemed against ${outcome.playerId} for ${outcome.threat}`);
    else schemes.splice(at, 1);
  }
  const left = [...announced];
  for (const entry of entries) {
    if (entry.outcome?.kind !== "attack") continue;
    const at = left.indexOf(entry.outcome.attackedPlayerId);
    if (at < 0) faults.push(`an attack against ${entry.outcome.attackedPlayerId} that nobody announced`);
    else left.splice(at, 1);
  }
  return faults;
}
