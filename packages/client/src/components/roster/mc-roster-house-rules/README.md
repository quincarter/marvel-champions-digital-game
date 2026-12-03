# Roster house rules

`<mc-roster-house-rules>`

The house rules of a campaign being signed: a heading, the line that says they are locked for the whole run, and one ON / OFF switch row per installed rule. A tap flips a rule; the scene keeps the pick.

## Usage

```html
<mc-roster-house-rules></mc-roster-house-rules>
```

## Properties

| Name    | What it is               |
| ------- | ------------------------ |
| `model` | `RosterHouseRulesModel`. |

## Events

- `mc-roster` (`{ type: "house-rule", id }`), through the page's `FeatureRelay`

## Files

- `McRosterHouseRules.ts`: the class
- `mc-roster-house-rules.ts`: the define file (registers the element once)
- `mc-roster-house-rules.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
