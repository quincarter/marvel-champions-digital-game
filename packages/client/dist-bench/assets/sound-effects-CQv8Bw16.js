import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, a as accent, b as surface } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { i as tokenMotionFrame, r as tokenMotionDurationMs } from "./first-player-token-motion-B-dETJe5.js";
// src/ui/bound-tween.ts
function countTween(scene, owner, options) {
	const driver = { value: options.from };
	options.onStep(driver.value);
	const tween = scene.tweens.add({
		targets: driver,
		value: options.to,
		duration: options.durationMs,
		ease: options.ease ?? "Quad.easeOut",
		onUpdate: () => {
			if (!owner.active || !owner.scene) {
				tween.remove();
				return;
			}
			options.onStep(driver.value);
		}
	});
	owner.once("destroy", () => tween.remove());
}
// src/ui/first-player-token.ts
var FIRST_PLAYER_TOKEN_TEXTURE = "first-player-token";
var TEXTURE_PX = 192;
var TOKEN_URL = `/assets/first-player-token.svg`;
var loading = null;
/** Starts rasterizing the token art into the shared texture (once per game), then calls `onReady` if `scene` is still running. */
function ensureFirstPlayerTokenTexture(scene, onReady) {
	const textures = scene.textures;
	if (textures.exists("first-player-token")) return true;
	if (!loading) loading = fetch(TOKEN_URL).then((response) => response.ok ? response.text() : Promise.reject(/* @__PURE__ */ new Error(`${response.status}`))).then((svg) => new Promise((resolve, reject) => {
		const sized = svg.replace("<svg ", `<svg width="${TEXTURE_PX}" height="${TEXTURE_PX}" `);
		const image = new Image();
		image.onload = () => {
			const canvas = document.createElement("canvas");
			canvas.width = TEXTURE_PX;
			canvas.height = TEXTURE_PX;
			canvas.getContext("2d")?.drawImage(image, 0, 0, TEXTURE_PX, TEXTURE_PX);
			if (!textures.exists("first-player-token")) textures.addCanvas(FIRST_PLAYER_TOKEN_TEXTURE, canvas);
			resolve();
		};
		image.onerror = () => reject(/* @__PURE__ */ new Error("token art did not decode"));
		image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
	})).catch(() => {
		loading = null;
	});
	loading?.then(() => {
		if (onReady && scene.sys.isActive() && textures.exists("first-player-token")) onReady();
	});
	return false;
}
/** The token on the table: its shadow, and the token itself (art or stand-in disc) in a container it can turn and scale. */
var FirstPlayerTokenView = class {
	shadow;
	body;
	#size;
	constructor(scene, at, size) {
		this.#size = size;
		this.shadow = scene.add.ellipse(at.x, at.y, size * .8, size * .28, surface.void.hex, .35);
		const parts = [];
		if (scene.textures.exists("first-player-token")) parts.push(scene.add.image(0, 0, FIRST_PLAYER_TOKEN_TEXTURE).setDisplaySize(size, size));
		else {
			const disc = scene.add.graphics();
			disc.fillStyle(accent.heroRed.hex, 1).fillCircle(0, 0, size / 2 - 2);
			disc.lineStyle(3, surface.ink.hex, 1).strokeCircle(0, 0, size / 2 - 2);
			parts.push(disc, scene.add.text(0, 0, "1st", {
				...textStyle(typeRole.label, surface.paper.hex),
				fontSize: `${Math.round(size * .34)}px`
			}).setOrigin(.5));
		}
		this.body = scene.add.container(at.x, at.y, parts);
		this.place({
			x: at.x,
			y: at.y,
			lift: 0,
			scaleX: 1,
			scaleY: 1,
			angle: 0
		});
	}
	get active() {
		return this.body.active;
	}
	place(frame) {
		if (!this.body.active) return;
		this.body.setPosition(frame.x, frame.y).setScale(frame.scaleX, frame.scaleY).setAngle(frame.angle);
		const fade = Math.max(.12, 1 - frame.lift / 160);
		this.shadow.setPosition(frame.x, frame.y + frame.lift + this.#size * .36).setScale(fade, fade).setAlpha(fade);
	}
	setDepth(depth) {
		this.shadow.setDepth(depth);
		this.body.setDepth(depth);
		return this;
	}
};
/**
* Flies `view` from `from` to `to` in `style`, starting `startProgress` of the way along (a redraw mid-flight picks
* the flight up where it was). Calls `onLanded` when it comes to rest. An instant style just places it.
*/
function flyFirstPlayerToken(scene, view, from, to, style, options = {}) {
	const durationMs = tokenMotionDurationMs(style, from, to);
	const start = Math.min(1, Math.max(0, options.startProgress ?? 0));
	if (durationMs <= 0 || start >= 1) {
		view.place(tokenMotionFrame(style, from, to, 1));
		options.onLanded?.();
		return;
	}
	countTween(scene, view.body, {
		from: start,
		to: 1,
		durationMs: durationMs * (1 - start),
		ease: "Linear",
		onStep: (t) => {
			view.place(tokenMotionFrame(style, from, to, t));
			if (t >= 1) options.onLanded?.();
		}
	});
}
// src/view/sound-effects.ts
/** How loud each one plays, under the music's own level. */
var SOUND_EFFECT_VOLUME = {
	"extras-unlocked": .7,
	"achievement-unlocked": .7,
	"hand-refill": .6,
	"basic-attack": .7,
	"basic-thwart": .7,
	"card-played": .6,
	"spell-cast": .7,
	"cloak-of-levitation": .7,
	"shield-toss": .7,
	"versus-whoosh": .7,
	"room-enter": .6,
	"chat-message": .6
};
/**
* A card's own sound, by its name: played when the card is played (in place of the card or Spell sound) or when one of
* its abilities is used. Doctor Strange's Cloak of Levitation, Captain America's Shield Toss.
*/
var CARD_SOUNDS = {
	"Cloak of Levitation": "cloak-of-levitation",
	"Shield Toss": "shield-toss"
};
/** True when a command's events refilled a hand at the end of the player phase (RRG 1.8 p. 18, step 2). */
function refilledHand(events) {
	return events.some((event) => event.type === "handRefilled" && event.drawn > 0);
}
/**
* True when a command made a basic attack: the Attack button (a hero's or an ally's), or a card that had a character
* make one (`basicPowerInstructed`, "make a basic attack").
*/
function madeBasicAttack(command, events) {
	if (command?.type === "basicAttack") return true;
	return events.some((event) => event.type === "basicPowerInstructed" && event.power === "attack");
}
/** The same for a basic thwart: the Thwart button, or a card that has a character make one. */
function madeBasicThwart(command, events) {
	if (command?.type === "basicThwart") return true;
	return events.some((event) => event.type === "basicPowerInstructed" && event.power === "thwart");
}
var IN_PLAY = /* @__PURE__ */ new Set([
	"playArea",
	"villainArea",
	"attachment",
	"scenarioPlayArea"
]);
/**
* True when a card entered play from out of play: a hero's card played to their play area (or attached), a minion or
* attachment the villain side put out, a side scheme. A card moving between two in-play places (a minion changing
* engagement, an attachment moving hosts) is not entering play, and makes no sound.
*/
function cardEnteredPlay(events) {
	return events.some((event) => event.type === "cardMoved" && IN_PLAY.has(event.to.kind) && !IN_PLAY.has(event.from.kind));
}
/**
* The sounds one or more commands make on the table, in the order they play (the owner, 2026-10-17: the card first,
* then its attack or thwart):
*
* 1. A card played (an event too) or a card entering play: the card's own sound (`CARD_SOUNDS`), else the spell sound
*    when it is a Spell (Doctor Strange's, Adam Warlock's, any hero's), else the card sound.
* 2. An ability used on a card with its own sound (Cloak of Levitation).
* 3. A basic attack, then a basic thwart.
* 4. The end-of-turn draw up to hand size.
*
* `cardOf` names a card by id; `abilityCardOf` names the card a `useAbility` command used, by its instance.
*/
function tableSoundsOf(entries, cardOf, abilityCardOf = () => null) {
	const events = entries.flatMap((entry) => entry.events);
	const played = events.flatMap((event) => {
		const card = event.type === "cardPlayed" ? cardOf(event.cardId) : null;
		return card ? [card] : [];
	});
	const sounds = [];
	const own = played.map((card) => CARD_SOUNDS[card.name]).find((sound) => sound !== void 0);
	if (own) sounds.push(own);
	else if (played.some((card) => card.traits.includes("Spell"))) sounds.push("spell-cast");
	else if (played.length > 0 || cardEnteredPlay(events)) sounds.push("card-played");
	for (const entry of entries) {
		if (entry.command?.type !== "useAbility") continue;
		const name = abilityCardOf(entry.command);
		const sound = name ? CARD_SOUNDS[name] : void 0;
		if (sound && !sounds.includes(sound)) sounds.push(sound);
	}
	if (entries.some((entry) => madeBasicAttack(entry.command, entry.events))) sounds.push("basic-attack");
	if (entries.some((entry) => madeBasicThwart(entry.command, entry.events))) sounds.push("basic-thwart");
	if (refilledHand(events)) sounds.push("hand-refill");
	return sounds;
}
export { flyFirstPlayerToken as a, ensureFirstPlayerTokenTexture as i, tableSoundsOf as n, countTween as o, FirstPlayerTokenView as r, SOUND_EFFECT_VOLUME as t };
