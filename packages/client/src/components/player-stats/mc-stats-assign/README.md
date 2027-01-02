# mc-stats-assign

"These games belong to a deck" (#1827): an `mc-dialog` over Your stats.

- Property `model` (`StatsAssignModel`): heading, intro, the deck choices, or the question about the picked deck.
- Event `mc-player-stats`: `assign-pick`, `assign-confirm`, `assign` (Back to the list), `assign-cancel` (Cancel, the
  scrim, a swipe down).
- Focus stops: `assign-to:<deckKey>`, `assign:confirm`, `assign:back`, `assign:cancel`.
