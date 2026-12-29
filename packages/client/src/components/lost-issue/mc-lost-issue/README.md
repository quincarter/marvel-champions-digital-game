# Lost issue

`<mc-lost-issue>`

A campaign issue is lost on a new table (#659): the table goes grey and dark, a hole with torn paper edges opens in it
with the villain looking through, the villain's bubble pops and the ways on rise in. It covers its host and greys what is
behind it, so it is mounted over the table (`scenes/campaign-lost.ts`), never in a page. Its `leaving` fade must not be
done with the host's opacity: a see-through element has nothing behind it to grey.

## Properties

| Name      | Kind      | What it is                                                              |
| --------- | --------- | ----------------------------------------------------------------------- |
| `model`   | property  | `LostIssueModel`; null while the loss is logged, when all is only grey. |
| `still`   | attribute | Nothing moves.                                                          |
| `leaving` | attribute | The words and the villain fade out.                                     |

`covered` is true while no control may take a key or pad press. `scrollByPx(dy)` moves the ways on where they do not fit.

## Events

- `mc-lost-issue`: `LostIssueEvent`; the focus stops carry the same names
- `mc-lost-issue-bubble`: the bubble starts to pop (its sound)
- `mc-lost-issue-rendered`: the opening is over

## Files

- `McLostIssue.ts`: the class
- `mc-lost-issue.ts`: the define file (registers the element once)
- `mc-lost-issue.styles.ts`: the constructible stylesheet
- `torn-edge.ts`: the torn outline
- `__tests__/`: the tests
