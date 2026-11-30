import { U as cardOf, Z as getInstance, vs as yourLeaderOf } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
// src/view/choosing-sides.ts
/**
* The Choosing Sides reward in words (issue #883, plan M9; MC56 p. 16, plan Q12 A). Defeating the Choosing Sides side
* scheme earns a team the four basic player cards of its own leader, which start set aside. The scheme flips to Now It's
* Personal, whose Action has each hero on the team take two of them into their hand. This reads what the engine holds
* (`TeamState.leaderCardIds`, Now It's Personal in a team player's play area) and decides nothing: taking the cards is
* the card's own Action, answered through the ordinary choice.
*/
/**
* Now It's Personal by its card data name, which is the same in every language and in every printing (56128b, 56206b and
* the Synthezoid Smackdown reprints 57039b, 57081b; Q15: identical in play), so a new printing needs no change here.
*/
var NOW_ITS_PERSONAL = "Now It's Personal";
/**
* What to show `viewer` about the Choosing Sides reward, or null in a game without teams, for a team with no leader
* cards set aside, and before the reward is earned (nothing to show yet).
*/
function choosingSidesOf(state, viewer) {
	const full = state;
	if (!state.teams) return null;
	const team = state.teams.find((candidate) => candidate.playerIds.includes(viewer));
	if (!team) return null;
	if (!state.players.filter((player) => team.playerIds.includes(player.playerId)).some((player) => player.playArea.some((id) => cardOf(full, id)?.name === NOW_ITS_PERSONAL))) return null;
	const setAside = new Set(full.encounterSetAside);
	const remaining = (team.leaderCardIds ?? []).filter((id) => setAside.has(id)).flatMap((instanceId) => {
		const instance = getInstance(full, instanceId);
		const card = cardOf(full, instanceId);
		return instance && card ? [{
			instanceId,
			cardId: instance.cardId,
			name: card.name
		}] : [];
	});
	const leaderId = yourLeaderOf(full, team.teamId);
	return {
		leaderName: leaderId ? cardOf(full, leaderId)?.name ?? "" : "",
		remaining
	};
}
/**
* A made-up reward (the dev preview) for `cardIds`, each named by `nameOf` (the card data), so a card's name and its
* art always come from the same id and never from a hand-typed label.
*/
function previewEarnedCards(cardIds, nameOf) {
	return cardIds.map((cardId) => ({
		instanceId: `preview-${cardId}`,
		cardId,
		name: nameOf(cardId) ?? cardId
	}));
}
export { previewEarnedCards as n, choosingSidesOf as t };
