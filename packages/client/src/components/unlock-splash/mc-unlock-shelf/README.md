# mc-unlock-shelf

A labelled grid of tiles that rises in as one: the heading, then each slotted tile in turn (a 90 ms stagger by child position).

| Property  | Type             | Meaning                                                |
| --------- | ---------------- | ------------------------------------------------------ |
| `label`   | `string`         | The heading, already translated.                       |
| `shown`   | boolean attr     | The reveal has reached the shelf (default: hidden).    |
| `variant` | `tall` \| `wide` | Tile minimum width: heroes (tall) or scenarios (wide). |
| `calm`    | boolean attr     | Reduced motion: no transition.                         |

Slot: the tiles (`mc-unlock-hero`, `mc-unlock-scenario`).
