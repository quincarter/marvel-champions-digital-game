# mc-search-results

What a search found, in groups: switches and choices that change in place, and rows that open their page. Feature-neutral: Pause
and Settings both compose it.

## Usage

```ts
html`<mc-search-results .input=${model.results}></mc-search-results>`;
```

## Properties

| Name    | Type                 | Meaning                                                  |
| ------- | -------------------- | -------------------------------------------------------- |
| `input` | `SearchResultsInput` | The answer, grouped, with a note.                        |
| `page`  | boolean              | On a paper page (Settings) instead of Pause's ink panel. |

## Events

None of its own. A row's press is the `mc-pressed` of the generic control inside it, carrying the `action` the row was given;
the screen that composes the list reads its own rows' actions through its relay.

## Slots

None. Focus stops: the rows' own `stop` keys (`result:<id>`, `result:<id>:<value>`).
