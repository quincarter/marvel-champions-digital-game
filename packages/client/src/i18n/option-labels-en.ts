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
  "Rejoin at full · +{n} threat": "cards/src/campaigns/expert-helpers.ts (rejoinForThreatLabel)",
  "Shuffle {card} into a player's deck": "cards/src/campaigns/mut_gen.ts (a captive ally)",
  "Wild {n}: {resource}": "engine/src/resolve/declare-wilds.ts (declare a wild resource)",
  "Paid: {resources}": "engine/src/resolve/declare-wilds.ts (which resources were paid)",
  "Remove {n} {counter} counter": "engine/src/resolve/window.ts (how many counters)",
  "Remove {n} {counter} counters": "engine/src/resolve/window.ts (how many counters)",
  "Game area with {players}": "engine/src/resolve/effects-frame.ts (a game area in a split game)",
  "X = {x}": "engine/src/resolve/window.ts (choose X)",
  "Play {card} to the mission": "engine/src/resolve/effects-frame.ts (a play destination)",
  "Play {card} to the {area}": "engine/src/resolve/effects-frame.ts (a play destination)",
  "{card}: Surge": "engine/src/resolve/effects-frame.ts (order revealed keywords)",
  "{card}: Incite {n}": "engine/src/resolve/effects-frame.ts (order revealed keywords)",
  "Quickstrike: {card}": "engine/src/resolve/initiated-activation.ts (order keyword activations)",
  "Teamwork: {card}": "engine/src/resolve/initiated-activation.ts (order keyword activations)",
  "Toughness: {card}": "engine/src/resolve/reveal.ts (order what waited for a reveal's end)",
  // Before the plain one, whose card name would take the attack in too.
  "{card}'s Retaliate {n} against {card2} (attack {k})": "engine/src/resolve/reveal.ts (two attackers of one name)",
  "{card}'s Retaliate {n} against {card2}": "engine/src/resolve/reveal.ts (order what waited for a reveal's end)",
};

/**
 * Every template-literal label in the engine's actions and resolvers and in the campaigns, by its shape (each `${…}`
 * written `{}`), with the templates above that translate it; null where it holds nothing to translate (only card or
 * player names) or is no option at all (a campaign log field). `option-labels-es.test.ts` reads the source and fails on
 * a shape missing here, so a new run-time label is either translated or marked on purpose.
 */
export const LABEL_SHAPES_EN: Readonly<Record<string, readonly string[] | null>> = {
  "{} ({})": null, // a card with the names it picked or a copy number
  "{} (under {})": ["{card} (under {card2})"],
  "{} (remove {} threat)": ["{card} (remove {n} threat)"],
  "{} (take {} damage)": ["{card} (take {n} damage)"],
  "{}, {}, {}: {}": null, // the accusation's four card names
  "{}{}": ["{card} (with ATK)"],
  "Wild {}: {}": ["Wild {n}: {resource}"],
  "Paid: {}": ["Paid: {resources}"],
  "Option {}": ["Option {n}"],
  "Play {} to your area": ["Play {card} to your area"],
  "Play {} to the {}": ["Play {card} to the mission", "Play {card} to the {area}"],
  "Game area with {}": ["Game area with {players}"],
  "Facedown boost card {} (dealt {}{})": [
    "Facedown boost card {n} (dealt {k}nd)",
    "Facedown boost card {n} (dealt {k}rd)",
    "Facedown boost card {n} (dealt {k}th)",
  ],
  "Incite {}": ["Incite {n}"],
  "{}: {}": ["{card}: Surge", "{card}: Incite {n}", "Quickstrike: {card}", "Teamwork: {card}"],
  "Toughness: {}": ["Toughness: {card}"],
  "{}'s Retaliate {} against {}": ["{card}'s Retaliate {n} against {card2}"],
  "{}'s Retaliate {} against {} (attack {})": ["{card}'s Retaliate {n} against {card2} (attack {k})"],
  "Resolve {}'s boost cards first": ["Resolve {card}'s boost cards first"],
  "Facedown card {} from {}'s hand": ["Facedown card {n} from {player}'s hand"],
  "{} → {}": null, // two card names
  "X = {}": ["X = {x}"],
  "Remove {} {} counter{}": ["Remove {n} {counter} counter", "Remove {n} {counter} counters"],
  "Remaining Secret Counters by Scenario, #{}": null, // a campaign log field
  "Heal to full · +{} threat": ["Heal to full · +{n} threat"],
  "{} · +{} threat": ["Rejoin at full · +{n} threat"],
  "Villain: {}": null, // a campaign log field
  "Completed: {}": null, // a campaign log field
  "Shuffle {} into a player's deck": ["Shuffle {card} into a player's deck"],
  "Place that much threat on {}": ["Place that much threat on {card}"],
  "Player side scheme chosen for scenario {}": null, // a campaign log field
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
  Weakened: "resolve/remove-status-with-trait.ts",
  Empowered: "resolve/remove-status-with-trait.ts",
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
