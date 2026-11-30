import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
// src/components/learn/shared/learn-events.types.ts
/**
* What the learning screens' elements raise (How to win, How to play, the guide chooser): one `mc-learn` event, bubbling
* and composed, whose detail says what the player did. The scene listens on the page element and acts. One name for all of
* them so the panel region can hold them back while its scene is not taking input (`GUARDED_EVENTS`).
*
* Focus stops (`data-stop`) keep the names the specs and the pad route use: How to win has `close`, `term:<id>`,
* `tip-link`, `tell-me-more`, `start-the-fight`; How to play has `close`, `lesson:<id>`, `aspect:<aspect>`, `reference`,
* `box:<id>`, `continue-learning`; the guide chooser has `option:<value>`, `back`, `suit-up`.
*/
var LEARN_EVENT = "mc-learn";
/** The event for `detail`, ready to dispatch. */
var learnEvent = (detail) => new CustomEvent(LEARN_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/learn/shared/learn-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against LearnEventDetail). */
var LEARN_FEATURE = defineFeature(LEARN_EVENT, {
	close: {},
	"tell-more": {},
	start: {},
	glossary: { heading: ["string"] },
	tip: { open: ["boolean"] },
	lesson: { id: ["string"] },
	aspect: { aspect: ["string"] },
	reference: {},
	box: { id: ["string"] },
	continue: {},
	option: { value: oneOfAt()([
		"full",
		"hints",
		"off"
	]) },
	back: {},
	"suit-up": {}
});
// src/components/learn/shared/LearnElement.ts
/** What a pressed action means to the learning screens (null: nothing). A bare `close` is the bar's ×. */
function learnDetailOf(action) {
	if (action === "close") return { type: "close" };
	if (typeof action === "object" && action !== null && "type" in action) return action;
	return null;
}
/**
* The base of the learning screens' section elements. The relay turns what the generic controls raise (`mc-pressed`
* from a chip, row or card, `mc-term-glossary` and `mc-term-tip-change` from the term text) into the one `mc-learn`
* event: the control knows nothing of the screen. A section that has a plain `mc-button` raises its own with `emit`.
*/
var LearnElement = class extends FeatureElement {
	feature = LEARN_FEATURE;
	pressRelay = {
		detailOf: learnDetailOf,
		also: {
			"mc-term-glossary": (event) => ({
				type: "glossary",
				heading: event.detail.heading
			}),
			"mc-term-tip-change": (event) => ({
				type: "tip",
				open: event.detail.id !== null
			})
		}
	};
};
export { learnEvent as n, LearnElement as t };
