# Page crop

`<mc-page-crop>`

A window onto a comic page: the part of the page picture a crop names, cover-fitted into the element's box.

## Properties

| Name        | What it is                                                             |
| ----------- | ---------------------------------------------------------------------- |
| `src`       | The page picture's URL.                                                |
| `crop`      | `RunPageCrop`: the page's file and size, the crop rect and its panels. |
| `grayscale` | The picture in grey.                                                   |

## Files

- `McPageCrop.ts`: the class
- `mc-page-crop.ts`: the define file (registers the element once)
- `mc-page-crop.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
