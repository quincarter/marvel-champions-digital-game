# mc-form-field

A visible label over an `mc-text-field`, with one line under it: the help, or the error in its place.

```html
<mc-form-field label="Password" type="password" autocomplete="current-password"></mc-form-field>
```

| Attribute      | Meaning                                           |
| -------------- | ------------------------------------------------- |
| `label`        | The label, also the field's accessible name       |
| `value`        | The text; the owner keeps it                      |
| `type`         | `text`, `email` or `password`                     |
| `autocomplete` | The browser's autofill hint                       |
| `placeholder`  | Faint text in the empty field                     |
| `help`         | The line under the field                          |
| `error`        | Why the text was refused, shown instead of `help` |
| `disabled`     | Inert while its form is being sent                |
| `locked`       | Shown, but set somewhere else: `help` says where  |

Events come from the field itself: `mc-input` on every change, `mc-submit` on Enter.
