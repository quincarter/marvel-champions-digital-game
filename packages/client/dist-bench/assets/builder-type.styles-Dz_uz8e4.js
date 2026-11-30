import { X as i } from "./dom-ring-DIjOu6gq.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
// src/components/deck-builder/shared/deck-builder-events.types.ts
/**
* Everything the deck builder's elements say to the scene: one `mc-deck-builder` event (bubbles and composed) whose
* `detail` is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input.
* The scene answers each with a new model; no element holds state of its own beyond what is being typed.
*/
var BUILDER_EVENT = "mc-deck-builder";
/** Not a press, so not guarded: the page drew, and the focus stops may have changed. */
var BUILDER_RENDERED = "mc-deck-builder-rendered";
// src/components/deck-builder/shared/deck-builder-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against DeckBuilderEventDetail). */
var BUILDER_FEATURE = defineFeature(BUILDER_EVENT, {
	back: {},
	"identity-search": { text: ["string"] },
	"pick-hero": { id: ["string"] },
	"hero-inspect": { id: ["string"] },
	start: { id: ["string", "null"] },
	"start-back": {},
	"identity-card": {},
	aspect: { aspect: ["string"] },
	"aspect-info": { aspect: ["string"] },
	"aspect-hover": {
		aspect: ["string"],
		over: ["boolean"]
	},
	"tip-hover": { over: ["boolean"] },
	"tip-close": {},
	"tip-link": { aspect: ["string"] },
	name: { text: ["string"] },
	tab: { tab: oneOfAt()([
		"deck",
		"pool",
		"games"
	]) },
	"rail-tab": { tab: oneOfAt()(["deck", "games"]) },
	"chart-tab": { tab: oneOfAt()(["curve", "odds"]) },
	show: { key: oneOfAt()(["hideHero", "hideBasic"]) },
	"type-filter": { id: ["string"] },
	quick: { id: ["string"] },
	trait: { dir: oneOfAt()([1, -1]) },
	"pack-step": { dir: oneOfAt()([1, -1]) },
	"pack-pick": {},
	"cycle-pick": {},
	sort: {},
	then: {},
	"filters-toggle": {},
	search: { text: ["string"] },
	"search-help": {},
	"pool-view": {},
	add: { cardId: ["string"] },
	remove: { cardId: ["string"] },
	open: {
		cardId: ["string"],
		face: [
			"string",
			"null",
			"undefined"
		]
	},
	odds: { part: oneOfAt()([
		"group-prev",
		"group-next",
		"fewer",
		"more",
		"opening"
	]) },
	reward: {
		cardId: ["string"],
		included: ["boolean"]
	},
	"deck-sort": {},
	review: {},
	precon: {},
	clear: {},
	delete: {},
	freeze: {},
	save: {},
	"games-step": { dir: oneOfAt()([1, -1]) },
	"games-source": { source: oneOfAt()(["everyone", "yours"]) },
	"games-share": {},
	"help-use": { query: ["string"] },
	"help-copy": {
		index: ["number"],
		query: ["string"]
	},
	"pick-all": {},
	"pick-toggle": { id: ["string"] },
	"sheet-close": {}
});
// src/components/deck-builder/shared/BuilderElement.ts
/**
* The base of the deck builder's elements: the one `mc-deck-builder` event, the tap rule (`tapPart`) and the ways a
* part says its press. Presses go through `mc-button` / `mc-chip` / `onTap`, which answer the focus route's `click()`
* and ignore the lift that ends a swipe.
*/
var BuilderElement = class extends FeatureElement {
	feature = BUILDER_FEATURE;
	/** A handler that raises `detail` and keeps the part's own event (`mc-press`) from going any further. */
	send(detail) {
		return (event) => {
			event?.stopPropagation();
			this.emit(detail);
		};
	}
};
// src/components/deck-builder/shared/builder-type.styles.ts
/** The deck builder's own type scale, over the shared layers: the small capital label over a group, and the note. */
var BuilderTypeStyles = i`
  .label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
    line-height: 1.2;
    margin: 0 0 6px;
  }
  .note {
    font-size: var(--mc-small-11, 11px);
    line-height: 1.35;
    opacity: 0.75;
  }
  [data-stop] {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
`;
export { BUILDER_RENDERED as i, BuilderElement as n, BUILDER_EVENT as r, BuilderTypeStyles as t };
