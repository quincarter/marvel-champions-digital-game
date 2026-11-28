# mc-aspect-stamps

The aspect marks of a deck: the aspect's name on its printed frame colour, one stamp per aspect, never colour alone.
Decorative: the row or picture that holds it takes any press and hover.

```ts
html`<mc-aspect-stamps look="foot" .stamps=${[{ label: "JUSTICE", fill: "#fc0", ink: "#000" }]}></mc-aspect-stamps>`;
```

| Property | Type                   | Meaning                                                                                                                                                                                                                                                |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `look`   | `tag` / `foot` / `fit` | `tag` (default): wrapping tags with an inset outline (a deck row). `foot`: flush stamps along a picture's foot (a media row). `fit`: 14px chips across a picture's width, saying the whole name, else its code, else its letter, by the room each has. |
| `stamps` | `McAspectStamp[]`      | `label`, `fill`, `ink` (CSS colours), and for `fit` the short forms `code` and `letter` (default: the label's first three letters and first letter).                                                                                                   |

No events, no slots.
