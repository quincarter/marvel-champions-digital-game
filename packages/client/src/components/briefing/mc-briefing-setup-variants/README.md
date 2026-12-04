# Briefing setup variants

`<mc-briefing-setup-variants>`

A pack scenario's optional rules (`Scenario.setupVariants`, e.g. Doom Mode) as Briefing toggles: one framed card per variant, the 4px red frame while on, the pack's own name and printed rule, and in words which villain stages it uses. Focus stop `setup-variant:<id>`.

## Properties

| Name       | Kind     | What it is           |
| ---------- | -------- | -------------------- |
| `variants` | property | `SetupVariantTile[]` |

## Events

- `mc-briefing`: `{ type: "toggle-variant", id }`.

## Files

- `McBriefingSetupVariants.ts`: the class
- `mc-briefing-setup-variants.ts`: the define file (registers the element once)
- `mc-briefing-setup-variants.styles.ts`: the constructible stylesheet
- `mc-briefing-setup-variants.types.ts`: the property type
- `__tests__/`: the tests
