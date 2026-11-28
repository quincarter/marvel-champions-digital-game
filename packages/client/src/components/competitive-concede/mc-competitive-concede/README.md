# mc-competitive-concede

Concede in a Civil War Competitive game (issue #883): each choice is a sentence saying what it does and a button, then
Cancel, in a heading-less `mc-dialog`.

## Usage

```ts
element.model = { choices: [{ id: "team", label: "Concede for the team", detail: "..." }], cancelLabel: "Cancel" };
```

## Properties

| Name    | Type                      | Meaning                         |
| ------- | ------------------------- | ------------------------------- |
| `model` | `CompetitiveConcedeModel` | The choices and Cancel's label. |

## Events

`mc-activate` `{ key }` (a choice id or `cancel`) and `mc-dialog-dismiss` (the scrim), bubbling and composed.

## Slots

None. Focus stops: each choice id, `cancel`.
