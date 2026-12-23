# mc-account-move-pick

Choosing what moves to another account: the Past games filters over the games, then games, campaigns and decks to tick.

- **Property** `model: AccountMovePickModel`.
- **Events** `mc-account`: `move`, `move-toggle`, `move-filter`, `move-older`, `move-day`.
- **Stops** `move-filter:<group>:<value>`, `move-older:<days>`, `move-from`, `move-to`, `move:select-all`,
  `move:select-none`, `move-item:<key>`, `move:next`, `move:back`.
- **Slots and parts** none.
