# mc-online-page

`<mc-online-page>`

The Play online screen as one element: the ink top bar (Back, the title), a faded picture behind, the controls panel (name
row, room server row, Host, Join, a message line and, after a code that was not found, "Try another server") and the "Live now" panel. It composes `mc-online-name-row`, `mc-online-host`, `mc-online-quick` (Quick match, #1599; `model.quick`),
`mc-online-join` and `mc-online-live` and holds no state. Wide, "Live now" sits at the left and the controls at the right;
a phone or a portrait tablet stacks them. The body scrolls natively.

| Property | Type            | Notes                                                 |
| -------- | --------------- | ----------------------------------------------------- |
| `model`  | OnlinePageModel | everything shown, already translated                  |
| `layout` | split, stacked  | reflected from the model                              |
| `phone`  | boolean         | reflected from the model: the phone's bar and gutters |

| Event       | Detail                                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `mc-online` | `back`, `name`, `server`, `elsewhere`, `lan-support`, `host`, `join`, `code` (the field's text) or `live` (a row's target) |

Focus stops: `back`, `name`, `server`, `host`, `host-lan`, `code`, `join`, `lan-support`, `elsewhere`, `lan-look`, `lan:<code>:<action>:<url>`, `live-both`, `live:<code>:<action>`. `codeField` is the code field (the scene's
`restoreValue`), `scroller` the body.

Needs `@mc/ui` defined. The scene imports `mc-online-page/mc-online-page` once.

Model additions (#956): `host.lan` (the LAN host button and line, or null) and `lan` (a second `OnlineLiveModel`, drawn above "Live now", or null
where the device cannot look for LAN games).

Model addition: `lanSupport` (the label of "LAN games: what works where", #956). A quiet chip (`lan-support`) at the end of the Host and Join block on every
platform, never disabled, also while a room is opening; it opens `mc-lan-support-dialog` through the scene.
