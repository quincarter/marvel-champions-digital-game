# Campaign Cover (page)

`<mc-cover-page>`

The box's own cover page as one grid that only composes: the picture, Back, the tagline tag, the box chip, the title, the blurb and the buttons (`components/cover/`).

## Properties

| Name    | What it is                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------- |
| `model` | `CoverPageModel` (`components/cover/cover.types.ts`).                                          |
| `phone` | Reflected from the model: the phone arrangement (picture over the top, title across its foot). |

## Events

- `mc-cover`: a `CoverEvent` (`back`, `cta`, `dossier`, `market`, `issues`, `expert`).

## Files

- `mc-cover-page.ts`: the element (registered inline: it loads once)
- `mc-cover-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
