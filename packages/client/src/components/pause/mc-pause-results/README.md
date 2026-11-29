# mc-pause-results

Pause's search answer: the feature-neutral `mc-search-results` list inside Pause's relay.

## Usage

```ts
html`<mc-pause-results .input=${model.results}></mc-pause-results>`;
```

## Properties

| Name    | Type                | Meaning                           |
| ------- | ------------------- | --------------------------------- |
| `input` | `PauseResultsInput` | The answer, grouped, with a note. |

## Events

`mc-pause` (bubbles, composed): `{ type: "result", id }` or `{ type: "setting", id, value? }`.

## Slots

None. Focus stops: `result:<id>` and `result:<id>:<value>`.
