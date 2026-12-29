# mc-briefing-in-play

"In play when you start": the cards the issue's setup puts on the table.

- Property `cards`: `InPlayCard[]` (`cardId`, `name`, `picture`, `wide`, `face`: the side or stage it lies on, for the picture, hover and Inspect).
- Events: a card raises `mc-pressed` with the inspect detail, and `mc-card-hover` under a mouse.
- Focus stops `in-play:<cardId>`.
