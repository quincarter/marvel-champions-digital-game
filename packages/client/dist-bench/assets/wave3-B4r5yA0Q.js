import { B as activeEncounterDeckId, Io as wildDeclarationFault, Lo as wildDeclarations, Po as requirementOf, Ro as wildTypeOptionId, Tt as mustPlayer, cc as playerId, di as sessionApply, fi as startSession, r as createGame, wt as mustInstance } from "./setup-DwgtlrGq.js";
import { Fc as unerrataedText, Mc as flat, Rc as cardId, Vc as encounterSetId, Wc as setCode, zc as cycleId } from "./src-CjKF1qqL.js";
// ../engine/src/testing/fixtures.ts
var base = (id, name) => ({
	id: cardId(id),
	name,
	setCode: setCode("stub"),
	cycleId: cycleId("stub"),
	collectorNumber: id,
	quantityInSet: 1,
	unique: false
});
var text = unerrataedText("");
function stubIdentity(spec) {
	return {
		...base(spec.id, spec.name ?? spec.id),
		type: "hero_identity",
		hp: spec.hp,
		obligationCardId: cardId(`${spec.id}-obligation`),
		nemesisEncounterSetId: encounterSetId(`${spec.id}-nemesis`),
		hero: {
			keywords: spec.heroKeywords ?? [],
			faceName: `${spec.name ?? spec.id} (hero)`,
			atk: spec.atk,
			thw: spec.thw,
			def: spec.def,
			handSize: spec.heroHandSize,
			text,
			abilities: spec.heroAbilities ?? [],
			traits: spec.heroTraits ?? []
		},
		alterEgo: {
			faceName: `${spec.name ?? spec.id} (alter-ego)`,
			keywords: spec.alterEgoKeywords ?? [],
			rec: spec.rec,
			handSize: spec.alterEgoHandSize,
			text,
			abilities: spec.alterEgoAbilities ?? [],
			traits: []
		}
	};
}
function stubAlly(spec) {
	return {
		...base(spec.id, spec.id),
		type: "ally",
		aspect: spec.aspect ?? "basic",
		deckLimit: 3,
		traits: spec.traits ?? [],
		keywords: spec.keywords ?? [],
		text,
		abilities: spec.abilities ?? [],
		cost: spec.cost,
		resourceIcons: spec.resourceIcons ?? { wild: spec.resources ?? 0 },
		atk: spec.atk,
		thw: spec.thw,
		hp: spec.hp,
		consequentialDamage: {
			attack: spec.consequentialAttack ?? 1,
			thwart: spec.consequentialThwart ?? 1
		}
	};
}
function stubUpgrade(spec) {
	return {
		...base(spec.id, spec.id),
		type: "upgrade",
		aspect: "basic",
		deckLimit: 3,
		traits: spec.traits ?? [],
		keywords: spec.keywords ?? [],
		text,
		abilities: spec.abilities ?? [],
		cost: spec.cost,
		resourceIcons: { wild: spec.resources ?? 0 }
	};
}
function stubResource(spec) {
	return {
		...base(spec.id, spec.id),
		type: "resource",
		aspect: "basic",
		deckLimit: 3,
		traits: [],
		keywords: [],
		text,
		abilities: spec.abilities ?? [],
		producesIcons: spec.produces ?? { wild: spec.icons }
	};
}
var villainStages = (stages) => {
	const [first, ...rest] = stages.map((stage, index) => ({
		stageNumber: index + 1,
		hp: stage.hp,
		atk: stage.atk,
		sch: stage.sch,
		...stage.dashedStats ? { dashedStats: stage.dashedStats } : {},
		...stage.infiniteHp ? { infiniteHp: true } : {},
		text,
		traits: stage.traits ?? [],
		keywords: stage.keywords ?? [],
		abilities: stage.abilities ?? []
	}));
	if (!first) throw new Error("stubVillain needs at least one stage");
	return [first, ...rest];
};
/**
* A villain deck. `back` makes its stage cards double-sided: side B, with its own title and the same number of
* stages (docs/phase7-wave1.md §1.3; Norman Osborn / Green Goblin).
*/
function stubVillain(spec) {
	const name = spec.name ?? spec.id;
	const front = {
		side: "A",
		name,
		stages: villainStages(spec.stages)
	};
	const sides = spec.back ? [front, {
		side: "B",
		name: spec.back.name,
		stages: villainStages(spec.back.stages)
	}] : [front];
	return {
		...base(spec.id, name),
		type: "villain",
		encounterSetIds: [],
		sides,
		...spec.startingSide ? { startingSide: spec.startingSide } : {}
	};
}
function stubMainScheme(spec) {
	const [first, ...rest] = spec.stages.map((stage, index) => ({
		stageNumber: index + 1,
		startingThreat: stage.startingThreat,
		targetThreat: stage.targetThreat,
		acceleration: stage.acceleration,
		icons: stage.icons ?? [],
		text,
		traits: [],
		keywords: stage.keywords ?? [],
		abilities: stage.abilities ?? [],
		aSide: {
			text,
			abilities: stage.aSideAbilities ?? []
		}
	}));
	if (!first) throw new Error("stubMainScheme needs at least one stage");
	return {
		...base(spec.id, spec.id),
		type: "main_scheme",
		encounterSetIds: [],
		stages: [first, ...rest]
	};
}
function stubTreachery(spec) {
	return {
		...base(spec.id, spec.id),
		type: "treachery",
		encounterSetIds: (spec.encounterSetIds ?? []).map((id) => encounterSetId(id)),
		boostIcons: spec.boostIcons ?? 1,
		...spec.starIcon === void 0 ? {} : { starIcon: spec.starIcon },
		traits: [],
		keywords: spec.keywords ?? [],
		text,
		abilities: spec.abilities ?? []
	};
}
// ../engine/src/testing/scenario.ts
var HERO = stubIdentity({
	id: "hero",
	hp: 10,
	atk: 2,
	thw: 2,
	def: 2,
	rec: 3,
	heroHandSize: 5,
	alterEgoHandSize: 6
});
var ALLY = stubAlly({
	id: "ally",
	cost: 2,
	atk: 2,
	thw: 1,
	hp: 3,
	resources: 1
});
var UPGRADE = stubUpgrade({
	id: "upgrade",
	cost: 1,
	resources: 1
});
var RESOURCE = stubResource({
	id: "res",
	icons: 1
});
var VILLAIN = stubVillain({
	id: "villain",
	stages: [{
		hp: flat(20),
		atk: 2,
		sch: 1
	}]
});
var MAIN_SCHEME = stubMainScheme({
	id: "scheme",
	stages: [{
		startingThreat: flat(0),
		targetThreat: flat(20),
		acceleration: flat(1)
	}]
});
var TREACHERY = stubTreachery({
	id: "treachery",
	boostIcons: 1
});
var DEFAULT_CARDS = [
	HERO,
	ALLY,
	UPGRADE,
	RESOURCE,
	VILLAIN,
	MAIN_SCHEME,
	TREACHERY
];
var repeat = (id, count) => Array.from({ length: count }, () => id);
var DEFAULT_DECK = [
	...repeat(RESOURCE.id, 12),
	...repeat(ALLY.id, 6),
	...repeat(UPGRADE.id, 6)
];
/**
* One identity card per seat. RRG "Unique" forbids two copies of the same identity at the
* table (`createGame` rejects it), so seats past the first get a re-titled clone of the
* requested identity — identical stats, HP and abilities, different title and alter-ego, so
* a multi-seat fixture stays a legal table without changing what the tests measure.
*/
function seatIdentities(identity, count) {
	return Array.from({ length: count }, (_, seat) => seat === 0 ? identity : {
		...identity,
		id: cardId(`${identity.id}-p${seat + 1}`),
		name: `${identity.name} p${seat + 1}`,
		hero: {
			...identity.hero,
			faceName: `${identity.hero.faceName} p${seat + 1}`
		},
		alterEgo: {
			...identity.alterEgo,
			faceName: `${identity.alterEgo.faceName} p${seat + 1}`
		}
	});
}
function defaultPick(state) {
	const choice = state.pendingChoice;
	if (!choice) return [];
	if (choice.prompt.kind === "declareDefender") return ["decline"];
	if (choice.prompt.kind === "reportFact" && choice.prompt.answer === "wholeNumber") return ["0"];
	if (choice.prompt.kind === "declareWildTypes") {
		const { pool, requirement, only } = choice.prompt;
		return (wildDeclarations(choice.prompt.wilds).find((types) => wildDeclarationFault(pool, types, requirementOf(requirement), only) === null) ?? []).map((type, index) => wildTypeOptionId(index, type));
	}
	if (choice.prompt.kind === "chooseCards" && choice.prompt.maxTotal) {
		const { values } = choice.prompt.maxTotal;
		return choice.options.map((o) => o.optionId).sort((a, b) => (values[a] ?? 0) - (values[b] ?? 0)).slice(0, choice.minSelections);
	}
	return choice.options.slice(0, choice.minSelections).map((o) => o.optionId);
}
/**
* Moves the first copy of `card` from `player`'s deck (or discard, or set-aside area) into their
* hand. Test-only state surgery so a test doesn't depend on the shuffle.
*/
function giveCard(state, player, card, exclude = []) {
	const wanted = cardId(card);
	const owner = mustPlayer(state, player);
	const matches = (i) => state.instances[i]?.cardId === wanted && !exclude.includes(i);
	const inHand = owner.hand.find(matches);
	if (inHand) return {
		state,
		id: inHand
	};
	const id = owner.deck.find(matches) ?? owner.discard.find(matches) ?? owner.setAside.find(matches);
	if (!id) throw new Error(`${player} has no ${card} in hand, deck, discard or set-aside area`);
	return {
		id,
		state: {
			...state,
			players: state.players.map((p) => p.playerId === player ? {
				...p,
				deck: p.deck.filter((i) => i !== id),
				discard: p.discard.filter((i) => i !== id),
				setAside: p.setAside.filter((i) => i !== id),
				hand: [...p.hand, id]
			} : p)
		}
	};
}
// ../engine/src/testing/drive.ts
/**
* Applies commands through a session (so the log replays), answering every pending choice with `defaultPick` before
* and after each command. Returns the session and every event, in order.
*/
function driveSession(session, deps, commands = [], pick = defaultPick) {
	let current = session;
	const events = [];
	const apply = (command) => {
		const result = sessionApply(current, command, deps);
		if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.message}`);
		current = result.session;
		events.push(...result.events);
	};
	const answer = () => {
		for (let guard = 0; current.state.pendingChoice && !current.state.outcome; guard++) {
			if (guard > 100) throw new Error("choices did not settle");
			const choice = current.state.pendingChoice;
			apply({
				type: "resolveChoice",
				playerId: choice.playerId,
				choiceId: choice.choiceId,
				selectedOptionIds: pick(current.state)
			});
		}
	};
	answer();
	for (const command of commands) {
		apply(command);
		answer();
	}
	return {
		session: current,
		events
	};
}
// ../engine/src/testing/wave3.ts
var P1 = playerId("p1");
var P2 = playerId("p2");
var copiesOf = (id, count) => Array.from({ length: count }, () => id);
/** A game past setup, at the first player's first turn. */
function gameAtFirstTurn(options) {
	const identities = seatIdentities(HERO, options.players ?? 1);
	const villain = options.villain ?? VILLAIN;
	const mainScheme = options.mainScheme ?? MAIN_SCHEME;
	const result = createGame({
		seed: options.seed ?? 21,
		cards: [
			...DEFAULT_CARDS,
			...identities.slice(1),
			villain,
			mainScheme,
			...options.cards
		],
		villainCardId: villain.id,
		mainSchemeCardId: mainScheme.id,
		encounterDeck: options.encounter ?? copiesOf(TREACHERY.id, 30),
		players: identities.map((identity, seat) => {
			const outsideFacts = options.outsideFacts?.[seat];
			return {
				identityCardId: identity.id,
				deck: [...DEFAULT_DECK, ...options.deck ?? []],
				...outsideFacts ? { outsideFacts } : {}
			};
		}),
		...options.scenarioRuleSpecs ? { scenarioRuleSpecs: options.scenarioRuleSpecs } : {},
		...options.pod ? { pod: options.pod } : {},
		...options.difficulty ? { difficulty: options.difficulty } : {}
	}, options.deps);
	if (!result.ok) throw new Error(result.error.message);
	return driveSession(startSession(result.state), options.deps).session.state;
}
/** Hands `player` a copy of `card` (test surgery), then plays it for 0 through a fresh session on that state. */
function playFree(state, deps, card, player = P1, more = []) {
	const given = giveCard(state, player, card);
	const { session, events } = driveSession(startSession(given.state), deps, [{
		type: "playCard",
		playerId: player,
		cardInstanceId: given.id,
		payment: [],
		attachToInstanceId: null
	}, ...more]);
	return {
		session,
		state: session.state,
		events
	};
}
/** Moves a player card from `player`'s deck, hand or discard straight into their play area, under their control. */
function playerCardIntoPlay(state, card, player = P1) {
	const given = giveCard(state, player, card);
	const seat = mustPlayer(given.state, player);
	return {
		id: given.id,
		state: {
			...given.state,
			players: given.state.players.map((p) => p.playerId === player ? {
				...p,
				hand: seat.hand.filter((id) => id !== given.id),
				playArea: [...seat.playArea, given.id]
			} : p),
			instances: {
				...given.state.instances,
				[given.id]: {
					...mustInstance(given.state, given.id),
					controllerId: player,
					faceup: true
				}
			}
		}
	};
}
/** Takes the first copy of an encounter card out of the active encounter deck. */
function takeFromEncounterDeck(state, card) {
	const deckId = activeEncounterDeckId(state);
	const piles = state.encounterDecks[deckId];
	const id = piles?.deck.find((candidate) => state.instances[candidate]?.cardId === card);
	if (!piles || !id) throw new Error(`no ${card} in the encounter deck`);
	return {
		id,
		state: {
			...state,
			encounterDecks: {
				...state.encounterDecks,
				[deckId]: {
					...piles,
					deck: piles.deck.filter((x) => x !== id)
				}
			}
		}
	};
}
/** A minion from the encounter deck, engaged with `player` (surgery: no reveal, no When Revealed). */
function minionEngagedWith(state, card, player = P1) {
	const taken = takeFromEncounterDeck(state, card);
	const seat = mustPlayer(taken.state, player);
	return {
		id: taken.id,
		state: {
			...taken.state,
			players: taken.state.players.map((p) => p.playerId === player ? {
				...p,
				playArea: [...seat.playArea, taken.id]
			} : p),
			instances: {
				...taken.state.instances,
				[taken.id]: {
					...mustInstance(taken.state, taken.id),
					engagedWith: player,
					controllerId: null,
					faceup: true
				}
			}
		}
	};
}
/** A side scheme or environment from the encounter deck, in the villain's area with `threat` on it (surgery). */
function encounterCardInVillainArea(state, card, threat = 0) {
	const taken = takeFromEncounterDeck(state, card);
	return {
		id: taken.id,
		state: {
			...taken.state,
			villainArea: [...taken.state.villainArea, taken.id],
			instances: {
				...taken.state.instances,
				[taken.id]: {
					...mustInstance(taken.state, taken.id),
					threat,
					faceup: true
				}
			}
		}
	};
}
/** Puts `card` on top of the active encounter deck (surgery), so the next draw from it is that card. */
function onTopOfEncounterDeck(state, card) {
	const taken = takeFromEncounterDeck(state, card);
	const deckId = activeEncounterDeckId(taken.state);
	const piles = taken.state.encounterDecks[deckId];
	return {
		...taken.state,
		encounterDecks: {
			...taken.state.encounterDecks,
			[deckId]: {
				...piles,
				deck: [taken.id, ...piles.deck]
			}
		}
	};
}
export { P1, P2, copiesOf, encounterCardInVillainArea, gameAtFirstTurn, minionEngagedWith, onTopOfEncounterDeck, playFree, playerCardIntoPlay };
