import "./src-CjKF1qqL.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { c as customCardPrefix, l as isCustomCardCode } from "./packs-Cx7JSjdH.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { J as customContentPrefsNow, a as POOL_HERO_SHELF_PACKS, c as POOL_STARTER_DECKS, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { t as SAGA_VOLUMES } from "./story-BYbBQe1z.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { n as isAdjustedCampaign } from "./campaign-storage-CWlS0x0x.js";
import { a as isCompetitiveSave, c as isLessonSave, i as isAdjustedSave, s as isCustomSave } from "./game-storage-DtGzLCd2.js";
import { n as mergeRoomGames } from "./room-seats-Cux08ftV.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
/** The mode a hero (by its identity card code) unlocks by, or null for an official hero. */
function customHeroMode(identityCardId, packs = loadedPacks(), unlocked = customContentPrefsNow().unlocked) {
	if (!isCustomCardCode(identityCardId)) return null;
	if (unlocked) return "open";
	return packs.find((one) => identityCardId.startsWith(customCardPrefix(one.id)))?.unlock ?? "open";
}
/** The mode a scenario unlocks by, or null when no loaded pack ships it (an official scenario). */
function customScenarioMode(scenarioId, packs = loadedPacks(), unlocked = customContentPrefsNow().unlocked) {
	const pack = packs.find((one) => one.scenarios?.some((scenario) => scenario.id === scenarioId));
	if (!pack) return null;
	return unlocked ? "open" : pack.unlock ?? "open";
}
/** Whether play has opened content of `mode`, given how many different scenarios the player has won. */
function customEarned(mode, scenariosWon) {
	return mode === "open" || mode === "wins" && scenariosWon >= 5;
}
/** The name a loaded pack's hero or scenario goes by, for the unlock confirm; undefined when no loaded pack has it. */
function customNameOf(id, packs = loadedPacks()) {
	for (const pack of packs) {
		const scenario = pack.scenarios?.find((one) => one.id === id);
		if (scenario?.name) return scenario.name;
		const card = pack.cards?.find((one) => one.id === id);
		if (card?.name) return card.name;
	}
}
/** The free way in, as a hint ("Win 3 more different scenarios"), or null for a points-only or open pack. */
function customFreeHint(mode, scenariosWon, lang) {
	if (mode !== "wins") return null;
	return t("unlock.modWinsHint", { count: Math.max(1, 5 - scenariosWon) }, lang);
}
/** Why locked custom content is locked, in a line: points only, or wins to go (and points meanwhile). */
function customLockText(mode, scenariosWon, lang) {
	if (mode === "wins") return t("unlock.modWins", { count: Math.max(1, 5 - scenariosWon) }, lang);
	return t("unlock.modPoints", void 0, lang);
}
// src/progression/unlocks.ts
/**
* Progression: what a player has opened by playing, what they opened by hand, and the champion points that make
* playing for it worth more than switching it on.
*
* **The unlock path.** Content is gated by release wave (`Cycle.id`), in release order. The Core Set is always
* fully open — every villain, every hero, no switch. Every later wave opens once the player has done what the wave
* before it asks:
*
* - **Wave 1** (Green Goblin, The Wrecking Crew and their heroes) and **The Rise of Red Skull**: beat Rhino, the
*   Core Set's first villain. One win is all it takes to leave the Core Set; Wave 1 ships no campaign box to finish.
* - **The Galaxy's Most Wanted**: complete The Rise of Red Skull campaign.
* - **The Mad Titan's Shadow**: complete The Galaxy's Most Wanted campaign.
* - **Sinister Motives**: complete The Mad Titan's Shadow campaign.
* - **Mutant Genesis**: complete the Sinister Motives campaign.
*
* **Heroes come one villain at a time.** An open wave seats its box's own cast straight away (Hawkeye and
* Spider-Woman; Groot and Rocket; Spectrum and Adam Warlock; Ghost-Spider and Spider-Man (Miles Morales)). Every
* other hero of the wave is a villain's reward (`HeroReward`): beat that villain anywhere (in the campaign or
* standalone, any difficulty) and the hero joins the roster. Wave 1's heroes are rewards for the Core and Wave 1
* villains, in release order. Sinister Motives ships five scenarios for four hero-pack heroes (Nova, Ironheart,
* Spider-Ham, SP//dr); its finale, Venom Goblin, is the campaign's climax rather than a "beat this one along the
* way" villain, so it isn't spent as a reward — the box's other four scenarios are, in campaign order, matching the
* hero packs' own release/card-number order (Nova and Ironheart released together, then Spider-Ham and SP//dr).
*
* Adding a wave to the app's pool means adding its row here: `unlocks.test.ts` fails until every pool wave and
* every pool hero has a place on the path.
*
* **Progress is derived, never stored twice.** A win is a `won` save in `mc-saves` and a completed campaign is a
* `won` record in `mc-campaigns`, the same rows the results history and the Saga shelf already read. Earned is
* earned: a reward whose villain was beaten stays open whatever else is switched on or off.
*
* **Your own decks are always yours.** The locks are on the preconstructed decks only: a deck the player imported from
* MarvelCDB or built in the deck builder seats whatever hero it's for (`Unlocks.deckLock`). Locked heroes can still
* be built, so it's the precon, not the character, that play unlocks.
*
* **Opening things by hand.** One hero, one scenario or one campaign (which seats its cast too) costs champion
* points (`POINTS`) the player has earned: charged once per thing, never refunded, and never more than the player
* has, so the total can't go below zero. What was charged is kept in `UnlockPrefs.charges`.
*
* **Unlock everything is free.** It's the way out of points altogether, for a player who doesn't want the
* progression: everything opens, nothing is charged, and points read as off while it's on. A dev/QA session can do
* the same for one page load with `?unlock=all` (`progression.ts`), which is never saved.
*
* Pure: no storage, no Phaser. `progression.ts` owns the cache and the saved preferences.
*/
/** What a win is worth, and what opening something by hand costs. */
var POINTS = {
	/** The first win against a scenario, at any difficulty. */
	firstWin: 100,
	/** The first Expert (or Extreme) win against a scenario, on top of `firstWin`. */
	firstExpertWin: 50,
	campaign: 500,
	/** An Expert Campaign win, on top of `campaign`. */
	expertCampaign: 250,
	unlockHero: 150,
	unlockCampaign: 300,
	/** One scenario, on its own: the same as the first win it stands in for. */
	unlockScenario: 100,
	/**
	* First win with friends (#909, the owner's provisional choice A): once per table size, for the first room win at
	* that many seats, won while holding a seat. Keyed by the number of seats in the game.
	*/
	friendsWin: {
		2: 50,
		3: 100,
		4: 150
	}
};
/** Every point the friends bonus can ever pay: one first win at each table size. For `MAX_LIFETIME_POINTS`. */
var MAX_FRIENDS_WIN_POINTS = Object.values(POINTS.friendsWin).reduce((a, b) => a + b, 0);
var friendsWinPoints = (tableSize) => POINTS.friendsWin[tableSize] ?? 0;
/** The unlock path, in release order. See the module comment for why each gate and reward is what it is. */
var UNLOCK_WAVES = [
	{
		cycleId: "core",
		name: "Core Set",
		gate: null,
		starterHeroIds: "all",
		heroRewards: []
	},
	{
		cycleId: "wave1",
		name: "Wave 1",
		gate: {
			kind: "scenarioWin",
			scenarioIds: ["rhino"]
		},
		starterHeroIds: [],
		heroRewards: [
			{
				scenarioId: "rhino",
				identityCardId: "03001a"
			},
			{
				scenarioId: "klaw",
				identityCardId: "05001a"
			},
			{
				scenarioId: "ultron",
				identityCardId: "06001a"
			},
			{
				scenarioId: "risky-business",
				identityCardId: "08001a"
			},
			{
				scenarioId: "mutagen-formula",
				identityCardId: "09001a"
			},
			{
				scenarioId: "breakout",
				identityCardId: "10001a"
			}
		]
	},
	{
		cycleId: "cycle1",
		name: "The Rise of Red Skull",
		gate: {
			kind: "scenarioWin",
			scenarioIds: ["rhino"]
		},
		campaignId: "trors",
		starterHeroIds: ["04001a", "04031a"],
		heroRewards: [
			{
				scenarioId: "crossbones",
				identityCardId: "12001a"
			},
			{
				scenarioId: "absorbing-man",
				identityCardId: "13001a"
			},
			{
				scenarioId: "taskmaster",
				identityCardId: "14001a"
			},
			{
				scenarioId: "zola",
				identityCardId: "15001a"
			}
		]
	},
	{
		cycleId: "cycle3",
		name: "The Galaxy's Most Wanted",
		gate: {
			kind: "campaignWin",
			campaignId: "trors",
			campaign: "The Rise of Red Skull"
		},
		campaignId: "gmw",
		starterHeroIds: ["16001a", "16029a"],
		heroRewards: [
			{
				scenarioId: "brotherhood-of-badoon",
				identityCardId: "17001a"
			},
			{
				scenarioId: "infiltrate-the-museum",
				identityCardId: "18001a"
			},
			{
				scenarioId: "escape-the-museum",
				identityCardId: "19001a"
			},
			{
				scenarioId: "nebula",
				identityCardId: "20001a"
			}
		]
	},
	{
		cycleId: "cycle4",
		name: "The Mad Titan's Shadow",
		gate: {
			kind: "campaignWin",
			campaignId: "gmw",
			campaign: "The Galaxy's Most Wanted"
		},
		campaignId: "mts",
		starterHeroIds: ["21001a", "21031a"],
		heroRewards: [
			{
				scenarioId: "ebony-maw",
				identityCardId: "22001a"
			},
			{
				scenarioId: "tower-defense",
				identityCardId: "23001a"
			},
			{
				scenarioId: "thanos",
				identityCardId: "26001a"
			},
			{
				scenarioId: "hela",
				identityCardId: "25001a"
			}
		]
	},
	{
		cycleId: "cycle5",
		name: "Sinister Motives",
		gate: {
			kind: "campaignWin",
			campaignId: "mts",
			campaign: "The Mad Titan's Shadow"
		},
		campaignId: "sm",
		starterHeroIds: ["27001a", "27030a"],
		heroRewards: [
			{
				scenarioId: "sandman",
				identityCardId: "28001a"
			},
			{
				scenarioId: "venom",
				identityCardId: "29001a"
			},
			{
				scenarioId: "mysterio",
				identityCardId: "30001a"
			},
			{
				scenarioId: "sinister-six",
				identityCardId: "31001a"
			}
		]
	},
	{
		cycleId: "cycle6",
		name: "Mutant Genesis",
		gate: {
			kind: "campaignWin",
			campaignId: "sm",
			campaign: "Sinister Motives"
		},
		campaignId: "mut_gen",
		alsoCampaignIds: ["mojo"],
		starterHeroIds: ["32001a", "32030a"],
		heroRewards: [
			{
				scenarioId: "sabretooth",
				identityCardId: "34001a"
			},
			{
				scenarioId: "project-wideawake",
				identityCardId: "33001a"
			},
			{
				scenarioId: "master-mold",
				identityCardId: "35001a"
			},
			{
				scenarioId: "mansion-attack",
				identityCardId: "36001a"
			},
			{
				scenarioId: "magneto",
				identityCardId: "38001a"
			},
			{
				scenarioId: "magneto",
				identityCardId: "37001a"
			}
		]
	},
	{
		cycleId: "cycle7",
		name: "NeXt Evolution",
		gate: {
			kind: "campaignWin",
			campaignId: "mut_gen",
			campaign: "Mutant Genesis"
		},
		campaignId: "next_evol",
		starterHeroIds: ["40001a", "40037a"],
		heroRewards: [
			{
				scenarioId: "morlock-siege",
				identityCardId: "41001a"
			},
			{
				scenarioId: "on-the-run",
				identityCardId: "42001a"
			},
			{
				scenarioId: "juggernaut",
				identityCardId: "43001a"
			},
			{
				scenarioId: "mister-sinister",
				identityCardId: "44001a"
			}
		]
	},
	{
		cycleId: "cycle8",
		name: "Age of Apocalypse",
		gate: {
			kind: "campaignWin",
			campaignId: "next_evol",
			campaign: "NeXt Evolution"
		},
		campaignId: "aoa",
		starterHeroIds: ["45001a", "45030a"],
		heroRewards: [
			{
				scenarioId: "unus",
				identityCardId: "46001a"
			},
			{
				scenarioId: "four-horsemen",
				identityCardId: "47001a"
			},
			{
				scenarioId: "apocalypse",
				identityCardId: "48001a"
			},
			{
				scenarioId: "dark-beast",
				identityCardId: "49001a"
			}
		]
	},
	{
		cycleId: "cycle9",
		name: "Agents of S.H.I.E.L.D.",
		gate: {
			kind: "campaignWin",
			campaignId: "aoa",
			campaign: "Age of Apocalypse"
		},
		campaignId: "aos",
		starterHeroIds: ["50001a", "50034a"],
		heroRewards: [
			{
				scenarioId: "black-widow",
				identityCardId: "51001a"
			},
			{
				scenarioId: "batroc",
				identityCardId: "52001a"
			},
			{
				scenarioId: "modok",
				identityCardId: "53001a"
			},
			{
				scenarioId: "thunderbolts",
				identityCardId: "54001a"
			}
		]
	},
	{
		cycleId: "cycle10",
		name: "Civil War",
		gate: {
			kind: "campaignWin",
			campaignId: "aos",
			campaign: "Agents of S.H.I.E.L.D."
		},
		starterHeroIds: ["56001a", "56029a"],
		heroRewards: [{
			scenarioId: "registration-iron-man",
			identityCardId: "58001a"
		}, {
			scenarioId: "resistance-captain-america",
			identityCardId: "59001a"
		}]
	},
	{
		cycleId: "cycle11",
		name: "Fear No Evil",
		gate: {
			kind: "campaignWin",
			campaignId: "aos",
			campaign: "Agents of S.H.I.E.L.D."
		},
		campaignId: "fne",
		alsoCampaignIds: ["shadowland"],
		starterHeroIds: [
			"60001a",
			"60037a",
			"61001a",
			"62001a",
			"63001a",
			"64001a"
		],
		heroRewards: []
	}
];
var NO_PROGRESS = {
	wonScenarioIds: [],
	wonExpertScenarioIds: [],
	wonCampaignIds: [],
	wonExpertCampaignIds: []
};
var DEFAULT_UNLOCK_PREFS = {
	unlockAll: false,
	heroIds: [],
	campaignIds: [],
	scenarioIds: [],
	charges: []
};
var heroKey = (identityCardId) => `hero:${identityCardId}`;
var campaignKey = (campaignId) => `campaign:${campaignId}`;
var scenarioKey = (scenarioId) => `scenario:${scenarioId}`;
var isExpert = (difficulty) => difficulty === "expert" || difficulty === "extreme";
var unique = (ids) => [...new Set(ids)].sort();
/**
* Progress from the two storage listings. Only a `won` row counts: a loss, a concession or an abandoned run is
* not a clear.
*/
function progressOf(saves, campaigns) {
	const wonSaves = mergeRoomGames(saves).filter((s) => {
		if (s.status !== "won" || isLessonSave(s) || isCustomSave(s) || isAdjustedSave(s) || isCompetitiveSave(s)) return false;
		const room = s.roomPlay;
		if (!room) return true;
		if (room.cheats || room.mySeats.length === 0 || room.mode === "competitive") return false;
		return true;
	});
	const friendsWinTables = [...new Set(wonSaves.flatMap((s) => s.roomPlay && (s.roomPlay.friends?.length ?? 0) > 0 && s.config.players && friendsWinPoints(s.config.players.length) > 0 ? [s.config.players.length] : []))].sort((a, b) => a - b);
	const wonCampaigns = campaigns.filter((c) => c.status === "won" && c.pack === void 0 && !isAdjustedCampaign(c));
	return {
		wonScenarioIds: unique(wonSaves.map((s) => s.config.scenarioId)),
		wonExpertScenarioIds: unique(wonSaves.filter((s) => isExpert(s.config.difficulty) && !s.config.modes?.skirmish).map((s) => s.config.scenarioId)),
		wonCampaignIds: unique(wonCampaigns.map((c) => c.campaignId)),
		wonExpertCampaignIds: unique(wonCampaigns.filter((c) => c.modes?.campaign?.expertCampaign === true).map((c) => c.campaignId)),
		...friendsWinTables.length > 0 ? { friendsWinTables } : {}
	};
}
function sameProgress(a, b) {
	const key = (p) => [
		p.wonScenarioIds,
		p.wonExpertScenarioIds,
		p.wonCampaignIds,
		p.wonExpertCampaignIds,
		p.friendsWinTables ?? []
	].map((l) => l.join(",")).join("|");
	return key(a) === key(b);
}
/** `progress` with one more win, for showing what a win just earned before storage has caught up. */
function withWin(progress, scenarioId, difficulty) {
	return {
		...progress,
		wonScenarioIds: unique([...progress.wonScenarioIds, scenarioId]),
		wonExpertScenarioIds: isExpert(difficulty) ? unique([...progress.wonExpertScenarioIds, scenarioId]) : progress.wonExpertScenarioIds
	};
}
var PACK_CYCLES = new Map(POOL_HERO_SHELF_PACKS.map((p) => [p.code, p.cycleId]));
/** The wave a scenario belongs to, by its pack. */
var scenarioCycleOf = (scenario) => PACK_CYCLES.get(scenario.packCode);
/** The wave a hero belongs to, by its identity card. */
var heroCycleOf = (identityCardId) => CARDS_BY_ID.get(identityCardId)?.cycleId;
/**
* "Rhino", or "Norman Osborn (Risky Business)" when the scenario isn't named for its villain. A scenario name that
* already contains the villain ("Registration: Iron Man") adds nothing, so the villain stands alone.
*/
function villainLabelOf(scenarioId) {
	const scenario = POOL_SCENARIOS.find((s) => s.id === scenarioId);
	if (!scenario) return scenarioId;
	const villain = CARDS_BY_ID.get(scenario.villainCardId)?.name ?? scenario.name;
	return scenario.name.toLowerCase().includes(villain.toLowerCase()) ? villain : `${villain} (${scenario.name})`;
}
var NAME_KEYS = {
	"Core Set": "unlock.name.core",
	"Wave 1": "unlock.name.wave1",
	"The Rise of Red Skull": "unlock.name.trors",
	"Galaxy's Most Wanted": "unlock.name.gmw",
	"The Galaxy's Most Wanted": "unlock.name.gmw2",
	"The Mad Titan's Shadow": "unlock.name.mts",
	"Sinister Motives": "unlock.name.sm",
	"Mutant Genesis": "unlock.name.mutgen",
	MojoMania: "unlock.name.mojo",
	"NeXt Evolution": "unlock.name.next",
	"Age of Apocalypse": "unlock.name.aoa",
	"Agents of S.H.I.E.L.D.": "unlock.name.aos",
	"Civil War": "unlock.name.cw",
	"Fear No Evil": "unlock.name.fne",
	Shadowland: "unlock.name.shadowland"
};
/** A wave or campaign box's name as the player's language prints it (the English one where there is none). */
function localName(name, lang = artLanguageNow()) {
	const key = NAME_KEYS[name];
	return key === void 0 ? name : t(key, void 0, lang);
}
/** A gate in words: "Beat Rhino", "Complete the Sinister Motives campaign". */
function gateHintOf(gate, lang = artLanguageNow()) {
	if (gate.kind === "scenarioWin") return t("unlock.beat", { villain: villainLabelOf(gate.scenarioIds[0]) }, lang);
	return t(gate.campaign.startsWith("The ") ? "unlock.completeCampaignThe" : "unlock.completeCampaign", { campaign: localName(gate.campaign, lang) }, lang);
}
/** A gate in few words, for a locked tile: "Beat Rhino", "Finish Age of Apocalypse" (no leading "The"). */
function gateShortOf(gate) {
	if (gate.kind === "scenarioWin") return gateHintOf(gate);
	const lang = artLanguageNow();
	return t("unlock.finish", { campaign: lang === "en" ? gate.campaign.replace(/^The /, "") : localName(gate.campaign, lang) });
}
/** Every hero in the pool, once each (Captain Marvel has two precons), in pool order. */
var UNLOCK_HEROES = (() => {
	const heroes = [];
	const seen = /* @__PURE__ */ new Set();
	for (const deck of POOL_STARTER_DECKS) {
		const id = deck.identityCardId;
		if (seen.has(id)) continue;
		seen.add(id);
		const card = CARDS_BY_ID.get(id);
		heroes.push({
			identityCardId: id,
			name: card ? cardDisplayName(card) : id,
			cycleId: card?.cycleId ?? ""
		});
	}
	return heroes;
})();
var heroNameOf = (identityCardId) => UNLOCK_HEROES.find((h) => h.identityCardId === identityCardId)?.name ?? identityCardId;
/** Every campaign box on the unlock path, in Saga order. */
var UNLOCK_CAMPAIGNS = UNLOCK_WAVES.flatMap((wave) => [wave.campaignId, ...wave.alsoCampaignIds ?? []].flatMap((id) => {
	const volume = SAGA_VOLUMES.find((v) => v.campaignId === id);
	return volume ? [{
		campaignId: volume.campaignId,
		volume: volume.number,
		name: volume.name,
		cycleId: wave.cycleId
	}] : [];
}));
var waveOfCampaign = (campaignId) => UNLOCK_WAVES.find((w) => w.campaignId === campaignId || w.alsoCampaignIds?.includes(campaignId));
var campaignNameOf = (campaignId) => SAGA_VOLUMES.find((v) => v.campaignId === campaignId)?.name ?? campaignId;
/** A scenario's display name for a lock or a confirm: its villain, with the scenario when they differ. */
var scenarioNameOf = (scenarioId) => villainLabelOf(scenarioId);
/** One answer to "may the player pick this?", for every screen that asks. */
var Unlocks = class {
	progress;
	prefs;
	devUnlockAll;
	/** Champion points the earned achievements give, on top of the firsts and campaigns `progress` holds. */
	achievementPoints;
	#waves;
	#won;
	constructor(input) {
		this.progress = input.progress;
		this.prefs = input.prefs;
		this.devUnlockAll = input.devUnlockAll ?? false;
		this.achievementPoints = input.achievementPoints ?? 0;
		const won = new Set(input.progress.wonScenarioIds);
		this.#won = won;
		const completed = new Set(input.progress.wonCampaignIds);
		this.#waves = new Map(UNLOCK_WAVES.map((wave) => {
			const gate = wave.gate;
			const earned = gate === null || (gate.kind === "scenarioWin" ? gate.scenarioIds.some((id) => won.has(id)) : completed.has(gate.campaignId));
			const unlocked = earned || this.everything;
			return [wave.cycleId, {
				wave,
				earned,
				unlocked,
				get lockReason() {
					return this.lockReasonIn(artLanguageNow());
				},
				lockReasonIn(lang) {
					return unlocked || !gate ? null : t("unlock.toUnlock", {
						hint: gateHintOf(gate, lang),
						name: localName(wave.name, lang)
					}, lang);
				}
			}];
		}));
	}
	/** The player opted in to official print-and-play content (`UnlockPrefs.officialPrintAndPlay`). Off by default. */
	get officialPrintAndPlay() {
		return this.prefs.officialPrintAndPlay === true;
	}
	/** Everything is open, by the setting or the dev param. */
	get everything() {
		return this.prefs.unlockAll || this.devUnlockAll;
	}
	waves() {
		return [...this.#waves.values()];
	}
	/**
	* Null when the wave is open. A cycle missing from `UNLOCK_WAVES` is treated as open rather than silently hiding
	* content; `unlocks.test.ts` keeps every pool wave listed.
	*/
	waveLock(cycleId, lang = artLanguageNow()) {
		if (cycleId === void 0) return null;
		return this.#waves.get(cycleId)?.lockReasonIn(lang) ?? null;
	}
	/**
	* Why a campaign box is closed, naming the box itself: a wave's second box (MojoMania, in Mutant Genesis' wave)
	* opens with its wave, and says so in its own name rather than the wave's.
	*/
	campaignHint(campaignId, lang = artLanguageNow()) {
		const wave = waveOfCampaign(campaignId);
		if (!wave) return null;
		const lock = this.waveLock(wave.cycleId, lang);
		if (!lock || !wave.gate) return lock;
		const name = localName(wave.campaignId === campaignId ? wave.name : campaignNameOf(campaignId), lang);
		return t("unlock.toUnlock", {
			hint: gateHintOf(wave.gate, lang),
			name
		}, lang);
	}
	/** Null when the scenario may be played: its wave is open, or it was opened on its own. */
	scenarioLock(scenario, lang = artLanguageNow()) {
		if (this.prefs.scenarioIds.includes(scenario.id)) return null;
		const custom = customScenarioMode(scenario.id);
		if (custom !== null) {
			if (this.everything || customEarned(custom, this.progress.wonScenarioIds.length)) return null;
			return customLockText(custom, this.progress.wonScenarioIds.length, lang);
		}
		return this.waveLock(scenarioCycleOf(scenario), lang);
	}
	/** `scenarioLock` in few words, for a locked tile ("Beat Rhino", "Finish Age of Apocalypse"); null when playable. */
	scenarioLockShort(scenario) {
		if (this.scenarioLock(scenario) === null) return null;
		const gate = this.#waves.get(scenarioCycleOf(scenario) ?? "")?.wave.gate;
		return gate ? gateShortOf(gate) : null;
	}
	/** The scenario's wave was opened by play. */
	scenarioEarned(scenarioId) {
		const custom = customScenarioMode(scenarioId);
		if (custom !== null) return customEarned(custom, this.progress.wonScenarioIds.length);
		const scenario = POOL_SCENARIOS.find((s) => s.id === scenarioId);
		const cycleId = scenario ? scenarioCycleOf(scenario) : void 0;
		return cycleId === void 0 || (this.#waves.get(cycleId)?.earned ?? true);
	}
	/** Opened by play: the hero's wave cast it from the start, or its villain has been beaten. */
	heroEarned(identityCardId) {
		const custom = customHeroMode(identityCardId);
		if (custom !== null) return customEarned(custom, this.progress.wonScenarioIds.length);
		const wave = this.#waveOfHero(identityCardId);
		if (!wave) return true;
		const reward = wave.heroRewards.find((r) => r.identityCardId === identityCardId);
		if (reward) return this.#won.has(reward.scenarioId);
		return this.#waves.get(wave.cycleId)?.earned ?? true;
	}
	/** How a hero is opened by play: "Beat Ultron", "Beat Rhino", or null for an always-open Core hero. */
	heroHint(identityCardId, lang = "en") {
		const wave = this.#waveOfHero(identityCardId);
		if (!wave || wave.gate === null) return null;
		const reward = wave.heroRewards.find((r) => r.identityCardId === identityCardId);
		return reward ? t("unlock.beat", { villain: villainLabelOf(reward.scenarioId) }, lang) : gateHintOf(wave.gate, lang);
	}
	/** Opened by hand: one hero's switch, its campaign's switch, or everything. */
	heroManual(identityCardId) {
		if (this.everything || this.prefs.heroIds.includes(identityCardId)) return true;
		const wave = this.#waveOfHero(identityCardId);
		const cast = wave && wave.starterHeroIds !== "all" ? wave.starterHeroIds : [];
		return wave?.campaignId !== void 0 && this.prefs.campaignIds.includes(wave.campaignId) && cast.includes(identityCardId);
	}
	/** Null when the hero may sit at a table; otherwise what opens it. */
	heroLock(identityCardId, lang = "en") {
		if (isCustomCardCode(identityCardId)) {
			if (this.heroEarned(identityCardId) || this.heroManual(identityCardId)) return null;
			return customLockText(customHeroMode(identityCardId) ?? "points", this.progress.wonScenarioIds.length, lang);
		}
		if (this.heroEarned(identityCardId) || this.heroManual(identityCardId)) return null;
		const waveLock = this.waveLock(heroCycleOf(identityCardId), lang);
		if (waveLock) return waveLock;
		return t("unlock.toUnlock", {
			hint: this.heroHint(identityCardId, lang) ?? t("unlock.playOn", void 0, lang),
			name: heroNameOf(identityCardId)
		}, lang);
	}
	/** `heroLock` for a deck: only a preconstructed deck is ever locked; an imported or built deck always seats. */
	deckLock(deck, lang = "en") {
		return deck.source.kind === "precon" ? this.heroLock(deck.identityCardId, lang) : null;
	}
	/** The campaign's wave was opened by play. */
	campaignEarned(campaignId) {
		const wave = waveOfCampaign(campaignId);
		return wave === void 0 || (this.#waves.get(wave.cycleId)?.earned ?? true);
	}
	/** Opened by hand, which also skips the Saga's win-the-volume-before order. */
	campaignManual(campaignId) {
		return this.everything || this.prefs.campaignIds.includes(campaignId);
	}
	/** Null when the campaign box's wave is open. The Saga's own volume order still applies unless opened by hand. */
	campaignLock(campaignId, lang = artLanguageNow()) {
		if (this.campaignManual(campaignId)) return null;
		const wave = waveOfCampaign(campaignId);
		return wave ? this.waveLock(wave.cycleId, lang) : null;
	}
	/** Whether the player has the points `target` costs. Spending never takes the total below zero. */
	canAfford(target) {
		const cost = this.chargesFor(target).reduce((sum, charge) => sum + charge.points, 0);
		return cost === 0 || cost <= this.points().total;
	}
	/** Champion points: earned by wins, less what opening things by hand has cost. */
	points() {
		const p = this.progress;
		const earned = p.wonScenarioIds.length * POINTS.firstWin + p.wonExpertScenarioIds.length * POINTS.firstExpertWin + p.wonCampaignIds.length * POINTS.campaign + p.wonExpertCampaignIds.length * POINTS.expertCampaign + (p.friendsWinTables ?? []).reduce((sum, size) => sum + friendsWinPoints(size), 0) + this.achievementPoints;
		const spent = this.prefs.charges.reduce((sum, charge) => sum + charge.points, 0);
		return {
			earned,
			spent,
			total: earned - spent
		};
	}
	/** Where the earned points came from, one line per source, for the Unlocks header. */
	pointsSources() {
		const p = this.progress;
		return [
			...p.wonScenarioIds.map((id) => ({
				label: t("unlock.src.firstWin", { name: villainLabelOf(id) }),
				points: POINTS.firstWin
			})),
			...p.wonExpertScenarioIds.map((id) => ({
				label: t("unlock.src.firstExpert", { name: villainLabelOf(id) }),
				points: POINTS.firstExpertWin
			})),
			...p.wonCampaignIds.map((id) => ({
				label: t("unlock.src.campaign", { name: localName(campaignNameOf(id)) }),
				points: POINTS.campaign
			})),
			...p.wonExpertCampaignIds.map((id) => ({
				label: t("unlock.src.expertCampaign", { name: localName(campaignNameOf(id)) }),
				points: POINTS.expertCampaign
			})),
			...(p.friendsWinTables ?? []).map((size) => ({
				label: t("unlock.src.friends", { size }),
				points: friendsWinPoints(size)
			})),
			...this.achievementPoints > 0 ? [{
				label: t("unlock.src.achievements"),
				points: this.achievementPoints
			}] : []
		];
	}
	/**
	* The charges opening `target` by hand would add: nothing already earned by play, already open by hand, or
	* already paid for once. "Everything" charges each locked hero and campaign separately, so a later single switch
	* of something it covered is free.
	*/
	chargesFor(target) {
		const paid = new Set(this.prefs.charges.map((c) => c.id));
		const hero = (id) => this.heroEarned(id) || paid.has(heroKey(id)) ? [] : [{
			id: heroKey(id),
			points: POINTS.unlockHero
		}];
		const campaign = (id) => this.campaignEarned(id) || paid.has(campaignKey(id)) ? [] : [{
			id: campaignKey(id),
			points: POINTS.unlockCampaign
		}];
		const scenario = (id) => this.scenarioEarned(id) || paid.has(scenarioKey(id)) ? [] : [{
			id: scenarioKey(id),
			points: POINTS.unlockScenario
		}];
		switch (target.kind) {
			case "hero": return hero(target.identityCardId);
			case "campaign": return campaign(target.campaignId);
			case "scenario": return scenario(target.scenarioId);
			case "everything": return [];
		}
	}
	#waveOfHero(identityCardId) {
		const cycleId = heroCycleOf(identityCardId);
		return UNLOCK_WAVES.find((w) => w.cycleId === cycleId);
	}
};
/** `prefs` with `target` switched on and what it costs added to its charges; unchanged if it can't be afforded. */
function unlockByHand(unlocks, target) {
	const prefs = unlocks.prefs;
	if (!unlocks.canAfford(target)) return prefs;
	const charges = [...prefs.charges, ...unlocks.chargesFor(target)];
	switch (target.kind) {
		case "hero": return {
			...prefs,
			charges,
			heroIds: unique([...prefs.heroIds, target.identityCardId])
		};
		case "campaign": return {
			...prefs,
			charges,
			campaignIds: unique([...prefs.campaignIds, target.campaignId])
		};
		case "scenario": return {
			...prefs,
			charges,
			scenarioIds: unique([...prefs.scenarioIds, target.scenarioId])
		};
		case "everything": return {
			...prefs,
			charges,
			unlockAll: true
		};
	}
}
/** `prefs` with `target` switched off. Nothing is refunded. */
function relock(prefs, target) {
	switch (target.kind) {
		case "hero": return {
			...prefs,
			heroIds: prefs.heroIds.filter((id) => id !== target.identityCardId)
		};
		case "campaign": return {
			...prefs,
			campaignIds: prefs.campaignIds.filter((id) => id !== target.campaignId)
		};
		case "scenario": return {
			...prefs,
			scenarioIds: prefs.scenarioIds.filter((id) => id !== target.scenarioId)
		};
		case "everything": return {
			...prefs,
			unlockAll: false
		};
	}
}
function newsBetween(before, after) {
	if (after.everything) return {
		points: 0,
		unlocked: []
	};
	const waves = after.waves().filter((w) => w.earned && !before.waves().find((b) => b.wave.cycleId === w.wave.cycleId)?.earned).map((w) => w.wave.name);
	const heroes = UNLOCK_HEROES.filter((h) => after.heroEarned(h.identityCardId) && !before.heroEarned(h.identityCardId)).map((h) => h.name);
	return {
		points: after.points().earned - before.points().earned,
		unlocked: [...waves, ...heroes]
	};
}
var strings = (value) => Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
/** Reads a stored preferences value defensively: anything malformed falls back to the defaults. */
function parseUnlockPrefs(raw) {
	if (!raw) return DEFAULT_UNLOCK_PREFS;
	try {
		const value = JSON.parse(raw);
		const charges = Array.isArray(value.charges) ? value.charges.filter((c) => typeof c === "object" && c !== null && typeof c.id === "string" && typeof c.points === "number") : [];
		return {
			unlockAll: value.unlockAll === true,
			...value.officialPrintAndPlay === true ? { officialPrintAndPlay: true } : {},
			heroIds: strings(value.heroIds),
			campaignIds: strings(value.campaignIds),
			scenarioIds: strings(value.scenarioIds),
			charges: value.version === 2 ? charges.map((c) => ({
				id: c.id,
				points: c.points
			})) : []
		};
	} catch {
		return DEFAULT_UNLOCK_PREFS;
	}
}
/** `?unlock=all` in a page's query string. */
function devUnlockAllFrom(search) {
	return new URLSearchParams(search).get("unlock") === "all";
}
export { customHeroMode as C, customFreeHint as S, customScenarioMode as T, scenarioCycleOf as _, UNLOCK_CAMPAIGNS as a, villainLabelOf as b, Unlocks as c, localName as d, newsBetween as f, sameProgress as g, relock as h, POINTS as i, devUnlockAllFrom as l, progressOf as m, MAX_FRIENDS_WIN_POINTS as n, UNLOCK_HEROES as o, parseUnlockPrefs as p, NO_PROGRESS as r, UNLOCK_WAVES as s, DEFAULT_UNLOCK_PREFS as t, gateHintOf as u, scenarioNameOf as v, customNameOf as w, withWin as x, unlockByHand as y };
