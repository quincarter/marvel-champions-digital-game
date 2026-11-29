# Campaign Saga (page)

`<mc-saga-page>`

The whole Saga screen as one element that only composes sections (`components/saga/`): the ink top bar, then the featured card beside the shelf of volumes, or, on a phone and an upright tablet, one scrolling page.

## Properties

| Name    | What it is                                 |
| ------- | ------------------------------------------ |
| `model` | `SagaPageModel` (`mc-saga-page.types.ts`). |
| `phone` | Reflected from the model: tighter gutters. |

## Events

- `mc-saga`: a `SagaEvent` (`back`, `volume`, `cta`, `alt`, `toggle-view`), from any section.

## Stacked layout

One scroller (`data-part="saga-volumes"`). The art (`saga-art`) fades and shrinks with an ease-out and moves linearly at half the scroll's speed, by an animation linked to scroll where the browser has them and from the scroll event where it does not (iOS and Linux WebKit); with reduced motion it only fades. The card's head and buttons (`saga-pinned`) stay under the bar; the one big button stays in the action bar.

## Files

- `mc-saga-page.ts`: the element (registered inline: it loads once)
- `mc-saga-page.styles.ts`: the stylesheet
- `mc-saga-page.types.ts`: the model
- `../responsive.styles.ts`: the gutters and bar heights the phone attribute switches
- `__tests__/`: the tests
