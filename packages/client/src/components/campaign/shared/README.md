# Campaign shared pieces

## Text roles

`campaign-text.styles.ts`: the type roles every campaign screen shares.

## Entrance (#1680)

`entrance.controller.ts` and `entrance.styles.ts`: the comic entrance a campaign page plays once when it opens.

```ts
readonly #entrance = new EntranceController(this, { durationMs: 1600, onDone: () => this.#reread() });
// in willUpdate, once there is something to show:
this.#entrance.play(model.reducedMotion, `briefing:${model.openingKey}`);
```

- The page's host carries `entering` while it plays. It never replays on the same element, nor, given a key, again in
  the session for that key (memory only).
- A page whose phases each arrive on their own names them: `play(reduced, key, { name: "log", durationMs: 1400 })`. Each name
  plays once, `entering` holds the name (`:host([entering="log"])`), and a new scene ends the one still playing.
- A key, wheel, click or controller press ends it at once and still does its own job. A repeating held key and a scroll
  begun before the page opened are ignored.
- A pointer press pauses the animations on the pressed element and its ancestors, and ends the entrance after the
  release, so the control never moves from under the finger.
- `holdsPress` is true while it plays and until the key or pad press that ended it is let go: a page whose entrance covers
  its controls blocks its focus route with it (the Rewind's tear).
- Nothing plays under `prefers-reduced-motion: reduce` or when `play(true)` is called (the app's own setting).
- The page's styles, under `:host([entering])`, set the animations. A section is animated from the page's own sheet; a
  list inside another shadow root takes the class `mc-enter-rows` and follows the inherited `--mc-enter-row`,
  `--mc-enter-row-delay` and `--mc-enter-step-ms`. Every root that animates adopts `EntranceStyles`.
- Animate only transform and opacity, never down or right (a scroller would grow a scrollbar).
- Ask for a rect only after `onDone`: parts are a few pixels off their place while it plays.
