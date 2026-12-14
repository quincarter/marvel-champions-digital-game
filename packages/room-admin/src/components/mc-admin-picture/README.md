# mc-admin-picture

One picture of a server's branding (its logo or its background): a preview, what it is for, and the buttons to choose or
replace it and to remove it. It reports what was picked and asks for nothing else; the worker checks, shrinks and sends
it. The server's picture is shown from `/api/branding/<picture>/<id>`; when it does not load, the preview is as it is
with none. A logo's preview shows the server's initials in place of one.

## Properties

| Property    | Attribute    | Type                     | Meaning                                                          |
| ----------- | ------------ | ------------------------ | ---------------------------------------------------------------- |
| `picture`   | `picture`    | `"logo" \| "background"` | Which one this row is.                                           |
| `pictureId` | `picture-id` | `string`                 | The id the server has, or `""`.                                  |
| `name`      | `name`       | `string`                 | The server's name, for the initials.                             |
| `state`     |              | `FormState`              | `busy` turns the buttons off; `field`, `error` and `done` speak. |
| `work`      |              | `PictureWork \| null`    | What is being done now; this row says so when it is its own.     |

## Events

- `mc-admin-picture-pick`: `{ picture, file }`, once a file is picked.
- `mc-admin-picture-remove`: `{ picture }`.

## Parts

- `preview`: the box the picture (or the initials) is in.
