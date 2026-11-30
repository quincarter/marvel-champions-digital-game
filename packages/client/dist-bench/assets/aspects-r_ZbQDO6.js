import { Gc as starterDeckId, Rc as cardId } from "./src-CjKF1qqL.js";
/**
* One entry per playable aspect, plus Basic. In §5.4's table order, with 'Pool after the four Core aspects.
*/
var ASPECT_GUIDES = [
	{
		aspect: "justice",
		name: "Justice",
		tagline: "Thwarting — keeps threat off the scheme",
		whatItsFor: "Justice is about [[thwart|thwarting]]: clearing [[threat|threat]] before it piles up. It's the balanced, steady aspect, trading a bit of everything else for control over the [[mainScheme|main scheme]].",
		pickItWhen: ["The villain schemes fast, or adds [[sideScheme|side schemes]] that punish you for ignoring them.", "You want a good first aspect for learning the round loop — it rewards steady play over big swings."],
		signatureCardCodes: [
			cardId("01060"),
			cardId("01061"),
			cardId("01058")
		],
		preconId: starterDeckId("core-spider-man-justice"),
		tipLine: "Pick it when the villain schemes fast. A steady first choice."
	},
	{
		aspect: "aggression",
		name: "Aggression",
		tagline: "Attacking and brawling",
		whatItsFor: "Aggression is about [[attack|attacking]]: burst damage, clearing minions, and racing the villain down before he finishes his scheme. It spends resources on hitting hard rather than on staying safe.",
		pickItWhen: ["You want to end the fight fast, before the villain's threat catches up.", "The scenario floods the board with minions that need clearing."],
		signatureCardCodes: [
			cardId("01053"),
			cardId("01054"),
			cardId("01050")
		],
		preconId: starterDeckId("core-she-hulk-aggression"),
		tipLine: "Pick it to end fights fast or clear lots of minions."
	},
	{
		aspect: "leadership",
		name: "Leadership",
		tagline: "Allies — a wider board",
		whatItsFor: "Leadership is about [[ally|allies]]: it fields more of them, and makes them hit harder and stay in play longer. Allies soak attacks, [[thwart|thwart]] and chip in damage every round on top of your own turn.",
		pickItWhen: ["Your hero likes a wide board rather than going it alone.", "You want extra bodies to [[defend|defend]] with, so no single hit falls on you."],
		signatureCardCodes: [
			cardId("01074"),
			cardId("01070"),
			cardId("01067")
		],
		preconId: starterDeckId("core-captain-marvel-leadership"),
		tipLine: "Pick it when your hero likes a wide board of allies."
	},
	{
		aspect: "protection",
		name: "Protection",
		tagline: "Defending and healing",
		whatItsFor: "Protection is about [[defend|defending]] and healing: blocking attacks, preventing damage before it lands, and staying alive through a long fight rather than racing to end it.",
		pickItWhen: ["The villain hits hard, or your hero has low HP or DEF.", "You're the team's tank in a multiplayer game, keeping attacks off allies who can't take them."],
		signatureCardCodes: [
			cardId("01077"),
			cardId("01081"),
			cardId("01076")
		],
		preconId: starterDeckId("core-black-panther-protection"),
		tipLine: "Pick it when the villain hits hard or your hero is fragile."
	},
	{
		aspect: "pool",
		name: "'Pool",
		tagline: "Big swings, at a price",
		whatItsFor: "[[poolAspect|'Pool]] is the fifth aspect, from the Deadpool pack: chatty [[ally|allies]], odd events and upgrades that heal or hit hard, and a few that cost you something. It counts as an aspect everywhere a card asks for one.",
		pickItWhen: ["You want a deck with bigger swings and a sense of humor, and can live with a few risks.", "Choosing 'Pool puts one Crisis of Infinite Deadpools in the encounter deck; when it is revealed, Dreadpool and his side scheme enter play and the rest of the Dreadpool set is shuffled in. 'Pool cards in another aspect's deck don't."],
		signatureCardCodes: [
			cardId("44013"),
			cardId("44017"),
			cardId("44029")
		],
		preconId: starterDeckId("deadpool-pool"),
		tipLine: "Pick it for wild, risky cards. Choosing 'Pool shuffles one Crisis of Infinite Deadpools into the encounter deck. When it is revealed, Dreadpool and his side scheme come into play, and the rest of the Dreadpool set is shuffled in."
	},
	{
		aspect: "basic",
		name: "Basic",
		tagline: "Cards with no aspect, open to any deck",
		whatItsFor: "Basic cards carry no aspect: [[resource|resource]] cards, allies and staples any hero can run alongside whichever aspect they've picked. Any deck may include them; none is required.",
		pickItWhen: ["Whenever a card fits: Basic cards go in alongside your chosen aspect, never instead of it, and none is required."],
		signatureCardCodes: [],
		preconId: null,
		tipLine: "Any deck may add these alongside its aspect cards; none are required."
	}
];
/** Looks up one aspect's guide by `CoreAspect`, or `undefined` if it has none (every aspect has one now). */
function aspectGuideOf(aspect) {
	return ASPECT_GUIDES.find((guide) => guide.aspect === aspect);
}
/** The dev route's `?aspect=` value: the guide it names, Justice when missing or unknown (every aspect with a guide is accepted). */
function devAspectOf(raw) {
	const found = raw ? ASPECT_GUIDES.find((guide) => guide.aspect === raw) : void 0;
	return found ? found.aspect : "justice";
}
export { aspectGuideOf as n, devAspectOf as r, ASPECT_GUIDES as t };
