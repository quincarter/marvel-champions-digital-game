import { r as heroFaceNameAt } from "./hero-names-Ca-JpI-O.js";
// src/view/card-side-toggle.ts
/**
* The toggle for a sheet whose subject is `card` opened on `face`, `step` presses later, or null when none is offered.
* A main scheme stage steps between its A and B sides, except a stage whose other face is a separate card
* (`otherFaceId`, a stage that flips to an environment), which has no A/B scans of its own. A hero identity steps
* through Hero, Alter-Ego and each of its `additionalHeroForms`, in that order, starting from the face it opened on.
*/
function cardSideToggle(card, face, step) {
	if (card?.type === "hero_identity") return identityToggle(card, face, step);
	if (card?.type !== "main_scheme" || face.kind !== "mainSchemeStage") return null;
	const stage = card.stages[face.stageIndex] ?? card.stages[0];
	if (!stage || stage.otherFaceId !== void 0) return null;
	const showing = step % 2 === 1 ? face.side === "A" ? "B" : "A" : face.side;
	return {
		face: {
			kind: "mainSchemeStage",
			stageIndex: face.stageIndex,
			side: showing
		},
		label: showing === "B" ? "Show A side" : "Show B side"
	};
}
/**
* In a game: the side to read as printed, when the toggle has stepped an identity off the side it is on. The live
* sheet's stats, traits, keywords, timing and usable abilities all belong to the side in play, so another side is
* read from the card alone (`cardInspectModel`), as the hero picker reads it. Null on the live side, after the toggle
* wraps back to it, and for anything but an identity (a scheme's other side keeps the live sheet).
*/
function printedIdentitySide(card, liveFace, step) {
	if (card?.type !== "hero_identity" || step === 0) return null;
	const face = identityToggle(card, liveFace, step).face;
	return heroFormIndexOf(face) === heroFormIndexOf(liveFace) ? null : face;
}
/** Every face of an identity, in the order the toggle steps through them. */
function identityFaces(card) {
	return [
		{ kind: "hero" },
		{ kind: "alterEgo" },
		...(card.additionalHeroForms ?? []).map((_, i) => ({
			kind: "heroForm",
			index: i + 1
		}))
	];
}
function identityToggle(card, face, step) {
	const faces = identityFaces(card);
	const start = Math.max(0, faces.findIndex((f) => heroFormIndexOf(f) === heroFormIndexOf(face)));
	const at = (offset) => faces[(start + offset) % faces.length];
	return {
		face: at(step),
		label: `Show ${identityFaceLabel(card, at(step + 1))}`
	};
}
/**
* Which hero face `face` names, by `heroFaceNameAt`'s index (`hero` is 0, `{ kind: "heroForm", index: 0 }` is the hero
* face too, as in `art-source.ts`), -1 for the alter-ego, and -2 for a face no identity has (the toggle then starts on
* the hero side).
*/
function heroFormIndexOf(face) {
	if (face.kind === "hero") return 0;
	if (face.kind === "heroForm") return face.index;
	return face.kind === "alterEgo" ? -1 : -2;
}
/**
* What the button calls a side: "Alter-Ego", and "Hero" on a two-sided identity. An identity with extra hero forms
* names each hero face instead ("Tiny Ant-Man", "Giant Ant-Man"), since "Hero" alone would not say which.
*/
function identityFaceLabel(card, face) {
	const index = heroFormIndexOf(face);
	if (index === -1) return "Alter-Ego";
	if (!card.additionalHeroForms?.length) return "Hero";
	return heroFaceNameAt(card, index) ?? "Hero";
}
export { identityFaces as n, printedIdentitySide as r, cardSideToggle as t };
