# mc-reader-text

The open section: a tools row over a natively scrolling `mc-article` (`@mc/ui`). A wide screen has the PDF buttons at the right of the row; a phone has a CONTENTS button there, or the PDF buttons too when the section is the only one.

## Properties

| Name          | Type             | Meaning                                          |
| ------------- | ---------------- | ------------------------------------------------ |
| `wide`        | boolean          | PDF buttons (wide) or a CONTENTS button (phone). |
| `alone`       | boolean          | The only section: PDF buttons on a phone too.    |
| `article`     | `McArticleModel` | The title and blocks of the section.             |
| `picture-max` | number           | The tallest a page picture gets, in px.          |
| `pdfs`        | `string[]`       | PDF button labels (wide or `alone`).             |

## Events

`mc-reader`: `contents` (and `pdf` from its buttons). `scroller` gives the article's scrolling element.
