/** The engine's messages for a basic power, or a target of one, that is not allowed, in the player's language. */
import { t, type MessageKey } from "../i18n/translate.js";

const WHOLE: Readonly<Record<string, MessageKey>> = {
  "a guard minion blocks attacks against the villain": "refusal.basic.guard",
  "basic attacks target enemies": "refusal.basic.notEnemy",
  "that enemy is in an area basic attacks cannot reach": "refusal.basic.outOfReach",
  "that enemy is in another game area": "refusal.basic.enemyArea",
  "that enemy cannot take damage from this attack": "refusal.basic.noDamage",
  "you cannot pay this attack's own costs and the additional cost to attack that enemy": "refusal.basic.ownCosts",
  "target is not a scheme in play": "refusal.basic.noScheme",
  "you cannot thwart that scheme": "refusal.basic.cannotThwart",
  "this character's basic thwart cannot target that scheme": "refusal.basic.notThatScheme",
  "that scheme is in another game area": "refusal.basic.schemeArea",
  "a crisis icon blocks thwarting the main scheme": "refusal.basic.crisis",
  "a minion with patrol engaged with you blocks thwarting the main scheme": "refusal.basic.patrol",
  "this character cannot remove threat from that scheme": "refusal.basic.noRemoval",
  "scheme has no threat to remove": "refusal.basic.noThreat",
  "character is exhausted": "refusal.basic.exhausted",
  "identity is exhausted": "refusal.basic.identityExhausted",
  "form may only be changed once each round": "refusal.basic.formOnce",
  "alter-egos cannot attack or thwart": "refusal.basic.alterEgo",
  "recovery is an alter-ego power": "refusal.basic.recoverForm",
  "you cannot recover": "refusal.basic.cannotRecover",
  "you cannot change form": "refusal.basic.noFormChange",
  "choose which hero form to change to": "refusal.basic.chooseForm",
  "you are already in alter-ego form": "refusal.basic.alreadyAlterEgo",
  "you are already in that hero form": "refusal.basic.alreadyHero",
  "a character with a printed '—' ATK cannot attack": "refusal.basic.dashAttack",
  "you cannot thwart": "refusal.basic.noThwart",
  "this thwart cannot use ATK": "refusal.basic.noAtkThwart",
  "a character with a printed '—' THW cannot initiate a thwart": "refusal.basic.dashThwart",
  "a character with a printed '—' THW cannot thwart this way": "refusal.basic.dashThwartThw",
  "a character with a printed '—' ATK cannot thwart this way": "refusal.basic.dashThwartAtk",
  "you cannot pay the additional cost to thwart that scheme": "refusal.basic.thwartCost",
  "this identity cannot be healed": "refusal.basic.noHeal",
  "an identity with no damage cannot recover": "refusal.basic.noDamageToRecover",
};

/** The messages that begin with a card's name. */
const NAMED = [
  [": you cannot make basic attacks", "refusal.noBasicAttacks"],
  [": this character cannot attack", "refusal.cannotAttack"],
  [": you cannot pay the additional cost to attack that enemy", "refusal.attackCost"],
] as const;

/** `message` as the player reads it; one this does not know stays as the engine words it. */
export function basicRefusalWords(message: string): string {
  const key = WHOLE[message];
  if (key) return t(key);
  const named = NAMED.find(([tail]) => message.endsWith(tail));
  return named ? t(named[1], { card: message.slice(0, -named[0].length) }) : message;
}
