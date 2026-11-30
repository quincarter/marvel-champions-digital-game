# Briefing role-building option

`<mc-briefing-role-build-option>`

One role-building card, drawn once for the list: the `recommended` variant (a picture, a RECOMMENDED tag, the name, a one-line reason, Inspect and Take) or the grid cell (a picture, name and cost, Take). A tap on a picture or a grid name reads the card in Inspect, which offers "Take this card"; only Take opens the confirm step.

## Usage

```html
<mc-briefing-role-build-option recommended></mc-briefing-role-build-option>
```

## Properties

| Name          | Kind      | What it is                                 |
| ------------- | --------- | ------------------------------------------ |
| `card`        | property  | The `RoleBuildCardView`.                   |
| `picture`     | property  | The card picture (`PictureSource`).        |
| `recommended` | attribute | The recommended layout rather than a cell. |

## Events

- `mc-briefing-step`: `{ type: "take", id }`.
- `mc-briefing`: an `inspect` with a `choice`.

## Files

- `McBriefingRoleBuildOption.ts`: the class
- `mc-briefing-role-build-option.ts`: the define file (registers the element once)
- `mc-briefing-role-build-option.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
