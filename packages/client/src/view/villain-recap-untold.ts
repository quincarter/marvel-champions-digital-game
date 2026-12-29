/**
 * For the recap's tests: the walkthrough's beats that the list says nowhere. A beat may go unsaid only where another
 * line is known to carry its news, and each of those cases is named here; anything else is a fact lost.
 */
import type { RecapList } from "./villain-recap-list.js";
import type { Walkthrough, WalkthroughBeat } from "./villain-walkthrough.js";

export function untoldBeats(walkthrough: Walkthrough, list: RecapList): string[] {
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
      const said = lines.includes(beat.text.toLowerCase());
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
        // Who defended is in the entry's line.
        case "defenderDeclared":
          carried = saidAnywhere("blocked") || saidAnywhere("defended") || saidAnywhere("defeated");
          break;
        case "damageDealt":
        case "damagePlaced":
          carried = !!beat.ownHit;
          break;
        case "threatPlaced":
          if (step.number === 1 && !placedInStepOne) carried = placedInStepOne = true;
          else if (placementOf !== null && beat.activation?.enemyInstanceId === placementOf && !beat.boostEffect) {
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
