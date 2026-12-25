# Market stall keeper

`<mc-market-keeper>`

Who runs the Market's stall (#1682): an unnamed trader of our own, whose face is cut from the stall's picture (`mc-page-crop`; a drawn inline SVG portrait when there is no picture), and the story's speech bubble. It is flavour only and takes no press.

## Properties

| Name        | Kind                   | What it is                                                           |
| ----------- | ---------------------- | -------------------------------------------------------------------- |
| `model`     | property               | `MarketKeeperModel`: the speaker's name, the line, its `seq`, `pop`. |
| `compact`   | attribute              | A phone's small row; the name is left to the portrait's label.       |
| `atPicture` | attribute `at-picture` | No portrait; the bubble points down at the picture under it.         |
| `pop`       | attribute              | Set from the model: the bubble pops open again for this line.        |

## Events, slots, parts

None.

On a phone (`compact`) the row keeps room for two lines, or for the greeting where that is longer.

## Motion

The page's entrance drives `--mc-bubble-pop` and `--mc-enter-portrait`. Under `prefers-reduced-motion` nothing moves.
