# mc-inspect-actions

The buttons that act on the inspected card: Play it / Use as resource, a choice's Select / Cancel, one per usable ability, or
the note saying why the card cannot be chosen. A disabled button stays in place with its reason as a tooltip.

## Properties

| Name      | Type                  | Meaning                                       |
| --------- | --------------------- | --------------------------------------------- |
| `input`   | `InspectActionsInput` | The buttons (by id) and the note.             |
| `compact` | `boolean`             | The phone sheet: Play is wider than Pay with. |

`--inspect-button` sets the buttons' height (52px).

## Events

`mc-inspect-page` `{ type: "action", id }`.

## Slots

None. Focus stops: each button's id (`play`, `pay`, `choose`, `cancel`, `ability:<n>`).
