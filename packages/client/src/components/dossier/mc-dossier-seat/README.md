# Dossier seat

`<mc-dossier-seat>`

One seat of the Heroes tab: a thumbnail row, or the bare button when compact.

## Usage

```html
<mc-dossier-seat></mc-dossier-seat>
```

## Properties

| Name      | What it is                |
| --------- | ------------------------- |
| `model`   | `DossierSeatSwitchModel`. |
| `compact` | The bare button.          |

## Events

- `mc-pressed` (the `seat` action), turned into `mc-dossier` by the page

## Files

- `McDossierSeat.ts`: the class
- `mc-dossier-seat.ts`: the define file (registers the element once)
- `mc-dossier-seat.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
