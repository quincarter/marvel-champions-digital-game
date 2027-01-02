# mc-stats-history

A deck's History (#1827): an `mc-dialog` over Your stats with every version the deck was played in.

- Property `model` (`StatsHistoryModel`): the results all together, the "Keep the record of <deck>" checkbox on a copy,
  and the versions, oldest first, each with its results, the cards in and out (`mc-stats-card`: a mouse over one opens
  the card popover, a hold opens Inspect) and its Showcase.
- Event `mc-player-stats`: `history-keep` `{ keep }`, `history-showcase` `{ version }`, `card`, `history-close` (Close,
  the scrim, a swipe down).
- Focus stops: `history-keep`, `history-card:<…>`, `history-showcase:<n>`, `history-close`.
