/**
 * The English side of the option-label catalog (issue #1560). Most option labels are literal strings in the card
 * scripts and the engine, and `option-labels-es.test.ts` collects those from the source itself. What it cannot collect
 * is listed here: the labels built at run time around a card name or a number (templates, each with where it is made),
 * and the labels the client words itself.
 *
 * A template's placeholders: `{card…}` is a card name, `{n}` / `{k}` a whole number, anything else free text.
 */
export const OPTION_LABEL_TEMPLATES_EN: Readonly<Record<string, string>> = {
  "Exhaust {card} → remove this obligation from the game": "cards/src/core/obligations.ts (a hero's obligation)",
  "{card} (take {n} damage)": "engine/src/actions.ts (a resource ability that takes damage)",
  "{card} (remove {n} threat)": "engine/src/actions.ts (a resource ability that removes threat)",
  "{card} (under {card2})": "engine/src/resolve/effects-frame.ts (a card tucked under another)",
  "{card} (with ATK)": "engine/src/resolve/effects-frame.ts (a thwart made with ATK)",
  "Resolve {card}'s boost cards first": "engine/src/resolve/enemy-activation.ts (two attacks at once)",
  "{card}'s encounter deck": "engine/src/resolve/deck-choice.ts (one of several villains' decks)",
  "Facedown card {n} from {player}'s hand": "engine/src/resolve/effects-frame.ts (a random hand card)",
  "Facedown boost card {n} (dealt {k}nd)": "engine/src/resolve/effects-frame.ts (pick a boost card)",
  "Facedown boost card {n} (dealt {k}rd)": "engine/src/resolve/effects-frame.ts (pick a boost card)",
  "Facedown boost card {n} (dealt {k}th)": "engine/src/resolve/effects-frame.ts (pick a boost card)",
  "Option {n}": "engine/src/resolve/effects-frame.ts (an unlabeled option)",
  "Incite {n}": "engine/src/resolve/reveal.ts (a revealed card's Incite)",
  "Play {card} to your area": "engine/src/resolve/effects-frame.ts (where a played card goes)",
  "Heal to full · +{n} threat": "cards/src/campaigns/expert-helpers.ts (a campaign's heal offer)",
  "Place that much threat on {card}": "cards/src/campaigns/next_evol.ts",
  "{card} gets +{n} ATK for this attack": "cards/src/wave7/next_evol/marauders.ts (a Marauder's boost)",
};

/**
 * Option labels the engine writes as plain strings outside a `label: "…"` (a lookup table, a ternary), by the engine
 * file that holds each. The test checks each is still in that file, so the list cannot outlive the engine.
 */
export const ENGINE_OPTION_LABELS_EN: Readonly<Record<string, string>> = {
  Attack: "resolve/basic-power-by.ts",
  Thwart: "resolve/basic-power-by.ts",
  Quickstrike: "resolve/reveal.ts",
  Teamwork: "resolve/reveal.ts",
  "The encounter deck": "resolve/deck-choice.ts",
  "Facedown boost card 1 (the first dealt)": "resolve/effects-frame.ts",
};

/**
 * Labels the client makes itself from an engine label: Baron Zemo's offer reads "to gain 1 evidence card" in a campaign
 * (`view/board-secret-notes.ts`).
 */
export const CLIENT_OPTION_LABELS_EN: readonly string[] = [
  "Place 2 secret counters on a Board Member environment with none to gain 1 evidence card",
];

/**
 * English option labels that have no Spanish yet. A label missing from the Spanish catalog fails
 * `option-labels-es.test.ts` unless it is listed here, so a new card script's labels are either translated or listed on
 * purpose. Keep it empty where possible: a native speaker reviews the Spanish.
 */
export const UNTRANSLATED_OPTION_LABELS: readonly string[] = [];
