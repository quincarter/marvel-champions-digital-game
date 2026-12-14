# mc-lobby-brand

A self-hosted room server's own mark in the lobby header (#1454): its logo in a 72 px paper tile with a 2 px ink border, its
name in the display font, and a button that hides them. With the branding turned off, `name` is empty and `logo` null, and the
button says Show.

The logo is decorative next to the name, so its `alt` is empty. It fades in once loaded (no fade under reduced motion), in a tile
that is its full size from the start; a picture that fails to load leaves no tile.

| Property | Type                 | Notes                      |
| -------- | -------------------- | -------------------------- |
| `model`  | `LobbyBrandingModel` | name, logo URL, the button |

| Event           | Detail                                     |
| --------------- | ------------------------------------------ |
| `mc-room-lobby` | `{ type: "setting", key }` from the button |

| CSS property           | Default | Notes              |
| ---------------------- | ------- | ------------------ |
| `--mc-lobby-logo-size` | `72px`  | the logo tile side |

Stop: `branding` (the button).
