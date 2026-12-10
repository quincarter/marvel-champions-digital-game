# Saga copy row

`<mc-saga-copy-row>`

A stored online copy of a campaign, listed under the volumes: the name, an "Online copy" chip, the box and place, whose table it came from and the seat this device held, then Open (the read-only Dossier) and Delete (which asks twice). The buttons sit beside the text, never over it.

## Usage

```html
<mc-saga-copy-row></mc-saga-copy-row>
```

## Properties

| Name    | What it is       |
| ------- | ---------------- |
| `model` | `SagaCopyModel`. |

## Events

- `mc-saga` with `{ type: "copy", runId }` (Open) or `{ type: "delete-copy", runId }` (Delete)

## Files

- `McSagaCopyRow.ts`: the class
- `mc-saga-copy-row.ts`: the define file (registers the element once)
- `mc-saga-copy-row.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
