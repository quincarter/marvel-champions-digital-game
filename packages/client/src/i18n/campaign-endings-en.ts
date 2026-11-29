/**
 * The English text of the campaign's run, issue and ending screens (the status page, Deck edit, Frozen deck, Issue, Balanced, Rewind,
 * Finale, Run, Opener and Beat), kept in its own file and spread into `en.ts` so a screen's words sit with that screen's change.
 * Keys are `<screen>.<what>`.
 */
export const ENDINGS_EN = {
  "campaignStatus.loading": "Loading…",
  "campaignStatus.back": "◂ Back",
  "campaignStatus.retry": "Try again",
  "deckEdit.title": "Edit deck",
  "deckEdit.notFound": "This campaign run could not be found.",
  "deckEdit.noSeat": "This campaign has no seat {number}.",
  "deckEdit.noContent": 'This build cannot edit a deck for "{box}".',
  "deckEdit.failed": "This deck could not be opened. Try again.",
  "deckEdit.seatTitle": "{name} — Seat {number}: {hero}",
} as const;
