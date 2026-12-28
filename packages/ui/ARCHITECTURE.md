# Building a screen as custom elements

How a Phaser scene's screen is built as Lit custom elements. Every panel screen is built this way; the old builder layer
(`SheetBuilder`, `mc-sheet`, the draw-node types) is gone. Start a new screen from the catalog at the end of this file
(Shared component catalog), and prefer a variant, a slot, a custom property or a `::part` on an existing element to a
new element that differs from one only in how it looks.

The patterns come from Quin's scaffolding, [create-lit-app](https://github.com/quincarter/create-lit-app)
(`src-example-app/`), and from his fully-Lit app, [brew-me-app-lit](https://github.com/quincarter/brew-me-app-lit); where
they differ, brew-me-app-lit wins. The vault note `Lit patterns.md` summarises both.

## One folder per component

Generic elements go in `packages/ui/src/components/<group>/<tag>/`. Screen-specific ones go beside their scene, in the
client's `components/<feature>/<tag>/`. Pages go in the client's `views/<feature>/<page>/`.

```
mc-my-row/
  McMyRow.ts            the LitElement class: no decorator, no define call, `static styles = [McMyRowStyles]`
  mc-my-row.ts          the define file, and nothing else (below)
  mc-my-row.styles.ts   `export const McMyRowStyles = css`...``: constructible stylesheets only, never inline style
                        strings or a <style> in a template
  mc-my-row.types.ts    the props and the event details
  README.md             usage, markup, a properties table, events, slots (general-purpose components)
  __tests__/McMyRow.test.ts
```

- **Define file**: `import { McMyRow } from "./McMyRow"; if (!customElements.get("mc-my-row")) { customElements.define("mc-my-row", McMyRow); }`
  (the `if` form: oxlint's no-unused-expressions flags `a || b()`).
- **Children**: a parent imports its children's define files (`import "../mc-my-row/mc-my-row";`) once, at the highest level
  where the child is used, and never imports a define from two places. A child does not re-define its own children.
  Shared `@mc/ui` elements are defined by the ui entry (`import "@mc/ui"`, once at app boot).
- **A view** (`views/<page>/<page>.ts`) is one `@customElement` file plus its `.styles.ts`, registered inline because it loads
  once. A view only composes sections; sections compose smaller elements. Responsive rules are one shared
  `responsive.styles.ts` every view spreads into `static styles`.
- **Typed in, typed out**: reactive properties in (`@property` with explicit attribute names, or `declare` + `static
  properties` where decorators are not enabled), typed `CustomEvent`s out with `bubbles: true, composed: true`, both in the
  `.types.ts`. A feature's own events share one `mc-<feature>` name with a discriminated-union detail, listed in
  `GUARDED_EVENTS` (`client/src/dom/dom-region.ts`) so the region holds them back while its scene is not taking input.
- **Tests** import the define (`../mc-my-row`), create the element, `await element.updateComplete`, and assert on the shadow
  DOM and on dispatched events, under happy-dom (`// @vitest-environment happy-dom` in the client).
- **Shared code**: `shared/stores` (signals, `persistentSignal` over idb; mutations go through exported functions, never
  `.value =` from a component), `shared/contexts` (`@lit/context`), `shared/interfaces/*.interface.ts` (types, `I` prefix),
  `shared/utilities/*.utility.ts` (pure functions, each with a test). Strict types: no `any`.

## The rules for a screen

1. **Mounting.** The scene mounts the page element itself as the region's content, not as a node of a builder:
   `const { region, element } = mountElement(this, "mc-my-page", rect)` (`client/src/dom/element-region.ts`). The scene sets
   properties from its view model and listens for the page's events. The scene holds the focus route, navigation and the
   store; the page holds none of them. There is no builder or draw-node layer.
2. **Layout.** CSS only: flow, grid, flex and native scroll containers. No JS height arithmetic and no rect-computed
   placement; a rect is read only where a FLIP or token animation needs one. Theme comes from the CSS custom properties the
   panel layer exposes (`dom/ui-layer.ts`: `--mc-fill-*`, `--mc-text-*`, `--mc-line-*`, `--mc-font-*`).
3. **Focus stops.** A focusable part is marked `data-stop="<key>"` on a real focusable element (a `button`, an `input`, or a
   pressable element activated by `click()`). Keep the existing key names (`difficulty:expert`, `deal-it-out`, `back`): specs
   and the pad route use them. `focusStopsOf(element, region.rectOf)` (`client/src/dom/element-stops.ts`) walks open shadow
   roots and gives `FocusRoute` live rects; Enter is `element.click()` (a field is `focus()`ed); an element with an `inspect()`
   method gets Inspect; a stop in a scroll container names it as its view and scrolls into view. Call it after each render.
   `bindStopFocus(element, key => route.focusKey(key))` replaces the old `mc-tile-focus` bridge.
4. **Hover and inspect.** A card picture calls `watchCard(el, () => ({ cardId, face }))` (`@mc/ui`): it raises composed
   `mc-card-hover` `{cardId, face?, rect}`, `mc-card-hover-end` `{cardId}` and, on a hold or right-click, `mc-card-inspect`
   `{cardId, face?}`. The scene makes one `CardEvents(region)` (`client/src/dom/card-events.ts`), passes `cards.hovered()` as
   `HoverPreview`'s `cardIds` and sets `cards.onInspect` to open Inspect.
5. **Taps.** `onTap` / `onHold` from `packages/ui/src/shared/tap.ts`, never a bare `pointerup`: the lift that ends a swipe is
   not a press. Wrap it once per feature in a base class.

## Outside the game

A plain web page that is not the game imports `@mc/ui/panel` instead of `@mc/ui`: the few elements it needs, with no
settings, card or log components behind them (`src/entries/panel.ts`). It has no focus route, so its `mc-button`s take
`tabbable`. `@mc/ui/text-search` is the game's ranked search alone, with no DOM, for a Web Worker. The room server's
admin panel (`packages/room-admin`) uses both.

## Minimal page

```ts
// components/my-feature/mc-my-row/McMyRow.ts
import { html, LitElement } from "lit";
import { onTap } from "@mc/ui/tap";
import { McMyRowStyles } from "./mc-my-row.styles";

export class McMyRow extends LitElement {
  static override styles = [McMyRowStyles];
  static override properties = {
    label: { type: String },
    stop: { type: String, reflect: true, attribute: "data-stop" },
  };
  declare label: string;
  declare stop: string;
  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "button");
    this.setAttribute("tabindex", "-1");
    onTap(this, () =>
      this.dispatchEvent(new CustomEvent("mc-my-feature", { detail: { type: "pick" }, bubbles: true, composed: true })),
    );
  }
  override render() {
    return html`${this.label}`;
  }
}

// components/my-feature/mc-my-row/mc-my-row.ts
import { McMyRow } from "./McMyRow";
if (!customElements.get("mc-my-row")) {
  customElements.define("mc-my-row", McMyRow);
}

// views/my-feature/my-page/my-page.ts: the page composes; it imports each child's define once.
import "../../../components/my-feature/mc-my-row/mc-my-row";

// The scene:
import "../views/my-feature/my-page/my-page";
const { region, element } = mountElement(this, "my-page", { x: 0, y: 0, ...this.scale.gameSize });
element.model = viewModel;
element.addEventListener("mc-my-feature", (e) => act(e.detail));
this.route.set(
  order,
  focusStopsOf(element, (t) => region.rectOf(t)),
);
bindStopFocus(element, (key) => this.route.focusKey(key));
const cards = new CardEvents(region); // hover popover and Inspect for card pictures
```

The helpers: `dom/element-region.ts` (`mountElement`), `dom/element-stops.ts` (`collectStops`, `focusStopsOf`, `bindStopFocus`,
`activateStop`), `dom/card-events.ts` (`CardEvents`), `@mc/ui` `watchCard`. Their tests: `dom/element-stops.test.ts`,
`shared/card-events.test.ts`.

## Pressable controls and sections (Set up the table)

The first screen built this way, `views/table-setup/mc-table-setup-page`, settled these patterns:

- **Generic press controls live in `@mc/ui`** (`components/controls/`: `mc-chip`, `mc-check-row`, `mc-press-card`,
  `mc-hit-area`, `mc-option-card`; `components/layout/mc-section-heading`), on the `McPress` base (`shared/press/`). A control
  knows nothing of any screen: a tap raises `mc-pressed` `{ action, hold }` with the `action` its owner gave it (a hold or the
  route's Inspect raises `holdAction`). Set `data-stop` with a property binding (`.stop=${key}`: the attribute is `data-stop`).
  A `click()` with no pointer behind it presses it, so the focus route's Enter works (see "One activation contract" below).
  Colours that differ by use are custom properties (`--chip-fill`,
  `--chip-color`, `--chip-line`, `--chip-border`), never a second element.
- **A screen's own elements raise one typed event.** Each section in the client's `components/<feature>/` holds a
  `SetupRelay`-style controller that turns `mc-pressed` into its feature event (`mc-setup`, a discriminated union) and stops the
  original, so the scene hears one name and the panel region can guard it (`GUARDED_EVENTS`).
- **A page composes sections and nothing else**; each section sets `mode` (`wide` | `phone`) and takes one typed `input`. Pictures
  are resolved by the scene (`PictureSource`, leased) and handed in; a card picture raises hover and Inspect through `watchCard`.
- **After setting properties the scene awaits `settleElements(page)`** (`dom/element-settle.ts`: a parent's render, then its
  children's) before it reads `focusStopsOf` rects or hands the route its stops.
- **Moving a rect-driven element is one imperative move**, not layout: the first player token is a single element the seating
  section appends into the first player's `token` slot, measuring its box before and after for the FLIP flight.

## One activation contract

Every press control, in `@mc/ui` and in the client, activates through one path, `bindActivation`
(`shared/press/activation.ts`, also `@mc/ui/tap`). A component never registers a `pointerup`, `click` or `keydown`
listener of its own, and never writes `@click=${(e) => e.detail === 0 && ...}`.

- **Sources.** A pointer tap (`onTap`: press and release both on the control, nothing scrolled between), a `click` with no
  pointer behind it (`detail` 0: the focus route's `element.click()`, assistive technology), Enter / Space while the element
  itself has focus (`keyboard: true`; it takes the key, `preventDefault` and `stopPropagation`, so the route on the window
  does not also press), and a hold or right-click for Inspect (`onHold`). A click with `detail` above 0 is the tap's own and is
  ignored. A native `<button>` inside a host answers its own keys with a click, so a host over one (`mc-button`) leaves
  `keyboard` off.
- **Availability, once.** `enabled()` refuses every source (disabled: dimmed, kept in place, `aria-disabled`). An Inspect is
  refused too unless the control sets `inspect-when-disabled` (`inspectWhenDisabled()`): the explicit exception for a
  read-only control that may be looked at. `McPress.press()` and `inspect()` apply the same rule when a route calls them.
- **Nearest owner.** The nearest activation owner of an event takes it on every path: a press on an actionable part inside
  another actionable element runs the part, never also the parent; a disabled inner control still takes it.
- **Where it lives.** `McPress` (and `McSelectable`, `McButton`, `McHintButton`, `McSearchToggle`) hold a `PressController`;
  `tapped(fn, hold?, { click: true })` is the template form (`click` adds the synthesized click); the client's
  `FeatureElement` registers its `data-action` parts on it. `mc-button` keeps its `mc-press` event as the compatibility
  adapter (a `McPress` control raises `mc-pressed` with an `action`); both come from the same path.
- **Accessible state, once.** `McPress.semantics()` says `{ role, checked, pressed, disabled, readonly }` and the controller
  applies `role` / `aria-checked` / `aria-pressed` / `aria-disabled` / `aria-readonly` after every update (an attribute the owner
  set by hand is kept, and it removes only what it wrote itself). `mc-check-row` is a `checkbox`, `mc-switch-row` a `switch`; `McSelectable` (`mc-chip`,
  `mc-segment-cell`: the visual variants only draw it) is a toggle button with `aria-pressed`. State is never colour or CSS alone.
- **Interactive lists are keyed.** A list of pressable or stateful controls (buttons, chips, switches, rows, choice groups,
  links, actions) renders with `repeat(items, (item) => item.key, ...)` on a stable, non-localized id (a focus stop, an action
  key, a row `id`), never a positional `.map()`. A press that began on an element must still end on the same item when the
  model reorders or an item is removed between pointer down and up. Add a test that reorders and checks the element is kept.
  Static text lists and purely visual ones (ticks, stripes, stamps) may stay `.map()`.
- **Tests.** `shared/press/__tests__/press-contract.test.ts` runs every primitive through real dispatched events (tap, click,
  Enter / Space, hold, disabled, nesting, remove and re-attach); a new press control joins its list.

## Reactive controllers

Behaviour that more than one component needs, and that registers listeners or observers, is a Lit `ReactiveController`:
it sets up in `hostConnected`, releases in `hostDisconnected`, and sets up again if the host is re-attached. A component
that has its own `addEventListener` / `ResizeObserver` in `connectedCallback` for something a controller already does is a bug.

| Controller                                                        | What it owns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PressController` (`shared/press/press.controller.ts`)            | The activation path above plus the host's accessible state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `AnchoredPlateController` (`shared/anchored-plate.controller.ts`) | A plate placed beside an anchor (`mc-term-tip`, `mc-tip-plate`): measures after each update, on window resize, on any scroll (capturing, so a nested scroller counts) and on a `ResizeObserver` over the host, the anchor and the plate (a reflow with no window event); follows a replaced anchor; `anchorRect()` is null once the anchor leaves the page. The component keeps its own coordinates (`mc-term-tip`: the viewport, as offsets from its corner; `mc-tip-plate`: its own box) and its own dismissal (the term tip has no backdrop and is closed by the text that holds it; the tip plate covers the screen and a tap elsewhere closes it). |
| `CardWatchController` (`shared/card-watch.controller.ts`)         | The hover popover and Inspect on a component's `[data-card]` pictures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Shared compositions in the client

Where several screens repeat a layout or a behaviour, the client composes one element or one store instead of copying it:

- **Dialog buttons** (`client/src/dom/dialog-actions.ts`): `dialogButton` draws a footer button with its glyph, and
  `ownedDialogKey(event, keys)` reads an `mc-activate` only when its key is one the dialog drew (an unknown key from a nested
  control bubbles on untouched). Every room and online dialog goes through them; a dialog never maps "anything else" to its
  primary action.
- **Menu pages** (`components/settings-shell/mc-settings-shell`): the panel, ink top bar, `tabs` slot and one scrolling body that
  Settings, Controls, Save data and Unlocks share. It raises `mc-shell-back` only for the bar's own Back (`dom/top-bar-press.ts`,
  `isBarOwnPress`: a control slotted into the bar is never Back); a page translates it into its own feature event. `look="page"` (Settings) is
  the paper page: the title at the bar's left, a worded Close at its right, tabs joined to the paper under them. Its rows are
  the shared controls with their `page` attribute, whose measures come from one layer, `PageRowStyles`
  (`ui/src/shared/styles/page-row.styles.ts`): a new row for a paper page adopts that layer instead of its own padding (an element that is only ever such a row takes
  `PageRowHostStyles`, the same layer with no attribute).
  `settings-row.ts` is the one `mc-switch-row` presenter those pages and the search results draw through.
- **Search results** (`components/search-results/mc-search-results`): a neutral list whose rows carry the caller's `action`;
  Pause (`mc-pause-results`) and Settings both compose it and read their own rows through their own relay.
- **Mod Store lists** (`components/mod-store/shared/scroll-region.controller.ts`): a `ScrollRegionController` follows a list's
  scroller, keeps its offset by key in a bounded `ScrollMemory` the scene owns, restores it when the key, the content or the
  scroller element changes (and on reconnect) and says "rendered" once per update.
- **Music volume** (`audio/music-volume.ts`): one store behind every volume slider (the music player, the Extras Music tab, the
  now-playing panel): `subscribe`, then `begin` / `change` / `commit` / `cancel`; a last unsubscribe mid-drag cancels.

## The top bar and the dark mode tab

Every screen's top bar is the one `<mc-top-bar>` (`@mc/ui`): a screen composes it, with its `end` slot for what sits at the
right (a button, a counter, a progress strip), and never writes a header of its own. Its `variant="close"` is the learning
screens' drawn ×, `variant="close-word"` a worded close at the right end (Settings), and `tone="paper"` is a page heading on the paper (the Deck builder's).

The dark mode toggle hangs from the top centre of a screen, and a title must never sit under it. The bar owns that rule
(`shared/title-clearance.ts`, `titleClearance`): on a wide bar the title stays beside Back when the whole of it ends before
the tab, else it drops to its own row under it; on a narrow bar (a phone) it always drops. A title is never shrunk or
truncated, so a bar is as tall as its rows: size it by `min-height` (`--mc-top-bar-height`), never by a fixed height, and
give it an `auto` row. The tab's box comes from one place, `shared/theme-tab.ts`: the client's theme button publishes its press
area with `setThemeTab` whenever it moves. A screen does not measure its title, ask the theme button for a slot or pass a drop
or a limit to the bar.

## Design tokens

The tokens are one plain stylesheet, `packages/ui/src/shared/styles/tokens.css`: every design token as a custom property on
`:root`, with `:root[data-theme="dark"]` and `:root[data-desktop]` overrides. The client loads it once, from its entry
(`import "@mc/ui/tokens.css"` in `main.ts`, through the package's `exports`), so Vite bundles it into every build, web and
the Tauri and Capacitor shells alike. Custom properties inherit through shadow roots, so a component reads `var(--mc-...)`
and never writes `:root`; a component sets its own defaults and overrides on `:host` (`:host { --chip-on-fill: var(--mc-fill-ink); }`).
`dom/ui-layer.ts` only toggles `data-theme` and `data-desktop` on `document.documentElement`.

| Tokens                                                   | Meaning                                                                                                                                                                                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--mc-text-*`, `--mc-fill-*`, `--mc-line-*`              | Each surface, accent and signal colour once per channel (void, ink, paper, parchment, card, red, red-deep, cost, heal, caution, spent, ink-on-hue, stunned, confused, tough); dark mode remaps each channel on its own |
| `--mc-fill-<aspect>`, `--mc-text-on-<aspect>`            | The aspect frames (aggression, justice, protection, leadership, pool, basic) and the word's ink on each; the same in both schemes                                                                                      |
| `--mc-font-display`, `--mc-font-body`, `--mc-font-mono`  | The three faces                                                                                                                                                                                                        |
| `--mc-small-8` to `--mc-small-12`                        | The small type sizes; `data-desktop` grows them as Phaser's labels grow                                                                                                                                                |
| `--mc-border-width`, `--mc-radius`                       | The 2px frame and square corners                                                                                                                                                                                       |
| `--mc-z-popover`, `--mc-motion-fast`, `--mc-motion-slow` | Layering and motion durations (declared for new work; existing components keep their own values)                                                                                                                       |

The values come from the same sources the client computes (`tokens.ts`, the colour scheme map, the desktop type bump);
`client/src/dom/tokens-stylesheet.test.ts` fails if the file drifts from them, if any `*.styles.ts` writes `:root`, or if a
component reads a `var(--mc-...)` (with no fallback) the file does not declare. A token with a fallback
(`var(--mc-small-13, 13px)`) is optional.

## Style layers

A component lists the shared layers it needs, in order, ahead of its own rules; Lit resolves `static styles` in array order,
so later layers and the component's own rules win:

```ts
static styles: CSSResultOrNative[] = [BaseStyles, TypographyStyles, MyComponentStyles];
```

The layers live in `packages/ui/src/shared/styles/` and are exported from `@mc/ui`. Each is one small rule set; a component
that needs more lists more (`[BaseStyles, BlockStyles, InkTextStyles, PressSurfaceStyles, ScrollerStyles, TextClipStyles, MyComponentStyles]`).

| Layer                | Holds                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| `BaseStyles`         | `:host` border-box, the body font, font smoothing, and `box-sizing: inherit` down the tree         |
| `BlockStyles`        | `:host { display: block }`                                                                         |
| `InkTextStyles`      | `:host { color: var(--mc-text-ink) }`                                                              |
| `TypographyStyles`   | `.display`: the display face in capitals                                                           |
| `TileTypeStyles`     | A tile's type scale: `.display`, the small capitals `.caption` and the `.body` line                |
| `TextClipStyles`     | `.clip`: one line ending in an ellipsis                                                            |
| `PressSurfaceStyles` | `:host([data-stop])`: pointer cursor, no selection, no touch callout, no tap flash                 |
| `PressHostStyles`    | The same for a host that is always a press target                                                  |
| `PageRowStyles`      | A paper page's row (`page` rows): its type, padding and hairline; `PageRowHostStyles` for the host |
| `ScrollerStyles`     | `.scroller`: native scrolling, contained, with the lists' ink scrollbar                            |
| `GroundStyles`       | `.ink` (ink fill, paper words) and `.paper` (parchment, 2px ink frame)                             |
| `ThemeStyles`        | `[BaseStyles, InkTextStyles, TypographyStyles, ScrollerStyles]`, what `@mc/ui` components list     |

A screen's own type scale (`.label`, `.caption`, `.name`) differs from screen to screen, so it is a small layer beside the
screen (`pause-type.styles.ts`, `stats-type.styles.ts`, `setup-type.styles.ts`, `builder-type.styles.ts`) listed after the
shared ones. A rule that repeats across screens belongs in a layer here; a rule that is one screen's own stays in its file.

## Relays and the screen element base

One relay and one base serve every screen (`client/src/dom/`):

- A feature is one descriptor, `<feature>.feature.ts` beside its types (`defineFeature<D>(EVENT, schema)`, `dom/feature-schema.ts`):
  the registered event name and, for every `type` of the detail union, the kind of each field. The compiler ties the name
  to `D` (no cast) and fails a union variant or field the schema does not name; at run time `isFeatureDetail` checks a
  payload before anything raises it.
- `FeatureRelay<D>(host, FEATURE, options)` turns what the generic controls raise (`mc-pressed` from a chip, card or row,
  an `mc-button`'s `mc-press` keyed by its `data-stop`, a named event such as `mc-term-glossary`) into the screen's one
  typed event, and stops the original. It takes a press only when its own feature authored the control (`dom/feature-owner.ts`:
  a feature host, a `FeatureElement` or any element a relay is attached to, registers its event name, and a control belongs to
  the nearest feature host whose shadow tree holds it, whatever slot it is drawn in) and the action's `type` belongs to the
  feature and its fields match the schema: another feature's control (even with an identical payload, such as `{ type: "back" }`),
  another feature's action or a malformed one bubbles on unread. Its options are the ways screens differ: `detailOf` (how an action reads), `keepUnknown`, `button`, `also`.
- `FeatureElement<D>` is the base of a screen's elements: `emit(detail)`, `emitChecked(unknown)`, `emitRendered()`
  (`<event>-rendered`), `tapPart` and a `data-action` binding through `bindActivation`, the one activation path (a tap, the
  route's `click()`, assistive technology; the nearest actionable part takes the press; released with the part, and on
  disconnect), and the relay when the screen sets `pressRelay`. A link or button of a plain Lit element uses the `tapped()`
  directive with `{ click: true }`, never its own `onTap` or `click` listener. A screen's own base only names its feature:
  `protected override readonly feature = PAUSE_FEATURE;`.

- **Focus stops are explicit.** `collectStops` lists only the `[data-stop]` parts that take part in focus (`participates`: drawn,
  not `hidden`, `inert`, `display: none` or `visibility: hidden`, nor under such an ancestor), so a hidden branch kept in the tree
  is never what Enter presses. `focusStopsOf` is the page boundary: a key on more than one participating part is reported once
  (`onDuplicate`, default a console warning) and the first is used. Name each stop once per page.
- **`settleElements(page, isCurrent, { signal, timeoutMs, onError })` never rejects and never hangs.** It resolves true only for a
  stable tree; a guard that fails, an aborted signal, a timeout (default 5 s), a rejected update or an exhausted pass budget each
  resolve false, and the last two are reported to `onError`. The guard and the signal are watched while an update is awaited, so a
  child whose `updateComplete` never resolves is let go. A scene wires its page only on true.

## Shared component catalog

Every `@mc/ui` element, with its variants (attributes), slots and custom properties. Start a new screen here, and extend
an element's API before writing a near copy. The client's screen elements (`client/src/components/<feature>/`) compose these.
Descriptions are the first sentence of each element's doc comment; its README, where it has one, has the rest.

### controls

- `<mc-check-row>`: A checkbox row (a candidate modular set, a Hood set, Tower Defense's toggle, a watch toggle): a paper card with a ticked box when on (the tick and the words say the state, never colour alone), the name over a line of detail, and an optional picture at the e...
  - attr name - The row's name, already translated.
  - attr meta - The line under it.
  - attr checked - Ticked.
  - attr locked - Required: ink fill, never pressable.
  - attr onink - On an ink ground: no card, paper words and box (a watch toggle in a sidebar).
  - slot end - A picture at the row's end.
- `<mc-chip>`: A chip or segment: ink fill with paper words when chosen, paper with ink words otherwise (the state is the fill and the words, never colour alone); dimmed and inert when it cannot be pressed (a stepper at its end).
  - attr label - Its words, already translated.
  - attr selected - Chosen.
  - attr link - Words only, no box.
  - attr disabled - Dimmed; a press does nothing.
  - attr data-stop - Its focus stop's key.
  - cssprop --chip-fill - The box fill; --chip-color the words; --chip-line the border (a red Deal chip, an ink Reroll); --chip-pad the side padding; --chip-on-fill and --chip-on-color the chosen state (ink and p
- `<mc-dotted-term>`: A word in running text that has a definition: underlined with a dotted rule, and a press control (a tap raises `action`; the focus route presses it through `click()`).
  - attr label - The word as it reads in the sentence.
- `<mc-glyph-hint>`: The key or pad glyph of a control, hung on it while a keyboard or pad is the input in use: inside the control at its left (beside its word), or outside, to its left (a small control).
  - attr place - inside | left (reflected from the glyph).
  - attr steady - In a line beside other controls: keeps an open glyph's room while it is folded or gone.
  - attr drawn - Reflected: it holds a glyph, or the room of one.
- `<mc-hit-area>`: An invisible press area laid over part of a control (a set's picture and its "Cards" tab, over the tile that otherwise toggles the set): a sibling of the control rather than a child, so a tap on it is not also a tap on the control under it.
- `<mc-icon-button>`: A square (or, with a short `label`, a little wider) chrome button: a picture on ink with a paper rim, paper while a mouse rests on it or the thing it opens is open (`lit`).
  - attr icon - The picture.
  - attr label - Short words beside it.
  - attr name - Assistive text and tooltip.
  - attr lit - Drawn as hovered.
  - attr badge - A count hung on the top right corner ("3").
- `<mc-link-row>`: A card-fill row that is itself a control and leads somewhere: a heading, an optional line under it, a `lead` slot at the left (an index badge, a chip) and a `trail` slot at the right that shows a quiet "▸" until something else fills it (a ✓ DONE, a NEXT sta...
  - attr heading - The row's title, already translated.
  - attr detail - The line under it, or none.
  - attr emphasis - The recommended row: a 2.5px caution outline.
  - attr tone - card (default) | ink | flat (no box, a hairline under it).
  - attr page - Whatever the tone: a row of a paper page (Settings), as `mc-switch-row`'s.
  - slot - Under the heading and detail: richer words (an aspect chip and its tagline).
  - slot lead - At the left, before the words.
  - slot trail - At the right (default: a "▸").
- `<mc-option-card>`: One option the owner offers (a threat count, a pair of sides, a level, a villain pick): a framed card with its name (and a line under it) and its controls: the whole card for a toggle, a stepper's two buttons around its value, or chips in one or several lab...
  - attr compact - The phone's stacked arrangement (name over its controls).
  - attr stop-prefix - What a control's stop key starts with (`option:`).
- `<mc-press-card>`: A framed white card that is itself a control (a difficulty, Tower Defense's toggle, a modular set): a thin outline, or a 4px red border when chosen.
  - attr selected - Chosen: the red border.
  - attr dim - Unavailable: faded.
  - slot - The card's content.
  - cssprop --press-card-inner-height - The content's height (auto; 100% for content that fills a card of a set height).
  - cssprop --press-card-pad - The padding round the content (8px 10px; 0 for art that runs to the frame).
  - cssprop --press-card-on-border - The border when chosen (4px red), where red beside it means something is wrong.
  - cssprop --press-card-on-fill - The fill when chosen (the card's own).
- `<mc-segment-cell>`: One cell of a segmented control on an ink ground: ink with a paper frame, or caution yellow with a tick when chosen (the tick and the fill say it, never the colour alone).
  - attr label - The cell's words, already translated.
  - attr detail - A tile's second line.
  - attr selected - Chosen.
  - attr look - cell | tile.
  - attr page - On a paper page: white with an ink frame, ink with paper words when chosen.
- `<mc-segments>`: A strip of `mc-segment-cell`s on an ink ground, one per option, equal in width (a card size, a guide level, a choice a search found).
  - attr look - cell | tile.
  - attr heading - The row's title; none: the bare strip.
  - attr detail - The line under the title.
  - attr page - A row of a paper page (Settings), as `mc-switch-row`'s: its cells are white, the chosen one ink.
  - attr dimmed - Faded but still adjustable (a row whose feature is off).
- `<mc-settings-list>`: A column of settings rows on an ink ground: group headings, choices (`mc-segments`), switches (`mc-switch-row`) and rows the owner draws itself in named slots (Pause's Table and Guide groups, the Controls settings).
  - attr rows - `McSettingsRow[]`: heading | choice | switch | slot.
  - slot <name> - The row of kind `slot` with this name.
  - cssprop --settings-gap - The space between rows (0); --settings-choice-margin the margin round a choice.
- `<mc-stepper>`: Previous, what is chosen, next, in two variants of the one control.
  - slot prev - Replaces the previous arrow (chip variant).
  - slot next - Replaces the next arrow (chip variant).
  - attr variant - chip | button.
  - attr label - The middle's words, already translated.
  - attr selected - The middle is chosen: on by default in the chip variant, off by default in the button variant.
  - cssprop --arrow-width - Chip variant: the arrows' width (78px).
  - cssprop --stepper-arrow - Button variant: the arrows' width (44px); `--stepper-gap` the gap (6px); `--stepper-height` (44px).
- `<mc-switch-row>`: A settings row on an ink ground: a title over a line of detail, and at the right a switch that says its state in words (ON, OFF, or a word such as Open; "—" when unavailable), never in colour alone.
  - attr title-text - The row's title, already translated.
  - attr detail - The line under it.
  - attr state - The switch's word.
  - attr on - The switch is on.
  - attr unavailable - The row cannot be used now: dimmed, a tap does nothing.
  - attr readonly - A state to read, not to press (a guest's view of a host's setting): full strength, a tap does nothing.
  - attr onpaper - For a paper ground: ink words and an ink frame in place of paper ones.
  - attr page - A row of a paper page (Settings): larger words in their own case, a hairline under it, ink when on and white when off.

### General components

- `<mc-button-row>`: Buttons across one row in equal widths, or one under another with `stacked`: only the layout (the confirm prompt, the lobby's paired controls, the option notice).
  - attr stacked - One column instead of one row.
  - slot - The buttons.
  - cssprop --button-row-gap - The space between buttons (8px); --button-row-height the row height.
- `<mc-fact>`: A tracked caption over its words, taking the colour of its panel (the hero detail's obligation, the scenario panel's encounter sets).
  - attr label - The caption.
  - attr text - The words under it.
  - attr size - regular (default) | compact.
- `<mc-data-table>`: A table of words: a heading row and a row per item, whose cells may carry a second line, a link, a state stamp or an alert. Under 640px of its own width each row is a card and the headings are kept for screen readers only.
  - prop columns - `DataColumn[]`: key, label and where the cell goes on a card (`narrow`: title | line | end | hide).
  - prop rows - `DataRow[]`, keyed.
  - attr caption - What the table lists, as assistive text.
  - attr empty - What it says with no rows.
- `<mc-form-field>`: A visible label over an `mc-text-field`, with its help or its error under it (a sign-in, a settings form).
  - attr label - The label, which is also the input's accessible name.
  - attr type - text (default) | email | password.
  - attr autocomplete - The browser's autofill hint.
  - attr help - A line under the field.
  - attr error - Why it was refused, in place of the help; the field is then marked invalid and outlined in red.
  - attr locked - Shown, but set somewhere else: `help` says where.
- `<mc-search-bar>`: The row above a list: a search field with controls before and after it and room under it (the room deck picker, the Decks list, Take your seats).
  - slot start - Controls before the field.
  - slot - Controls after the field.
  - slot below - What sits under the row (filter chips, a second row).
  - attr search-stop - The field focus stop key.
  - attr wrap - The row wraps.
  - attr hide-search - The field is out of the row; the other controls stay.
  - cssprop --search-bar-height - The field height (44px); --search-bar-gap, --search-bar-below-gap (6px), --search-bar-align, --search-bar-field-basis.
- `<mc-action-bar>`: The row of actions that stays at the foot of a panel while its body scrolls: its children share a row's width, and a child marked `data-wide` takes a row of its own (a primary action over the secondary ones).
  - slot - The buttons.
- `<mc-answer-row>`: A block of words with the chips that answer it: a bold heading, a line under it, an optional note, and a row or column of `mc-chip`s; a tap on a chip raises `mc-pressed` with the `action` its model gave. The one row of the Epic sheet's tables and reach cards and the name-conflict sheet's clashes.
  - attr heading - The bold first line.
  - attr detail - The line under it (a clash's status in words).
  - attr tone - pending (default) | done: the detail reports an answer given (boxed look; the words say it, the green only agrees).
  - attr note - A line between the words and the chips.
  - attr look - plain (default: no frame, chips stacked) | boxed (parchment frame, chips side by side, equal width) | card (a card picture at the left, chips stacked, the chosen one red).
  - attr card-id - The card the picture stands for (card look): hover opens the popover, a hold inspects.
  - prop picture - The card look's picture (`PictureSource`).
  - prop answers - The chips (`McAnswerChip`: `stop`, `label`, `action`, `disabled`, `selected`, `tone: "alert"` for a red fill).
  - cssprop --chip-size - The chips' lettering (13px).
- `<mc-article>`: Reading text that scrolls natively: a title with its red rule, then headings, paragraphs, bullets, quotes and page pictures that wrap and grow as the browser lays them out (the Phaser reader measured every block by hand).
  - attr picture-max - A page picture max height in px (so a page fits the reading area whole).
  - attr pad - The left and right padding in px (16; 28 on a wide screen).
- `<mc-aspect-chip>`: The aspect badge the Phaser screens draw (`ui/aspect-chips.ts`) as a web component: the aspect's frame color with its translated name on it (never color alone).
  - attr aspect - justice | aggression | leadership | protection | pool | basic: picks the fill and the word's ink.
  - attr label - The aspect's name, already translated.
  - attr height - The chip's height in px (18).
  - attr size - The label's font size in px (10).
  - attr pressable - Makes the chip a button.
- `<mc-aspect-stamps>`: The aspect marks of a deck: the aspect's name on its printed frame colour, one stamp per aspect, never colour alone. One element for a deck row's tags, a picture's foot and a hero picture's chips.
  - attr look - tag (default: wrapping tags with an inset outline) | foot (flush stamps along a picture's foot) | fit (14px chips across a picture's width that say the whole name, else the three-letter code, else the letter, by the room each has).
  - prop stamps - The stamps (`McAspectStamp`: `label`, `fill`, `ink`, and for fit `code`, `letter`).
- `<mc-bar-chart>`: A row of bars (`mc-chart-bar`) with a label under each, as tall as their count against the largest (never under 2px); the bars marked `highlight` are red, the rest ink with an outline.
- `<mc-button>`: The client's `McButton` as a web component: the same kinds and states, pressed only by a tap (press and release on it, nothing scrolled between: `shared/tap.ts`), never by the lift that ends a swipe.
  - attr kind - primary | secondary | quiet | onInk | rail (a tab cell: parchment, an ink fill when selected) | tab (a page's tab on an ink bar: dark at rest, the page's own paper when selected)
  - attr selected - The control's on / chosen state.
  - attr hug - The button is as wide as its word (a chip): the label is never shrunk to fit, the button pads it instead.
  - attr still - No label slide when a glyph makes room (reduced motion).
  - attr disabled - Unavailable: kept in place, dimmed, presses do nothing. `reason` says why, as a tooltip.
  - attr pressable - With `disabled`: still dimmed, but a tap raises `mc-press` (the screen says why it does nothing).
  - attr framed - The inner paper frame an "on" switch carries.
  - attr display - A Bangers label.
  - attr plain - A label in its own case, with no tracking (a row title, as against the capitals of a label).
  - attr row - A call to action with a second line: the label at the left over `subtitle` (`subtitle-label`: a small tracked caption), a `chevron` at the right.
  - attr tabbable - In the browser's Tab order with a focus ring, for a page with no focus route (the room server's admin panel).
- `<mc-card-art>`: A card's picture (a scan fitted whole, or a hero's face cropped) that says "a card is here": a mouse over it raises the card hover events and a hold or right-click raises Inspect (`watchCard`), which the client wires to the popover and to the Inspect screen.
  - attr card-id - The card this stands for; empty: no hover and no Inspect.
  - attr frame - The ink frame's width in px (2; 0 for none).
  - attr ground - spent | ink | parchment (parchment).
- `<mc-card-sections>`: A deck's own cards as a scrolling list of sections: a titled row of face tiles (an identity's faces, a multi-faced card's), a titled grid of card cells (cost pip, name and type, the scan, a short strip of rules, a "x2" copies badge) and plain notes.
- `<mc-chart-bar>`: One column of a bar chart: a bar as tall as its share of the largest count (never under 2px) over its label.
- `<mc-confirm-prompt>`: A yes/no pop-up: a dialog with a title, a sentence and a row of buttons (End your turn?, Unlock this by hand?, and in the ink tone Pause's Concede).
  - attr tone - paper (default) | ink: the destructive confirm over Pause, bold sentence and Bangers buttons, above the sheet it covers.
  - attr locked - A tap on the scrim answers nothing.
  - attr alert - The box is an alertdialog.
  - attr label - The box's assistive name when it has no heading.
- `<mc-credits-list>`: The Art & Credits screen's scrolling list: the fan-project notice, then a titled section per group, each entry a boxed row.
  - attr phone - The phone layout's smaller section titles.
- `<mc-deck-details>`: One deck's panel: a framed body that scrolls (the hero's picture, its names and standing in words, a cost chart, boxed counts and the cards by group) over a footer of "Use this deck", "Edit deck" and "Close". Built from `mc-picture-tile`, `mc-section-header...
- `<mc-deck-grid>`: A tile's picture is this share of its width tall; the words under it take `--mc-tile-words`.
- `<mc-deck-row>`: One deck on a list: its hero picture (a card picture), its name, aspect stamps, where it came from, whether it is legal in words and its action button; with `model.listing` a list entry (an `mc-media-row` deck look under one press target); with `look="seat"` the deck part of a room's seat.
  - attr look - row (default) | seat: frameless, a 56px picture (a "?" frame for `model.blank`), `eyebrow` over the name, the detail and `lines` under it.
  - prop model - The deck (`McDeckRowModel`).
  - slot words - After the words (seat look): who holds the seat, a note.
  - slot actions - At the right, in place of the action button (seat look).
- `<mc-dialog>`: A paper box with a 4px ink border over a scrim that dims the screen under it: a heading, a body that scrolls natively and a footer.
  - attr heading - The title, already translated; none draws no heading (a pop-up whose first line is its own).
  - attr width - The box's widest, px (520).
  - attr tall - The box fills the height (a long list) instead of sizing to its body.
  - attr tone - paper (default) | ink: an ink box with paper words, a paper frame and a red top edge (a destructive confirm).
  - attr locked - A tap on the scrim does nothing (a confirm that must be answered).
  - attr alert - The box is an alertdialog.
  - attr label - The box's assistive name when it has no heading (the sentence).
  - cssprop --dialog-width - The box's widest (set from `width`); --dialog-pad the box padding (16px); --dialog-inset the gap round the box (24px, 8px on a phone).
  - slot - The body: scrolls when it outgrows the box.
  - slot footer - Buttons under the body.
- `<mc-donut-chart>`: A ring of arcs, each as long as its share of the whole in its own colour, edged in ink inside and out, with words in the hole.
- `<mc-empty-state>`: What a list says when it has nothing to show: still reading, nothing yet, nothing matches.
  - attr message - The sentence, already translated.
  - attr detail - An optional smaller line under it.
  - attr size - The message's font size in px (14).
  - attr align - start (default) | center.
  - attr dim - Fainter, for "loading" rather than "none".
- `<mc-filter-bar>`: (see its README)
- `<mc-filter-chip>`: A toggle chip: a tag (or a creator, or Clear) that narrows a list.
  - attr label - The chip name, already translated.
  - attr count - How many items it matches (shown when it is not chosen; none when absent).
  - attr count-always - Show the count on a chosen chip too ("✓ tag 3").
  - attr selected - Chosen.
  - attr disabled - Unavailable; `reason` says why, as a tooltip.
  - attr mark - Puts "✓ " before a chosen chip name (on by default; off for a chip with its own mark, like "by X ✕").
  - attr size - The label size in px (11).
  - attr hug - The chip is as wide as its word (a row of chips that wrap), with room each side; the word is never shrunk.
  - attr value - What `mc-activate` reports as `detail.key`.
- `<mc-first-player-token>`: A fade to the new place for the player who asks for less motion: short, and nothing else moves.
  - attr src - The token art's URL; with none, or one that fails, a red disc says "1st".
  - attr label - The disc's words ("1st"), already translated.
- `<mc-game-log>`: How near the bottom counts as at the bottom: sub-pixel scroll positions and the scrollbar's rounding.
- `<mc-glyph>`: The fold's durations, as the Phaser glyph's `glyphOpenness` ran them.
  - attr still - No open / close transition (reduced motion).
- `<mc-hint-button>`: The room between the glyph and the word.
  - attr kind - As `mc-button`.
  - attr label - The word, already translated.
  - attr selected - On.
  - attr disabled - Unavailable (dimmed); `reason` is its tooltip.
  - attr pressable - With `disabled`: a tap still raises `mc-press`.
  - attr steady - Keeps an open glyph's room while it is folded or gone.
  - attr display - A Bangers label.
  - attr plain - A label in its own case.
  - attr hug - The button is as wide as its word (and glyph), never shrinking the word (a Back button).
- `<mc-keyword-card>`: One bordered keyword or status card (the Rules reference pane, a card's Inspect): the term, its definition, and "On <card>." for the first card that carries it; a status (Stunned, Confused, Tough) is filled in its own colour. The card is the control: a tap raises `mc-pressed` with `{ type: "keyword", id }`.
  - prop keyword - The card (`KeywordCardInput`).
  - attr tone - plain | stunned | confused | tough (reflected from the keyword).
- `<mc-language-menu>`: What the card language button opens: a dropdown of languages under the button, or on a native install the "Other languages" note with its links.
  - attr phone - A phone layout (reflected from the model).
- `<mc-language-option>`: One row of the card language list: the language's name as a button, the current one marked.
- `<mc-line-list>`: Titled groups of one-line entries, each with its count at the right: a deck's cards by group.
- `<mc-list-row>`: One row of a list, in one of two shapes: - **Badge row** (`model`, `McListRowModel`): a round badge, a title and a detail line.
  - attr heavy - The heavier frame (picture row).
  - attr activate-key - The key `mc-activate` carries; with none the row takes no press of its own.
  - attr rich - Reflected: the row is a picture row.
  - slot trailing - The control at the right of a row: a picture row's Pick button, or a badge row's own control.
- `<mc-log-line>`: One line of a log: a tag column (a beat such as "R3.2", or a round such as "2.04") and the words hanging beside it. The one line of the pause log's moments and of a card's history in Inspect; not `mc-game-log`, the table's docked log panel.
  - attr tag - The beat or round.
  - attr text - The words.
  - attr look - log (default: a flat line, or with an Undo target outlined, marked ↶ and a full touch target tall) | history (a ruled line, `role="listitem"`).
  - attr data-stop - The Undo target's focus stop key (log look); none: no target.
  - prop action - What a tap on an Undo target raises (null: none); the line is only a stop and a press with one.
- `<mc-media-row>`: A framed row led by a picture (an `mc-picture-tile`, or a letter on ink while it has none), in two looks: - **pack** (default): a portrait picture at the left, then a title, a meta line, a summary (two lines at most), and along the foot a small note and a s...
  - attr card-id - The card the picture stands for: a mouse over the picture opens the card popover, a hold inspects (`cardFace` for a face other than the default).
  - attr heading - The title.
  - attr meta - The line under it.
  - attr summary - Up to two lines (pack look).
  - attr foot - A note at the foot, left.
  - attr badge - The state badge words (a mark and a word, never colour alone).
  - attr solid - The pack badge is the call to action (a red fill) rather than an outline.
  - attr src - The picture URL; empty for none.
  - attr letter - What the picture box says in big faint type while it has no picture (the pack initial).
  - attr focus-x - Where the subject sits across the picture, 0 to 1 (`fit="cover"`).
  - attr focus-y - Where the subject sits down the picture, 0 to 1 (`fit="cover"`).
  - attr focus-centered - The crop is centered on the focal point (a hero focus.json) instead of a share of the overflow.
  - attr fit - contain (default in the pack look) | cover (the deck look always crops).
  - attr look - pack (default) | deck.
  - attr art-width - The picture width in px (the pack look is 5:7 when 0).
  - attr group - A label above the card (deck look).
  - attr group-height - The height the group label takes from the top (16).
  - attr selected - The chosen row (deck look).
  - attr alert - A problem row (deck look).
  - attr dim - A faded row (deck look).
- `<mc-pool-card>`: One card of a card pool, as the Collection's grid and the deck builder's Card view both draw it: the scan, a cost pip, the name and a caption, a heavier red frame while the deck holds a copy, and a `controls` slot under the face.
  - attr variant - flat (default, the Collection) | boxed (an ink box with a controls strip, the builder).
  - attr dimmed - A card the deck cannot hold (another aspect's search match): dimmed, dashed frame.
  - attr show-count - Also mark the copies as "x2" on the picture.
  - slot controls - Under the face, outside the tap area.
- `<mc-picture-card>`: A shelf card: an `mc-picture-tile` over its words, in one ink frame.
  - attr art-height - The picture height in px; 0 (default) fills the card above the model caption strip.
  - attr art-ratio - With no `art-height`: the picture's height as a share of the card's width (0.66), in CSS, so a grid
  - attr heavy - The heavier frame.
  - attr paper - A paper ground instead of parchment.
  - attr selected - The chosen card: a 4px red frame (the screen also says so in words, in the chip).
  - attr activate-key - The key `mc-activate` carries; with none the card takes no press of its own.
  - attr stop-key - The screen focus stop for this card (`data-stop` on its press button, read by `focusStopsOf`); the
  - attr card-id - The card the picture shows: the mouse over the card raises `mc-card-hover` and `mc-card-hover-end`
  - attr inspect-key - With an `activate-key`: a press-and-hold or a right-click raises `mc-inspect` with this key (the
- `<mc-picture-tile>`: A picture in a frame and nothing else: the file loads when it scrolls near (`loading="lazy"`), fills the box cropped around a focal point (or fits whole with `fit="contain"`, a card scan), and says `missing` in a word when there is no picture or it fails to...
  - attr card-id - The card the picture stands for: with one the tile is a card picture (`watchCard`): a mouse over it raises `mc-card-hover`, a hold `mc-card-inspect` (`cardFace` for a face other than the default).
  - attr src - The picture's URL; empty for none.
  - attr missing - What the box says while there is no picture, already translated.
  - attr fit - cover (default) | contain.
  - attr frame - The ink frame's width in px (2; 0 for none).
  - attr ground - spent (default) | ink | parchment: what shows behind and round the picture.
  - attr dim - A gray, faded ghost of the picture on its ground (a locked tile).
  - attr letter - `missing` is one letter drawn big and faint (a pack initial) rather than a small caption.
- `<mc-popup-button>`: A pop-up's button: an `mc-button` that reports its press as `mc-activate`, with the key or pad glyph hung on it while a keyboard or pad is the input in use.
- `<mc-progress-bar>`: A thin outlined track with a Hero Red fill, for how far along something is (the rank toward the next, an achievement's count).
  - attr fraction - 0 to 1.
  - attr label - The accessible description, already translated.
  - cssprop --mc-progress-height - The track's height.
- `<mc-qr-code>`: A QR code drawn as one SVG path, scaled to the room it has, with a four-module quiet zone in the paper colour so a phone camera reads it on any ground.
  - attr label - What the code is, as assistive text (the link it opens).
- `<mc-report-issue>`: The dialog behind the Report button: take a screenshot, save the log, tell us about it.
  - attr columns - 1 or 2 (reflected from the model).
  - attr phone - A phone layout (reflected).
- `<mc-report-step>`: One numbered step of "Report an issue": a heading, what to do in a sentence or two, and rows of buttons.
  - attr phone - A phone's smaller type (reflected).
- `<mc-search-field>`: A real `<input>` in the panel for a screen search (a rulebook, a deck list, the deck builder): a placeholder, a clear button, and one debounced `mc-search` event with the text.
  - attr value - The text.
  - attr placeholder - What it says while empty, already translated.
  - attr focus-placeholder - What it says while empty and focused (a Steam pad: "Steam + X opens the keyboard"); optional.
  - attr clear-label - The clear button accessible name, already translated.
  - attr clear-stop - The clear button focus stop key (`data-stop`); none when empty.
  - attr debounce - The typing pause in ms (200).
  - attr max-length - The longest text in characters (0: no limit).
  - attr clearable - Shows the clear button while there is text (on by default).
  - attr keep-focus - Enter does not take the caret out (a field that submits, like an import link).
  - attr escape-clears - Escape empties a filled field (firing `mc-search` at once) before it leaves an empty one.
  - attr size - The typed text px size (16: a phone browser zooms in on anything smaller).
- `<mc-search-toggle>`: A square button with a magnifier that shows or hides a search field (a phone's roster gets the row back).
  - attr label - The accessible name, already translated.
  - attr selected - The field is shown or filled.
- `<mc-section-header>`: A Bangers heading with a rule: the title of a block in a list or a panel (the lobby's "The table", the Trophy Room's families).
  - attr label - The heading, already translated (drawn in capitals).
  - attr count - What is under it, already worded; none when empty.
  - attr size - The heading's font size in px (0: the default for its look, 17 inline, 24 underlined, 13 small).
  - attr level - large (default) | small | caption: a small heading is the body face, bold, with a hairline rule; a caption is a tiny capitals
  - attr rule - Draws the rule after the heading (on by default; assign `false` for a bare heading).
  - attr underline - Puts the rule under the row, with the count at its right end, instead of in line.
- `<mc-segment-bar>`: A stacked bar: each part as wide as its share of the whole, in its own colour, with an ink frame.
- `<mc-shelf-roster>`: How far outside the box a tile may be and still load its picture, px: a tile loads when a finger's flick or a few arrow presses away, so the first screen fetches the pictures it shows and not every shelf's.
- `<mc-stat-tile>`: One boxed fact, in six variants of the one frame: `count` (a boxed count), `small`, `figures`, `split`, `record` and `portrait` (the Stats Overview tiles).
  - attr variant - count (default) | small | figures | split | record | portrait.
  - attr text - count: the words in the box.
  - attr label - The caption (every variant but count).
  - attr layout - portrait: hero | stack.
  - attr dark - The ink ground with paper words.
  - attr data-stop - The tile focus stop (nothing to press).
  - cssprop --stat-value-size - small: the headline's size (24px); --stat-detail-wrap: `normal` lets the line under it wrap.
- `<mc-stat-tiles>`: Boxed counts (`mc-stat-tile`) in rows of equal-width cells.
- `<mc-tab-rail>`: A recessed strip of equal cells (`mc-button` kind `rail`), the chosen one an ink fill, with an optional count badge on a tab that has news.
  - attr selected - The chosen tab's id.
  - attr look - rail (default) | page: tabs on an ink bar over a paper page, each as wide as its word needs, the chosen one the page's own paper (`mc-button` kind `tab`).
  - attr prefix - Put before a tab's id in its cell's `data-key` and in the key `mc-activate` reports ("tab:").
  - attr size - The cells' label size in px (0 keeps the button's own).
- `<mc-text-field>`: A real `<input>` (one line) or `<textarea>` (`multiline`) in the panel, for a pasted decklist, a link or a name.
  - attr value - The text.
  - attr placeholder - What it says while empty, already translated.
  - attr multiline - A textarea.
  - attr size - The typed text px size (16: a phone browser zooms in on anything smaller).
  - attr maxlength - The longest text in characters (0: no limit).
  - attr submits - Enter in a one-line field also raises `mc-submit` (a name or a code the screen acts on).
  - attr type - text (default) | email | password.
  - attr label - The accessible name where it differs from the placeholder; `description` and `invalid` say the rest to assistive technology.
  - cssprop --mc-field-line, --mc-field-focus - The outline (ink) and the focused outline (Hero Red).
- `<mc-tip-chip>`: A filter chip that may carry a second segment, a button of its own (the aspect chips' "i"), whose press opens a tip about the chip rather than filtering by it.
  - attr label - The chip's name, already translated.
  - attr count - How many items it matches, shown while it is not chosen; none when absent.
  - attr selected - Chosen.
  - attr disabled - Unavailable; `reason` says why, as a tooltip.
  - attr reason - The tooltip of a disabled chip.
  - attr mark - A check before a chosen chip's name (on by default).
  - attr size - The label size in px (11).
  - attr value - What the events report as `detail.key`.
  - attr info-label - The "i" segment's accessible name; no segment while empty.
  - attr info-open - The "i" is chosen (its tip is open).
  - attr stop - The body's focus stop key (`data-stop`).
  - attr info-stop - The "i"'s focus stop key.
- `<mc-tip-plate>`: An aspect's tip on an ink plate: its name, tagline and one-line tip, a caution rule and a link to its lesson, with an arrow toward the control it explains.
  - attr heading - The aspect's name, already translated.
  - attr tagline - The line under the name.
  - attr body - The short tip.
  - attr link-label - The lesson link's words ("Aspects ▸").
  - attr link-reason - Why the link is not live ("Coming soon"), shown beside it; empty with a live link.
  - attr link-available - The link is live (a press raises `mc-tip-link`).
  - attr link-stop - The link's focus stop key (`data-stop`).
- `<mc-toast>`: A short note at the foot of the screen (a link copied, why an action failed).
  - attr text - What it says, already translated.
  - cssprop --mc-toast-bottom - How far it floats above the parent's bottom edge (16px).
- `<mc-top-bar>`: The panel layer around a node, climbing out of shadow roots, or null (a bar made outside one).
  - attr variant - `back` (a boxed Back button, the default), `close` (a drawn ×, as the learning screens have) or `close-word` (a boxed word at the bar's right end, as Settings has).
  - attr back-label - The Back button word, or the close × 's accessible name; no control when empty.
  - attr back-stop - The `data-stop` key of that control ("back", or "close" in the close variant).
  - attr back-name - The control's accessible name when its label is a bare arrow ("◂"); the label otherwise.
  - attr heading - The page title, already translated.
  - attr eyebrow - A small uppercase line over the title, already translated.
  - attr subtitle - A small line under the title, already translated.
  - attr right - The small caption at the right edge, already translated.
  - attr compact - A phone's smaller bar (a 22px title, 12px padding, a glyph-less Back).
  - attr italic - The title set in italics (Seats, Decks).
  - attr steady - The worded close keeps its glyph's room while the glyph is away.
  - attr tone - `ink` (the ink bar, the default) or `paper` (no ground of its own: a page heading on the paper, as the Deck builder's).
  - slot end - What sits at the bar's right end (a button, a progress strip): it keeps its own width.
  - cssprop --mc-top-bar-height - The bar's minimum height (60px, 52px compact).
  - cssprop --mc-top-bar-title-size - The title's size (28px, 22px compact).
- `<mc-track-row>`: One song in a list: a red disc (a play triangle, or a note while it plays), the title and where it plays.
  - attr heading - The song's title, already translated.
  - attr where - Where it plays in the game, already translated.
  - attr playing - This is the song that is playing: an ink row with a note on its disc (reflected).
  - attr data-stop - Its focus stop's key.
- `<mc-volume-slider>`: A press that moves this far is a drag (sideways) or the page's scroll (up or down).
  - attr value - 0 to 100.
  - attr heading - The row's title; none: the bare slider.
  - attr detail - The line under the title.
  - attr dimmed - Faded but still adjustable.
  - slot preview - A live sample shown before the slider on a row with a heading.
  - attr down-stop - The `data-stop` key of the - button ("volume-down").
  - attr up-stop - The `data-stop` key of the + button ("volume-up").
- `<mc-windowed-list>`: The rows built above and below the viewport, so a scroll shows items already in place.
  - attr count - How many items.
  - attr row-height - One row's height in px (items in the same row share it).
  - attr columns - Items per row (1).
  - attr column-gap - The gap between items of a row, px.

### layout

- `<mc-section-heading>`: A section's Bangers heading with its rule running on, and an optional label at the right end; the heading shrinks to its ellipsis, never over the label.
  - attr label - The heading, already translated.
  - attr right - The label at the right end (capitals), or none.
  - attr onink - Draws in paper on an ink ground.
  - attr stacked - The right label drops under the heading.
  - cssprop --mc-heading-size - The heading's size (19px).
  - slot - A control at the row's end.
- `<mc-stamp>`: A small capitals tag on a flat fill: WIN, LOSE, NEXT, RECOMMENDED, or a lesson's name in a chip.
  - attr label - The word, already translated.
  - attr tone - heal | red | caution | ink | parchment (default) | outline: the fill and the ink on it.
- `<mc-step-ticks>`: A strip of `count` equal ticks, the first `filled` of them in caution yellow: where the player is in a run of steps.
  - attr count - How many ticks.
  - attr filled - How many are filled, from the first.
  - attr label - The strip's accessible name, already translated.
- `<mc-term-text>`: How long a mouse may be off a word and its tip before the tip closes: time to cross the gap between them.
  - attr stop-prefix - What a term's focus stop key starts with (`term:`).
  - attr link-stop - The open tip link's focus stop key (`tip-link`).
- `<mc-term-tip>`: A glossary definition on an ink plate under (or over) the word it explains: the term's name, one definition and a caution-ruled link to the rules glossary, with an arrow at the word.
  - attr heading - The term's name, already translated.
  - attr body - The definition (with its source), already translated.
  - attr link-label - The glossary link's words.
  - attr link-stop - The link's focus stop key (`data-stop`).

### reader

- `<mc-reader>`: The frame of a reading screen (a book, a rules reference, a comic): a bar across the top, an optional toolbar, then a side pane (the contents) beside a main pane (the text) with an optional foot under it.
  - attr wide - The side pane sits beside the main pane.
  - attr pane - Narrow only: `side` or `main`, the one shown.
  - attr no-side - There is no side pane.
  - slot bar - The ink bar.
  - slot toolbar - A full-width row under the bar (tabs, a search).
  - slot side - The contents.
  - slot main - The text.
  - slot foot - A row under the text.
- `<mc-search-hits>`: A search field with the list of what it found under it.
  - slot after - Between the field and the list.
- `<mc-toc>`: (see its README)

The tab and the music, language and report buttons are drawn once, by `<mc-chrome-layer>` (`dom/chrome-layer.ts` mounts it in
the panel layer above every page), never by a screen and never as canvas objects a panel has to be cut around. The chrome scenes
only place them (`ui/chrome-state.ts`); a button's press goes back to its scene.
