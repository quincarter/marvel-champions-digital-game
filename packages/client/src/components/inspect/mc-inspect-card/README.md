# mc-inspect-card

The paper card panel of Inspect: cost block, name and type line, the picture box, stats, rules text, printed text, flavor,
the resource pips with their sentence ("Pays 1 mental when you spend it.") and one set line (`card.footer`). The picture
takes the height the words leave; on a short screen it stands beside them. The picture is the card's scan as an image in the picture box (`mc-picture-tile`, contain, on
parchment), from `card.picture`; the box says "no scan" when there is none. It is in the page, not the canvas, so it
shows over a routed page whose canvas is hidden (#1148). A card a house rule changes carries its tag under the type
line (`card.houseRule`, "Balanced"; #1655).

## Properties

| Name   | Type               | Meaning                  |
| ------ | ------------------ | ------------------------ |
| `card` | `InspectCardInput` | What the card face says. |

`artArea` (getter): the picture's box, for layout checks.

## Events

`mc-inspect-page` `{ type: "dismiss" }` on a tap on the panel.

## Slots

None.
