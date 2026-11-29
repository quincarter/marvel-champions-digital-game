# Dossier issue row

`<mc-dossier-issue-row>`

One issue of the Issues tab; only a finished issue is a press.

## Usage

```html
<mc-dossier-issue-row></mc-dossier-issue-row>
```

## Properties

| Name    | What it is              |
| ------- | ----------------------- |
| `model` | `DossierIssueRowModel`. |

## Events

- `mc-pressed` (the `issue` action), turned into `mc-dossier` by the page

## Files

- `McDossierIssueRow.ts`: the class
- `mc-dossier-issue-row.ts`: the define file (registers the element once)
- `mc-dossier-issue-row.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
