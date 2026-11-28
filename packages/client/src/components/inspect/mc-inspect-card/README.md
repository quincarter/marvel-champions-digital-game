# mc-inspect-card

The paper card panel of Inspect: cost block, name and type line, the picture box, stats, rules text, printed text, flavor,
resource pips, set line. The picture is drawn by the scene in the canvas and shown through the region's hole at `artArea`.

## Properties

| Name   | Type               | Meaning                  |
| ------ | ------------------ | ------------------------ |
| `card` | `InspectCardInput` | What the card face says. |

`artArea` (getter): the picture's box.

## Events

`mc-inspect-page` `{ type: "dismiss" }` on a tap on the panel.

## Slots

None.
