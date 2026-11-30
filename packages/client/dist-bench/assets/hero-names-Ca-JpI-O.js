// src/view/hero-names.ts
/** Hero names printed on more than one hero identity, qualified with the alter ego wherever a hero is named. */
var SHARED_HERO_NAMES = /* @__PURE__ */ new Set(["Spider-Man", "Black Panther"]);
/** "Spider-Man" → "Spider-Man (Peter Parker)" for a hero whose name another hero shares; any other name as is. */
function qualifiedHeroName(identity, name = identity.name) {
	return SHARED_HERO_NAMES.has(name) ? `${name} (${identity.alterEgo.faceName})` : name;
}
/** The identity's hero-side name, qualified: what the hero face is called on the table. */
function heroFaceDisplayName(identity) {
	return qualifiedHeroName(identity, identity.hero.faceName);
}
/**
* The name of one of an identity's hero faces, by `heroFormIndex` (`hero` first, then `additionalHeroForms`), qualified
* as above; null when the card has no such face. Ant-Man's and Wasp's Tiny and Giant faces print the same name, so a
* face sharing its name with another hero face of the card is told apart by the trait only it has: "Giant Ant-Man".
*/
function heroFaceNameAt(identity, index) {
	const faces = [identity.hero, ...identity.additionalHeroForms ?? []];
	const face = faces[index];
	if (!face) return null;
	const name = qualifiedHeroName(identity, face.faceName);
	const sharing = faces.filter((other) => other !== face && other.faceName === face.faceName);
	if (sharing.length === 0) return name;
	const own = face.traits.find((trait) => !sharing.every((other) => other.traits.includes(trait)));
	return own ? `${own.charAt(0)}${own.slice(1).toLowerCase()} ${name}` : name;
}
/** Any card's display name: a hero identity qualified as above, everything else its printed name. */
function cardDisplayName(card) {
	return card.type === "hero_identity" ? qualifiedHeroName(card) : card.name;
}
export { qualifiedHeroName as i, heroFaceDisplayName as n, heroFaceNameAt as r, cardDisplayName as t };
