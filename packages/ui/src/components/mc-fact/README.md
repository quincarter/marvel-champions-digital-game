# mc-fact

A tracked caption over its words, taking the colour of the panel it sits on. Words only.

```html
<mc-fact label="Obligation" text="Financial Woes"></mc-fact>
<mc-fact size="compact" label="Encounter sets" text="Rhino, Bomb Scare"></mc-fact>
```

| Attribute | Type                   | Meaning                            |
| --------- | ---------------------- | ---------------------------------- |
| `label`   | string                 | The caption, translated            |
| `text`    | string                 | The words under it, wrapped        |
| `size`    | `regular` \| `compact` | Compact: smaller caption and words |
