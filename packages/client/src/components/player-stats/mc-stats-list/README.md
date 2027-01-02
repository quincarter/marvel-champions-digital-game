# mc-stats-list

One tab's blocks as a natively scrolling column; each tab keeps its own place.

## Usage

```ts
html`<mc-stats-list .blocks=${blocks} scroll-key="heroes"></mc-stats-list>`;
```

## Properties

| Name         | Type                    | Meaning                |
| ------------ | ----------------------- | ---------------------- |
| `blocks`     | StatsBlock[] (property) | The blocks in order.   |
| `scroll-key` | string                  | The tab's scroll name. |

## Events

`mc-player-stats` (bubbles, composed): `StatsEventDetail`. A `stat` block's `actions` (a deck's Showcase, moving its
games to a deck, undoing that) are buttons beside its row, under it where the list is narrow; each is a focus stop
(`stop`) and says its own `detail`.

## Slots

None.
