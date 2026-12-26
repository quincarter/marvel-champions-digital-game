# mc-moment-web

Sinister Motives' signature moment on the campaign Aftermath and Finale (#1682): the reputation track as a strand of web over the
city, a node a step with the reward nodes numbered, and the run's first hero swinging from the reputation before the
issue to the reputation after it. The nodes crossed are listed under the picture with what each gives and costs.

```html
<mc-moment-web .model="${webMomentModel}"></mc-moment-web>
```

| Property | Type             | Meaning                                                         |
| -------- | ---------------- | --------------------------------------------------------------- |
| `model`  | `WebMomentModel` | From `view/campaign-moment/sm.ts`; every string already worded. |

No events, slots or focus stops. While it plays the host carries `entering` (`EntranceController`): a press or a key
ends it, and less motion (system or app setting) shows the end at once.

## Another campaign's moment

`McMomentElement` (`moments/moment-element.ts`) gives an element its `model` property and its one entrance, and
`MomentStyles` (`moments/moment.styles.ts`) the size container, the inked `.frame`, its heading, `.summary` and `.foot`.

1. Add a model with its own `kind` to the union in `view/campaign-moment/moment.types.ts`.
2. Build it in `view/campaign-moment/<campaign>.ts` and list it in `BUILDERS` in `moment.ts`. `covers` names the log
   field the recap must not repeat.
3. Add `moments/mc-moment-<kind>/` (extending `McMomentElement`) and its case in `moments/moment-template.ts`.
