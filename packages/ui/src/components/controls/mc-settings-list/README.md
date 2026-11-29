# mc-settings-list

A column of settings rows on an ink ground: group headings, choices (`mc-segments`), switches (`mc-switch-row`) and rows the
owner draws itself, in named slots (a slider, a button). Pause's Table and Guide groups and the Controls tab's settings.

```ts
html`<mc-settings-list
  .rows=${[
    { kind: "heading", id: "table", text: "Table" },
    { kind: "choice", id: "card-size", caption: "Card size", options },
    {
      kind: "switch",
      id: "sound",
      stop: "table:sound",
      title: "Sound",
      detail: "",
      state: "ON",
      on: true,
      unavailable: false,
      action,
    },
    { kind: "slot", id: "hint-size", name: "hint-size" },
  ]}
>
  <my-slider slot="hint-size"></my-slider>
</mc-settings-list>`;
```

| Property | Type              | Meaning                                                                              |
| -------- | ----------------- | ------------------------------------------------------------------------------------ |
| `rows`   | `McSettingsRow[]` | The rows, in order; each has a required stable unique `id` (a duplicate is left out) |

Row kinds: `heading { text }`, `choice { caption?, heading?, detail?, dimmed?, look?, options }`,
`switch { stop, title, detail, state, on, unavailable, action }`, `slot { name }`.

Events: none of its own. A cell or a switch raises `mc-pressed` `{ action, hold }` with its row's `action`; the screen relays it.
Focus stops: each cell's and switch's `stop`.

Custom properties: `--settings-gap` (0), `--settings-choice-margin` (0), `--segments-width` (read by the strips).
