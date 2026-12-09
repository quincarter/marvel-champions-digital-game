# mc-context-menu

The game's own small right-click menu: a few entries at the press, in the top layer (`popover="manual"`, with a fixed, high-z fallback where `showPopover` is missing). Used on room chat lines for "Copy".

## Markup

```html
<mc-context-menu .model=${{ x, y, items: [{ key: "copy", label: "Copy" }] }}></mc-context-menu>
```

## Properties

| Property | Type                       | Notes                                                                                                                                                       |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model`  | `ContextMenuModel \| null` | `{ x, y, items, label?, sheet?, cancel? }`; `null` is closed. `sheet`: a bottom sheet over a scrim (x and y ignored) with a Cancel row that fires `outside` |

## Events

- `mc-activate` (bubbles, composed): `{ key }`: the entry's key, or `outside` (Escape, Tab, a press outside, a scroll, a resize or a blur). The host sets `model` to `null` after either.

## Behaviour

Clamped inside the viewport. The first enabled entry takes focus on open; ArrowUp/ArrowDown/Home/End move it, Enter/Space press it. Presses go through `onTap` (no press on finger lift). A `contextmenu` on the menu is cancelled.

## Files

`mc-context-menu.ts` defines the element (guarded), `McContextMenu.ts` is the class, `mc-context-menu.styles.ts` its `css`, `mc-context-menu.types.ts` the model.
