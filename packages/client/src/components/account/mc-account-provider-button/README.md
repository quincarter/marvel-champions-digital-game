# mc-account-provider-button

`<mc-account-provider-button>`

One sign-in choice on the Account page (#1159), a full-width row (at least 48px high) with the provider's mark at the left.

| Property   | Type                               | Notes                                    |
| ---------- | ---------------------------------- | ---------------------------------------- |
| `provider` | `"google" \| "discord" \| "email"` | Picks the look and the mark. Reflected.  |
| `label`    | `string`                           | The words, already translated.           |
| `disabled` | `boolean`                          | Dimmed; a press does nothing. Reflected. |

| Event      | Detail | Notes                                                               |
| ---------- | ------ | ------------------------------------------------------------------- |
| `mc-press` | none   | A tap (press and release on it), the focus route's click, or a key. |

- Google follows its branding guidelines: the multicolour "G" (never recoloured), `#FFFFFF` fill, `#747775` 1px border,
  `#1F1F1F` text in light; `#131314`, `#8E918F`, `#E3E3E3` in dark. They are the `--mc-brand-google-*` tokens, which
  `:root[data-theme="dark"]` overrides. The words are Roboto Medium when installed, else the app's body font.
- Discord is `--mc-brand-discord-fill` (blurple `#5865F2`) with white text and the white Clyde mark.
- Email is the game's secondary button look with an envelope in the text's ink.

The host takes no keyboard focus; `focus()` goes to its inner button, as `mc-button` does. Register it once, through
`mc-account-sign-in`'s define file.
