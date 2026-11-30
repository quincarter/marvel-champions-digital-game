import { i as t } from "./translate-7QrPtBxA.js";
import { q as CUSTOM_PLACEMENT_VALUES } from "./pool-H7vPnMc2.js";
import { t as couchFactorFits } from "./couch-mode-B8EU434h.js";
import { f as silenceWarning, m as withLevel, p as unsilenceWarning, t as SILENCED_WARNING_KEYS } from "./guide-prefs-CzNMKVzA.js";
import { A as UNDO_PAST_TURN_VALUES, C as FRAME_RATE_VALUES, D as RENDER_SCALE_VALUES, E as PLAY_AREA_ORDER_VALUES, G as renderScaleFactorOf, K as resolutionPixelsOf, O as SCHEME_FAN_BACKGROUND_VALUES, T as INSPECT_CARD_VALUES, V as couchModeFactor, _ as COUCH_MODE_VALUES, b as DISPLAY_MODE_VALUES, d as ACHIEVEMENT_POPUP_PLACE_VALUES, f as ACHIEVEMENT_POPUP_SIZE_VALUES, g as CARD_SIZE_VALUES, h as CARD_HOVER_SCALE_VALUES, k as THREAT_METER_STYLE_VALUES, m as CAMPAIGN_FADE_COLOR_VALUES, p as ACHIEVEMENT_POPUP_TIME_VALUES, v as DECK_LIST_ON_OPEN_VALUES, w as HERO_ART_VALUES, x as FIRST_PLAYER_TOKEN_MOTION_VALUES, y as DECK_SIGNATURE_CARDS_VALUES, z as clampMusicVolume } from "./input-shortcuts-BDd0Axu9.js";
import { D as CARD_LANGUAGE_NAMES, E as CARD_LANGUAGES, k as availableCardLanguages } from "./art-source-BkYxbMUr.js";
import { t as CAMPAIGN_FADE_COLOR_KEYS } from "./campaign-fade-color-CRhKLZyF.js";
import { t as FIRST_PLAYER_TOKEN_MOTION_KEYS } from "./first-player-token-motion-B-dETJe5.js";
import { r as powerSavingRowNote } from "./power-saving-notice-Cy3EEVej.js";
import { t as EARNED_ITEMS } from "./earned-items-BY3HUmF8.js";
import { n as heroArtChoicesOf, r as heroArtInForce, t as HERO_ART_KEYS } from "./hero-art-choice-DEeor7qG.js";
// src/view/settings-rows.ts
/**
* The client-preference toggle rows shown on the standalone Settings screen
* (`scenes/settings.ts`) and inline in Pause's "Table" group (`scenes/pause.ts`,
* design canvases D13/P16/L07) — one shared, tested list of titles/details/on-state
* so the wording can't drift between the two places it's drawn. Pure data: a scene
* still owns the actual toggle (it needs `appSession()`, which view modules never
* import), keyed by `SettingsRowInfo.id`.
*/
/** `powerSaving`: the device is in power saving mode (`platform/power-saving.ts`), which the two rows it turns down say. */
function settingsRowInfoOf(settings, powerSaving = false) {
	const followsPowerSaving = (detail) => powerSaving ? `${detail} ${powerSavingRowNote()}` : detail;
	return [
		{
			id: "reduced-motion",
			title: t("settings.reducedMotion.title"),
			detail: followsPowerSaving(t("settings.reducedMotion.detail")),
			on: settings.reducedMotion
		},
		{
			id: "sharper-text",
			title: t("settings.sharperText.title"),
			detail: followsPowerSaving(t("settings.sharperText.detail")),
			on: settings.textResolution > 1
		},
		{
			id: "dark-mode",
			title: t("settings.darkMode.title"),
			detail: t("settings.darkMode.detail"),
			on: settings.darkMode
		},
		{
			id: "large-card-text",
			title: t("settings.largeCardText.title"),
			detail: t("settings.largeCardText.detail"),
			on: settings.largeCardText
		},
		{
			id: "sound",
			title: t("settings.sound.title"),
			detail: t("settings.sound.detail"),
			on: settings.sound
		},
		{
			id: "music-shuffle",
			title: t("settings.musicShuffle.title"),
			detail: t("settings.musicShuffle.detail"),
			on: settings.musicShuffle
		},
		{
			id: "confirm-end-turn",
			title: t("settings.confirmEndTurn.title"),
			detail: t("settings.confirmEndTurn.detail"),
			on: settings.confirmBeforeEndTurn
		},
		{
			id: "not-offered-notices",
			title: t("settings.notOffered.title"),
			detail: t("settings.notOffered.detail"),
			on: settings.notOfferedNotices
		},
		{
			id: "same-name-conflict",
			title: t("settings.sameName.title"),
			detail: t("settings.sameName.detail"),
			on: settings.sameNameHeroAllyConflict
		},
		{
			id: "deck-counts-hero",
			title: t("settings.deckCountsHero.title"),
			detail: t("settings.deckCountsHero.detail"),
			on: settings.deckCountsHero
		},
		{
			id: "deck-counts-encounter",
			title: t("settings.deckCountsEncounter.title"),
			detail: t("settings.deckCountsEncounter.detail"),
			on: settings.deckCountsEncounter
		},
		{
			id: "deck-boost-average",
			title: t("settings.boostAverage.title"),
			detail: t("settings.boostAverage.detail"),
			on: settings.deckBoostAverage
		},
		{
			id: "hover-hero",
			title: t("settings.hoverHero.title"),
			detail: t("settings.hoverHero.detail"),
			on: settings.hoverHeroCard
		},
		{
			id: "hover-villain",
			title: t("settings.hoverVillain.title"),
			detail: t("settings.hoverVillain.detail"),
			on: settings.hoverVillainCard
		},
		{
			id: "large-schemes",
			title: t("settings.largeSchemes.title"),
			detail: t("settings.largeSchemes.detail"),
			on: settings.largeSchemes
		},
		{
			id: "scheme-stack",
			title: t("settings.schemeStack.title"),
			detail: t("settings.schemeStack.detail"),
			on: settings.schemeStack
		}
	];
}
/**
* "Copy limits" under Gameplay (issue #531): the deck builder refuses an add that breaks a copy limit. Only the
* Settings screen draws it (not Pause's in-game group), so it is not in `settingsRowInfoOf`.
*/
function deckCopyLimitsRowInfoOf(settings) {
	return {
		id: "deck-copy-limits",
		title: t("settings.copyLimits.title"),
		detail: t("settings.copyLimits.detail"),
		on: settings.deckCopyLimits
	};
}
/**
* "Allow extra modular sets" under Gameplay (issue #761): a house rule for Table setup. Settings only, so not in
* `settingsRowInfoOf`. Off by default: a scenario takes the modular sets it calls for.
*/
function extraModularSetsRowInfoOf(settings) {
	return {
		id: "extra-modular-sets",
		title: t("settings.extraModular.title"),
		detail: t("settings.extraModular.detail"),
		on: settings.allowExtraModularSets
	};
}
/**
* "Show preconstructed decks" under Gameplay (issue #755): the Decks screen's list. Settings only, so not in
* `settingsRowInfoOf`. It never takes a precon out of Take your seats.
*/
function showPreconDecksRowInfoOf(settings) {
	return {
		id: "show-precon-decks",
		title: t("settings.showPrecons.title"),
		detail: t("settings.showPrecons.detail"),
		on: settings.showPreconDecks
	};
}
/** "Faded art on campaign pages" under Animation and display (issue #609). Settings only, not Pause's in-game group, so it is not in `settingsRowInfoOf`. */
function fadedCampaignArtRowInfoOf(settings) {
	return {
		id: "faded-campaign-art",
		title: t("settings.fadedArt.title"),
		detail: t("settings.fadedArt.detail"),
		on: settings.fadedCampaignArt
	};
}
/**
* Settings > More > Custom content (issue #734): whether new custom content starts unlocked. Settings only, not Pause's
* in-game group.
*/
function customUnlockedRowInfoOf(settings) {
	return {
		id: "custom-unlocked",
		title: t("settings.customUnlocked.title"),
		detail: t("settings.customUnlocked.detail"),
		on: settings.customUnlocked
	};
}
/**
* Settings > More > Cheats (the owner, 2026-11-19): whether Pause offers Manual adjust (#791). Off by default;
* turning it on asks first (`cheatUnlockWarningOf`).
*/
function manualAdjustRowInfoOf(settings) {
	return {
		id: "manual-adjust",
		title: t("settings.manualAdjust.title"),
		detail: t("settings.manualAdjust.detail"),
		on: settings.allowManualAdjust
	};
}
var customPlacementLabels = () => ({
	top: t("settings.top"),
	bottom: t("settings.bottom"),
	mixed: t("settings.customPlacement.mixed")
});
/** Settings > More > Custom content (issue #734): where installed packs' heroes and scenarios sit in the lists. */
function customPlacementRowInfoOf(settings) {
	return {
		title: t("settings.customPlacement.title"),
		detail: t("settings.customPlacement.detail"),
		options: [
			"top",
			"bottom",
			"mixed"
		].map((value) => ({
			value,
			label: customPlacementLabels()[value]
		})),
		selected: settings.customPlacement
	};
}
/** `settings` with the custom content placement set; a value that is not one of the three changes nothing. */
function nextSettingsAfterCustomPlacement(settings, value) {
	return CUSTOM_PLACEMENT_VALUES.includes(value) ? {
		...settings,
		customPlacement: value
	} : settings;
}
/** The desktop app's "Show my game on Discord" row. Drawn only there, so it is not in `settingsRowInfoOf` (shared with Pause). */
function discordRowInfoOf(settings) {
	return {
		id: "discord-presence",
		title: t("settings.discord.title"),
		detail: t("settings.discord.detail"),
		on: settings.discordPresence
	};
}
/** Settings > More > Online name (#880): one button showing the name (or asking for one); it opens the name sheet. */
function onlineNameRowInfoOf(settings) {
	return {
		title: t("online.nameSetting"),
		detail: t("online.nameSettingDetail"),
		options: [{
			value: "change",
			label: settings.onlineName || t("online.nameSettingNone")
		}],
		selected: ""
	};
}
/** "Let people watch my games" (#876): off until switched on; anyone with the watch link can then watch. */
function liveWatchRowInfoOf(settings) {
	return {
		id: "live-watch",
		title: t("live.setting.title"),
		detail: t("live.setting.detail"),
		on: settings.liveWatch
	};
}
/**
* Settings ▸ More ▸ Earned items (issue #291): one toggle per earned item. One not earned yet is still listed, dim, and
* says how to earn it instead of what it does.
*/
function earnedItemRowInfoOf(settings, earned) {
	return EARNED_ITEMS.map((item) => ({
		id: item.id,
		title: t(`settings.earned.${item.id}.title`),
		detail: t(`settings.earned.${item.id}.detail`),
		on: earned.has(item.id) && settings[item.setting],
		...earned.has(item.id) ? {} : { unavailable: t(`settings.earned.${item.id}.howToEarn`) }
	}));
}
/**
* The value "Sharper text" should switch *to* when it's off, given the density the game draws at
* (`platform/screen-settings.ts#drawnDensity`: the pixel ratio or the render scale, couch mode's included). What "off"
* restores is always `1`.
*/
function sharperTextTargetResolution(devicePixelRatio) {
	return Math.min(2, Math.max(1, devicePixelRatio || 1));
}
/**
* `settings` with one row's toggle applied — the one place that logic lives,
* so Pause's inline "Table" group and the standalone Settings screen flip the
* same field the same way.
*/
function nextSettingsAfterToggle(settings, id, devicePixelRatio) {
	switch (id) {
		case "reduced-motion": return {
			...settings,
			reducedMotion: !settings.reducedMotion
		};
		case "sharper-text": return {
			...settings,
			textResolution: settings.textResolution > 1 ? 1 : sharperTextTargetResolution(devicePixelRatio)
		};
		case "large-card-text": return {
			...settings,
			largeCardText: !settings.largeCardText
		};
		case "dark-mode": return {
			...settings,
			darkMode: !settings.darkMode
		};
		case "sound": return {
			...settings,
			sound: !settings.sound
		};
		case "music-shuffle": return {
			...settings,
			musicShuffle: !settings.musicShuffle
		};
		case "confirm-end-turn": return {
			...settings,
			confirmBeforeEndTurn: !settings.confirmBeforeEndTurn
		};
		case "deck-copy-limits": return {
			...settings,
			deckCopyLimits: !settings.deckCopyLimits
		};
		case "extra-modular-sets": return {
			...settings,
			allowExtraModularSets: !settings.allowExtraModularSets
		};
		case "show-precon-decks": return {
			...settings,
			showPreconDecks: !settings.showPreconDecks
		};
		case "not-offered-notices": return {
			...settings,
			notOfferedNotices: !settings.notOfferedNotices
		};
		case "same-name-conflict": return {
			...settings,
			sameNameHeroAllyConflict: !settings.sameNameHeroAllyConflict
		};
		case "deck-counts-hero": return {
			...settings,
			deckCountsHero: !settings.deckCountsHero
		};
		case "deck-counts-encounter": return {
			...settings,
			deckCountsEncounter: !settings.deckCountsEncounter
		};
		case "deck-boost-average": return {
			...settings,
			deckBoostAverage: !settings.deckBoostAverage
		};
		case "hover-hero": return {
			...settings,
			hoverHeroCard: !settings.hoverHeroCard
		};
		case "hover-villain": return {
			...settings,
			hoverVillainCard: !settings.hoverVillainCard
		};
		case "large-schemes": return {
			...settings,
			largeSchemes: !settings.largeSchemes
		};
		case "scheme-stack": return {
			...settings,
			schemeStack: !settings.schemeStack
		};
		case "faded-campaign-art": return {
			...settings,
			fadedCampaignArt: !settings.fadedCampaignArt
		};
		case "discord-presence": return {
			...settings,
			discordPresence: !settings.discordPresence
		};
		case "live-watch": return {
			...settings,
			liveWatch: !settings.liveWatch
		};
		case "custom-unlocked": return {
			...settings,
			customUnlocked: !settings.customUnlocked
		};
		case "manual-adjust": return {
			...settings,
			allowManualAdjust: !settings.allowManualAdjust
		};
		case "ultron-drone-art": return {
			...settings,
			ultronDroneArt: !settings.ultronDroneArt
		};
		case "promo-art": return {
			...settings,
			promoArtOn: !settings.promoArtOn
		};
	}
}
/** "Full — Every step explained" / "Hints — Only before mistakes" / "Off — Glossary stays on" (docs/guided-mode.md §3.9, the debrief tile). */
var guideLevelOptions = () => [
	{
		value: "full",
		label: t("settings.guide.full"),
		detail: t("settings.guide.fullDetail")
	},
	{
		value: "hints",
		label: t("settings.guide.hints"),
		detail: t("settings.guide.hintsDetail")
	},
	{
		value: "off",
		label: t("settings.guide.off"),
		detail: t("settings.guide.offDetail")
	}
];
/** The Guide level row's text for Settings' search: it draws no detail line of its own, its options say it. */
var guideLevelSearchDetail = () => guideLevelOptions().map((o) => `${o.label}: ${o.detail}.`).join(" ");
var warningRowCopy = () => ({
	schemeFinish: {
		title: t("settings.warning.schemeFinish.title"),
		detail: t("settings.warning.schemeFinish.detail")
	},
	lethal: {
		title: t("settings.warning.lethal.title"),
		detail: t("settings.warning.lethal.detail")
	},
	schemeClose: {
		title: t("settings.warning.schemeClose.title"),
		detail: t("settings.warning.schemeClose.detail")
	},
	flipDanger: {
		title: t("settings.warning.flipDanger.title"),
		detail: t("settings.warning.flipDanger.detail")
	},
	wastedPay: {
		title: t("settings.warning.wastedPay.title"),
		detail: t("settings.warning.wastedPay.detail")
	}
});
/** The Guide group's own rows, in draw order, from the live `GuidePrefs`. */
function guideRowInfoOf(prefs) {
	return [
		{
			kind: "segmented",
			id: "guide-level",
			title: t("settings.guide.level"),
			options: guideLevelOptions(),
			selected: prefs.level
		},
		{
			kind: "action",
			id: "play-tutorial",
			title: prefs.tutorial.finished ? t("settings.guide.replayTutorial") : t("settings.guide.playTutorial"),
			detail: t("settings.guide.tutorialDetail")
		},
		{
			kind: "action",
			id: "aspect-lessons",
			title: t("settings.guide.aspectLessons"),
			detail: t("settings.guide.aspectLessonsDetail")
		},
		...SILENCED_WARNING_KEYS.map((key) => ({
			kind: "toggle",
			id: key,
			title: warningRowCopy()[key].title,
			detail: warningRowCopy()[key].detail,
			on: !prefs.silencedWarnings.includes(key)
		}))
	];
}
/**
* `prefs` with one Guide row's control applied — the one place that logic lives, mirroring
* `nextSettingsAfterToggle` above. `level` is only read for `"guide-level"`; the two action rows carry no prefs
* change of their own — opening the "How to play" hub is `scenes/settings.ts#activateGuideRow`'s own job, a
* navigation rather than a preference.
*/
function nextGuidePrefsAfterRow(prefs, id, level) {
	if (id === "guide-level") return withLevel(prefs, level ?? prefs.level);
	if (id === "play-tutorial" || id === "aspect-lessons") return prefs;
	return prefs.silencedWarnings.includes(id) ? unsilenceWarning(prefs, id) : silenceWarning(prefs, id);
}
/** The text an action or toggle row after "Guide level" actually renders — `row.unavailable ?? row.detail` for an action row (both scenes' own layout pass this to `settingsLayout`/`pauseLayout` to size the row), `row.detail` for a toggle. */
function guideRowDetailOf(row) {
	return row.kind === "action" ? row.unavailable ?? row.detail : row.detail;
}
var villainAutoAdvanceOptions = () => [
	{
		value: "off",
		label: t("settings.optionOff"),
		detail: t("settings.villainAuto.offDetail")
	},
	{
		value: "afterPause",
		label: t("settings.villainAuto.afterPause"),
		detail: t("settings.villainAuto.afterPauseDetail")
	},
	{
		value: "on",
		label: t("settings.optionOn"),
		detail: t("settings.villainAuto.onDetail")
	}
];
var villainBeatSpeedOptions = () => [
	{
		value: "slow",
		label: t("settings.slow"),
		detail: t("settings.beatSpeed.slowDetail")
	},
	{
		value: "normal",
		label: t("settings.normal"),
		detail: ""
	},
	{
		value: "fast",
		label: t("settings.fast"),
		detail: t("settings.beatSpeed.fastDetail")
	}
];
var flipEncounterSpeedOptions = () => [
	{
		value: "slow",
		label: t("settings.slow"),
		detail: t("settings.flipSpeed.slowDetail")
	},
	{
		value: "normal",
		label: t("settings.normal"),
		detail: ""
	},
	{
		value: "off",
		label: t("settings.optionOff"),
		detail: t("settings.flipSpeed.offDetail")
	}
];
function villainRowInfoOf(settings) {
	return {
		autoAdvance: {
			title: t("settings.villainAuto.title"),
			detail: t("settings.villainAuto.detail"),
			options: villainAutoAdvanceOptions(),
			selected: settings.villainAutoAdvance
		},
		hold: {
			title: t("settings.villainHold.title"),
			detail: t("settings.villainHold.detail"),
			on: settings.holdEncounterCards
		},
		flip: {
			title: t("settings.villainFlip.title"),
			detail: t("settings.villainFlip.detail"),
			on: settings.flipEncounterCards
		},
		flipSpeed: {
			title: t("settings.flipSpeed.title"),
			detail: t("settings.flipSpeed.detail"),
			options: flipEncounterSpeedOptions(),
			selected: settings.flipEncounterSpeed
		},
		beatSpeed: {
			title: t("settings.beatSpeed.title"),
			detail: t("settings.beatSpeed.detail"),
			options: villainBeatSpeedOptions(),
			selected: settings.villainBeatSpeed
		},
		dock: {
			title: t("settings.villainDock.title"),
			detail: t("settings.villainDock.detail"),
			on: settings.villainDockTable
		}
	};
}
/** `settings` with one Villain phase control applied; `value` is read only for the two choice rows. */
function nextSettingsAfterVillainRow(settings, id, value) {
	switch (id) {
		case "villain-auto": return villainAutoAdvanceOptions().some((o) => o.value === value) ? {
			...settings,
			villainAutoAdvance: value
		} : settings;
		case "villain-speed": return villainBeatSpeedOptions().some((o) => o.value === value) ? {
			...settings,
			villainBeatSpeed: value
		} : settings;
		case "villain-flip-speed": return flipEncounterSpeedOptions().some((o) => o.value === value) ? {
			...settings,
			flipEncounterSpeed: value
		} : settings;
		case "villain-hold": return {
			...settings,
			holdEncounterCards: !settings.holdEncounterCards
		};
		case "villain-flip": return {
			...settings,
			flipEncounterCards: !settings.flipEncounterCards
		};
		case "villain-dock": return {
			...settings,
			villainDockTable: !settings.villainDockTable
		};
	}
}
var cardHoverScaleLabels = () => ({
	off: t("settings.optionOff"),
	"1.5x": "1.5×",
	"2x": "2×",
	"2.5x": "2.5×",
	"3x": "3×",
	"4x": "4×"
});
var VOLUME_STEPS = [
	"0",
	"25",
	"50",
	"75",
	"100"
];
function volumeRowInfo(title, detail, percent) {
	const volume = clampMusicVolume(percent);
	const selected = VOLUME_STEPS.reduce((best, step) => Math.abs(Number(step) - volume) < Math.abs(Number(best) - volume) ? step : best);
	return {
		title,
		detail,
		options: VOLUME_STEPS.map((value) => ({
			value,
			label: value === "0" ? t("settings.optionOff") : `${value}%`
		})),
		selected
	};
}
/** The game's volume in the Windows mixer, as last read (`platform/app-volume.ts`). */
function gameVolumeRowInfoOf(mixerPercent) {
	return volumeRowInfo(t("settings.gameVolume.title"), t("settings.gameVolume.detail"), mixerPercent);
}
function musicVolumeRowInfoOf(settings, mixer) {
	return volumeRowInfo(t("settings.musicVolume.title"), mixer ? t("settings.musicVolume.detailMixer") : t("settings.musicVolume.detail"), settings.musicVolume);
}
function effectsVolumeRowInfoOf(settings) {
	return volumeRowInfo(t("settings.effectsVolume.title"), t("settings.effectsVolume.detail"), settings.effectsVolume);
}
/** `settings` with the music volume set to a step; a value that is not a step changes nothing. */
function nextSettingsAfterMusicVolume(settings, value) {
	return VOLUME_STEPS.includes(value) ? {
		...settings,
		musicVolume: Number(value)
	} : settings;
}
/** `settings` with the effects volume set to a step; a value that is not a step changes nothing. */
function nextSettingsAfterEffectsVolume(settings, value) {
	return VOLUME_STEPS.includes(value) ? {
		...settings,
		effectsVolume: Number(value)
	} : settings;
}
function cardHoverRowInfoOf(settings) {
	return {
		title: t("settings.cardHover.title"),
		detail: t("settings.cardHover.detail"),
		options: CARD_HOVER_SCALE_VALUES.map((value) => ({
			value,
			label: cardHoverScaleLabels()[value]
		})),
		selected: settings.cardHoverScale
	};
}
/** `settings` with the hover size set; a value that is not one of the seven changes nothing. */
function nextSettingsAfterCardHover(settings, value) {
	return CARD_HOVER_SCALE_VALUES.includes(value) ? {
		...settings,
		cardHoverScale: value
	} : settings;
}
var cardSizeLabels = () => ({
	standard: t("settings.cardSize.standard"),
	same: t("settings.cardSize.same"),
	large: t("settings.large"),
	xlarge: t("settings.cardSize.xlarge")
});
var inspectCardLabels = () => ({
	large: t("settings.inspectCard.large"),
	sideBySide: t("settings.inspectCard.sideBySide")
});
/** The phone-portrait Inspect layout (#358): the scan across the sheet, or the older small scan beside the text. */
function inspectCardRowInfoOf(settings) {
	return {
		title: t("settings.inspectCard.title"),
		detail: t("settings.inspectCard.detail"),
		options: INSPECT_CARD_VALUES.map((value) => ({
			value,
			label: inspectCardLabels()[value]
		})),
		selected: settings.inspectCard
	};
}
/** `settings` with the Inspect layout set; a value that is not one of the two changes nothing. */
function nextSettingsAfterInspectCard(settings, value) {
	return INSPECT_CARD_VALUES.includes(value) ? {
		...settings,
		inspectCard: value
	} : settings;
}
/** "Card art language" (#337): the languages this bundle carries (the web carries all; a native installer one, so no row). */
function cardLanguageRowInfoOf(settings) {
	const carried = availableCardLanguages();
	return {
		title: t("settings.cardLanguage.title"),
		detail: t("settings.cardLanguage.detail"),
		options: carried.map((value) => ({
			value,
			label: CARD_LANGUAGE_NAMES[value]
		})),
		selected: carried.includes(settings.cardLanguage) ? settings.cardLanguage : carried[0] ?? "en"
	};
}
/** `settings` with the card art language set; one this bundle does not carry changes nothing. */
function nextSettingsAfterCardLanguage(settings, value) {
	return CARD_LANGUAGES.includes(value) && availableCardLanguages().includes(value) ? {
		...settings,
		cardLanguage: value
	} : settings;
}
function cardSizeRowInfoOf(settings) {
	return {
		title: t("settings.cardSize.title"),
		detail: t("settings.cardSize.detail"),
		options: CARD_SIZE_VALUES.map((value) => ({
			value,
			label: cardSizeLabels()[value]
		})),
		selected: settings.cardSize
	};
}
/** `settings` with the card size set; a value that is not one of the three changes nothing. */
function nextSettingsAfterCardSize(settings, value) {
	return CARD_SIZE_VALUES.includes(value) ? {
		...settings,
		cardSize: value
	} : settings;
}
var playAreaOrderLabels = () => ({
	played: t("settings.playAreaOrder.played"),
	type: t("settings.playAreaOrder.type"),
	cost: t("settings.playAreaOrder.cost"),
	name: t("settings.playAreaOrder.name")
});
var schemeFanBackgroundLabels = () => ({
	"0": t("settings.fanBackground.none"),
	"25": "25%",
	"50": "50%",
	"75": "75%",
	"100": t("settings.fanBackground.solid")
});
/** "Fan background" under Cards: how solid the paper behind the scheme fan's cards is. Settings only, like Card size. */
function schemeFanBackgroundRowInfoOf(settings) {
	return {
		title: t("settings.fanBackground.title"),
		detail: t("settings.fanBackground.detail"),
		options: SCHEME_FAN_BACKGROUND_VALUES.map((value) => ({
			value,
			label: schemeFanBackgroundLabels()[value]
		})),
		selected: settings.schemeFanBackground
	};
}
var threatMeterStyleLabels = () => ({
	box: t("settings.threatMeterStyle.box"),
	tall: t("settings.threatMeterStyle.tall"),
	beside: t("settings.threatMeterStyle.beside"),
	outline: t("settings.threatMeterStyle.outline")
});
/** "Threat bar" under Cards: how a scheme's threat meter shows its count (`Settings.threatMeterStyle`). */
function threatMeterStyleRowInfoOf(settings) {
	return {
		title: t("settings.threatMeterStyle.title"),
		detail: t("settings.threatMeterStyle.detail"),
		options: THREAT_METER_STYLE_VALUES.map((value) => ({
			value,
			label: threatMeterStyleLabels()[value]
		})),
		selected: settings.threatMeterStyle
	};
}
/** `settings` with the threat meter's style set; a value that is not one of the four changes nothing. */
function nextSettingsAfterThreatMeterStyle(settings, value) {
	return THREAT_METER_STYLE_VALUES.includes(value) ? {
		...settings,
		threatMeterStyle: value
	} : settings;
}
/** `settings` with the scheme fan's background set; a value that is not one of the five changes nothing. */
function nextSettingsAfterSchemeFanBackground(settings, value) {
	return SCHEME_FAN_BACKGROUND_VALUES.includes(value) ? {
		...settings,
		schemeFanBackground: value
	} : settings;
}
/** "Play area order" under Cards (#768): how the cards in a play area are laid out. Only the drawing changes. */
function playAreaOrderRowInfoOf(settings) {
	return {
		title: t("settings.playAreaOrder.title"),
		detail: t("settings.playAreaOrder.detail"),
		options: PLAY_AREA_ORDER_VALUES.map((value) => ({
			value,
			label: playAreaOrderLabels()[value]
		})),
		selected: settings.playAreaOrder
	};
}
/** `settings` with the play area order set; a value that is not one of the four changes nothing. */
function nextSettingsAfterPlayAreaOrder(settings, value) {
	return PLAY_AREA_ORDER_VALUES.includes(value) ? {
		...settings,
		playAreaOrder: value
	} : settings;
}
var deckListOnOpenLabels = () => ({
	all: t("settings.deckListOnOpen.all"),
	precon: t("settings.deckListOnOpen.precon"),
	build: t("settings.deckListOnOpen.build"),
	community: t("settings.deckListOnOpen.community"),
	last: t("settings.deckListOnOpen.last")
});
/** "Deck list on open" under Gameplay (#755): which list the Decks screen opens on. Hiding precons drops that option. */
function deckListOnOpenRowInfoOf(settings) {
	return {
		title: t("settings.deckListOnOpen.title"),
		detail: t("settings.deckListOnOpen.detail"),
		options: DECK_LIST_ON_OPEN_VALUES.filter((value) => value !== "precon" || settings.showPreconDecks).map((value) => ({
			value,
			label: deckListOnOpenLabels()[value]
		})),
		selected: settings.deckListOnOpen === "precon" && !settings.showPreconDecks ? "all" : settings.deckListOnOpen
	};
}
/** `settings` with the opening list set; a value that is not one of the five changes nothing. */
function nextSettingsAfterDeckListOnOpen(settings, value) {
	return DECK_LIST_ON_OPEN_VALUES.includes(value) ? {
		...settings,
		deckListOnOpen: value
	} : settings;
}
/** "Undo past your turn" under More > Cheats (issues #791, #899): allow, warn first, or off. */
function undoPastTurnRowInfoOf(settings) {
	return {
		title: t("settings.undoPastTurn.title"),
		detail: t("settings.undoPastTurn.detail"),
		options: [
			{
				value: "allow",
				label: t("settings.undoPastTurn.allow")
			},
			{
				value: "warn",
				label: t("settings.undoPastTurn.warn")
			},
			{
				value: "off",
				label: t("settings.optionOff")
			}
		],
		selected: settings.undoPastTurn
	};
}
/**
* The warning a settings change must show before it lands, or null (BluefireF5ran and the owner, 2026-11-19): turning
* Undo past your turn on from Off, or turning Allow manual adjust on. Either lets a game stop counting, which a player
* should only ever find out about up front. Moving between Warn and Allow, or turning either off, asks nothing.
*/
function cheatUnlockWarningOf(before, after) {
	if (before.undoPastTurn === "off" && after.undoPastTurn !== "off") return {
		title: t("settings.cheat.undo.title"),
		sentence: t("settings.cheat.undo.sentence"),
		confirmLabel: t("settings.cheat.undo.confirm")
	};
	if (!before.allowManualAdjust && after.allowManualAdjust) return {
		title: t("settings.cheat.adjust.title"),
		sentence: t("settings.cheat.adjust.sentence"),
		confirmLabel: t("settings.cheat.adjust.confirm")
	};
	return null;
}
/** `settings` with Undo's reach set; a value that is not one of the three changes nothing. */
function nextSettingsAfterUndoPastTurn(settings, value) {
	return UNDO_PAST_TURN_VALUES.includes(value) ? {
		...settings,
		undoPastTurn: value
	} : settings;
}
/** "Signature cards" under Gameplay (issue #531): free, standard (kept at the set's count) or hidden from the pool. */
function deckSignatureRowInfoOf(settings) {
	return {
		title: t("settings.signature.title"),
		detail: t("settings.signature.detail"),
		options: [
			{
				value: "free",
				label: t("settings.signature.free")
			},
			{
				value: "standard",
				label: t("settings.signature.standard")
			},
			{
				value: "hidden",
				label: t("settings.signature.hidden")
			}
		],
		selected: settings.deckSignatureCards
	};
}
/** `settings` with the signature cards rule set; a value that is not one of the three changes nothing. */
function nextSettingsAfterDeckSignature(settings, value) {
	return DECK_SIGNATURE_CARDS_VALUES.includes(value) ? {
		...settings,
		deckSignatureCards: value
	} : settings;
}
/** "Fade color" under Animation and display, after Faded art on campaign pages (issue #609). */
function fadeColorRowInfoOf(settings) {
	return {
		title: t("settings.fadeColor.title"),
		detail: t("settings.fadeColor.detail"),
		options: CAMPAIGN_FADE_COLOR_VALUES.map((value) => ({
			value,
			label: t(CAMPAIGN_FADE_COLOR_KEYS[value])
		})),
		selected: settings.campaignFadeColor
	};
}
/** `settings` with the fade color set; a value that is not one of the five changes nothing. */
function nextSettingsAfterFadeColor(settings, value) {
	return CAMPAIGN_FADE_COLOR_VALUES.includes(value) ? {
		...settings,
		campaignFadeColor: value
	} : settings;
}
function tokenMotionRowInfoOf(settings) {
	return {
		title: t("settings.tokenMotion.title"),
		detail: settings.reducedMotion ? t("settings.tokenMotion.detailReduced") : t("settings.tokenMotion.detail"),
		options: FIRST_PLAYER_TOKEN_MOTION_VALUES.map((value) => ({
			value,
			label: t(FIRST_PLAYER_TOKEN_MOTION_KEYS[value])
		})),
		selected: settings.firstPlayerTokenMotion
	};
}
/** `settings` with the token's motion set; a value that is not one of the seven changes nothing. */
function nextSettingsAfterTokenMotion(settings, value) {
	return FIRST_PLAYER_TOKEN_MOTION_VALUES.includes(value) ? {
		...settings,
		firstPlayerTokenMotion: value
	} : settings;
}
var achievementPopupTimeLabels = () => ({
	off: t("settings.optionOff"),
	"3s": "3 s",
	"5s": "5 s",
	"8s": "8 s",
	"10s": "10 s"
});
var achievementPopupPlaceLabels = () => ({
	titleBar: t("settings.popupPlace.titleBar"),
	top: t("settings.top"),
	middle: t("settings.popupPlace.middle"),
	bottom: t("settings.bottom")
});
var achievementPopupSizeLabels = () => ({
	small: t("settings.popupSize.small"),
	medium: t("settings.popupSize.medium"),
	large: t("settings.large")
});
function achievementPopupSizeRowInfoOf(settings) {
	return {
		title: t("settings.popupSize.title"),
		detail: t("settings.popupSize.detail"),
		options: ACHIEVEMENT_POPUP_SIZE_VALUES.map((value) => ({
			value,
			label: achievementPopupSizeLabels()[value]
		})),
		selected: settings.achievementPopupSize
	};
}
/** `settings` with the popup's size set; a value that is not one of the three changes nothing. */
function nextSettingsAfterAchievementPopupSize(settings, value) {
	return ACHIEVEMENT_POPUP_SIZE_VALUES.includes(value) ? {
		...settings,
		achievementPopupSize: value
	} : settings;
}
function achievementPopupTimeRowInfoOf(settings) {
	return {
		title: t("settings.popupTime.title"),
		detail: settings.achievementPopupTime === "off" ? t("settings.popupTime.detailOff") : t("settings.popupTime.detail"),
		options: ACHIEVEMENT_POPUP_TIME_VALUES.map((value) => ({
			value,
			label: achievementPopupTimeLabels()[value]
		})),
		selected: settings.achievementPopupTime
	};
}
function achievementPopupPlaceRowInfoOf(settings) {
	return {
		title: t("settings.popupPlace.title"),
		detail: t("settings.popupPlace.detail"),
		options: ACHIEVEMENT_POPUP_PLACE_VALUES.map((value) => ({
			value,
			label: achievementPopupPlaceLabels()[value]
		})),
		selected: settings.achievementPopupPlace
	};
}
/** The Hero art row: Game art, Card art, and Promo art once a promo is on offer (`view/hero-art-choice.ts`). */
function heroArtRowInfoOf(settings, promoShown) {
	return {
		title: t("settings.heroArt.title"),
		detail: t("settings.heroArt.detail"),
		options: heroArtChoicesOf(promoShown).map((value) => ({
			value,
			label: t(HERO_ART_KEYS[value])
		})),
		selected: heroArtInForce(settings.heroArt, promoShown)
	};
}
/** `settings` with the hero art set; a value that is not one of the three changes nothing. */
function nextSettingsAfterHeroArt(settings, value) {
	return HERO_ART_VALUES.includes(value) ? {
		...settings,
		heroArt: value
	} : settings;
}
/** `settings` with the popup's time set; a value that is not one of the seven changes nothing. */
function nextSettingsAfterAchievementPopupTime(settings, value) {
	return ACHIEVEMENT_POPUP_TIME_VALUES.includes(value) ? {
		...settings,
		achievementPopupTime: value
	} : settings;
}
/** `settings` with the popup's position set; a value that is not one of the four changes nothing. */
function nextSettingsAfterAchievementPopupPlace(settings, value) {
	return ACHIEVEMENT_POPUP_PLACE_VALUES.includes(value) ? {
		...settings,
		achievementPopupPlace: value
	} : settings;
}
var displayModeLabels = () => ({
	windowed: t("settings.displayMode.windowed"),
	borderless: t("settings.displayMode.borderless"),
	fullscreen: t("settings.displayMode.fullscreen")
});
function displayModeRowInfoOf(settings) {
	return {
		title: t("settings.displayMode.title"),
		detail: t("settings.displayMode.detail"),
		options: DISPLAY_MODE_VALUES.map((value) => ({
			value,
			label: displayModeLabels()[value]
		})),
		selected: settings.displayMode
	};
}
/** `settings` with the window mode set; a value that is not one of the three changes nothing. */
function nextSettingsAfterDisplayMode(settings, value) {
	return DISPLAY_MODE_VALUES.includes(value) ? {
		...settings,
		displayMode: value
	} : settings;
}
function couchModeRowInfoOf(settings, base = {
	width: Infinity,
	height: Infinity
}) {
	return {
		title: t("settings.couchMode.title"),
		detail: t("settings.couchMode.detail"),
		options: COUCH_MODE_VALUES.filter((value) => value === "off" || value === settings.couchMode || couchFactorFits(couchModeFactor(value), base)).map((value) => ({
			value,
			label: value === "off" ? t("settings.optionOff") : value
		})),
		selected: settings.couchMode
	};
}
/** `settings` with couch mode set; a value that is not one of the seven changes nothing. */
function nextSettingsAfterCouchMode(settings, value) {
	return COUCH_MODE_VALUES.includes(value) ? {
		...settings,
		couchMode: value
	} : settings;
}
/** " Recommended for this device (mid-range: 6 GB, Adreno 642L): 720p." */
function adviceSentence(advice, choice, withReason) {
	const reason = withReason ? ` (${advice.tier}${advice.summary ? `: ${advice.summary}` : ""})` : "";
	return ` ${t("settings.advice", {
		reason,
		choice
	})}`;
}
function renderScaleRowInfoOf(settings, screen, advice) {
	const native = renderScaleFactorOf("native", screen.devicePixelRatio);
	const short = Math.min(screen.width, screen.height);
	const offered = RENDER_SCALE_VALUES.filter((value) => value === "native" || renderScaleFactorOf(value, screen.devicePixelRatio) < native);
	const selected = offered.includes(settings.renderScale) ? settings.renderScale : "native";
	const factor = renderScaleFactorOf(selected, screen.devicePixelRatio);
	const size = `${Math.round(screen.width * factor)} × ${Math.round(screen.height * factor)}`;
	const options = offered.map((value) => ({
		value,
		label: value === "native" ? t("settings.native") : `${Math.round(short * renderScaleFactorOf(value, screen.devicePixelRatio))}p`
	}));
	const recommended = advice && (options.find((o) => o.value === advice.renderScale) ?? options[0]);
	const detail = selected === "native" ? t("settings.renderScale.detailNative", { size }) : t("settings.renderScale.detailScaled", { size });
	return {
		title: t("settings.renderScale.title"),
		detail: advice && recommended ? detail + adviceSentence(advice, recommended.label, true) : detail,
		options,
		selected
	};
}
/** `settings` with the render scale set; a value that is not one of the four changes nothing. */
/** Whether Settings draws the Render scale row (and so whether a search can find it): a 1x screen has nothing below
* Native to offer, so the row is left out there. */
function renderScaleRowShown(info) {
	return info.options.length > 1;
}
function nextSettingsAfterRenderScale(settings, value) {
	return RENDER_SCALE_VALUES.includes(value) ? {
		...settings,
		renderScale: value
	} : settings;
}
var frameRateLabels = () => ({
	screen: t("settings.frameRate.screen"),
	"60": "60 fps",
	"30": "30 fps"
});
/**
* Match screen, 60 and 30. `maxRefreshRate` is the screen's fastest mode as the app reports it (null until read): a
* 60 Hz screen gets no separate 60 fps choice. `powerSaving`: the device is in power saving mode, which caps it at 30.
*/
function frameRateRowInfoOf(settings, maxRefreshRate, powerSaving = false, advice) {
	const offered = FRAME_RATE_VALUES.filter((value) => value !== "60" || maxRefreshRate === null || maxRefreshRate > 61);
	const selected = offered.includes(settings.frameRate) ? settings.frameRate : "screen";
	const rate = maxRefreshRate === null ? "" : ` (${maxRefreshRate} Hz)`;
	const detail = selected === "screen" ? t("settings.frameRate.detailScreen", { rate }) : t("settings.frameRate.detailCapped", { fps: selected });
	const recommended = advice && (offered.includes(advice.frameRate) ? advice.frameRate : "screen");
	const advised = recommended ? detail + adviceSentence(advice, frameRateLabels()[recommended], false) : detail;
	return {
		title: t("settings.frameRate.title"),
		detail: powerSaving ? `${advised} ${powerSavingRowNote()}` : advised,
		options: offered.map((value) => ({
			value,
			label: frameRateLabels()[value]
		})),
		selected
	};
}
/** `settings` with the frame rate set; a value that is not one of the three changes nothing. */
function nextSettingsAfterFrameRate(settings, value) {
	return FRAME_RATE_VALUES.includes(value) ? {
		...settings,
		frameRate: value
	} : settings;
}
/** "1920x1080" as "1920 × 1080"; Native as "Native", or "Native · 3440 × 1440" once the monitor's size is known. */
function resolutionLabelOf(size, native = null) {
	const px = resolutionPixelsOf(size);
	if (px !== null) return `${px.width} × ${px.height}`;
	return native === null ? t("settings.native") : t("settings.nativeSize", {
		width: native.width,
		height: native.height
	});
}
/**
* `offered` is the resolutions the current monitor offers in this mode (`resolutionOptionsFor`), listed with Native largest first;
* `native` is the monitor's own resolution. A saved resolution this monitor doesn't offer shows as Native, which is what
* the game then draws at.
*/
function resolutionRowInfoOf(settings, offered, native = null, switchesDisplayMode = false) {
	const sizeOf = (value) => value === "native" ? native : resolutionPixelsOf(value);
	const area = (value) => {
		const px = sizeOf(value);
		return px === null ? Number.POSITIVE_INFINITY : px.width * px.height;
	};
	const values = ["native", ...offered].sort((a, b) => area(b) - area(a) || (sizeOf(b)?.width ?? 0) - (sizeOf(a)?.width ?? 0));
	return {
		title: t("settings.resolution.title"),
		detail: settings.displayMode === "fullscreen" && switchesDisplayMode ? t("settings.resolution.detailFullscreen") : settings.displayMode === "windowed" ? t("settings.resolution.detailWindowed") : t("settings.resolution.detailScaled"),
		options: values.map((value) => ({
			value,
			label: resolutionLabelOf(value, native)
		})),
		selected: values.includes(settings.resolution) ? settings.resolution : "native"
	};
}
/** `settings` with the resolution set; a malformed one changes nothing. */
function nextSettingsAfterResolution(settings, value) {
	return value === "native" || resolutionPixelsOf(value) !== null ? {
		...settings,
		resolution: value
	} : settings;
}
export { nextSettingsAfterSchemeFanBackground as $, manualAdjustRowInfoOf as A, nextSettingsAfterCustomPlacement as B, guideLevelOptions as C, heroArtRowInfoOf as D, guideRowInfoOf as E, nextSettingsAfterAchievementPopupTime as F, nextSettingsAfterFadeColor as G, nextSettingsAfterDeckSignature as H, nextSettingsAfterCardHover as I, nextSettingsAfterInspectCard as J, nextSettingsAfterFrameRate as K, nextSettingsAfterCardLanguage as L, nextGuidePrefsAfterRow as M, nextSettingsAfterAchievementPopupPlace as N, inspectCardRowInfoOf as O, nextSettingsAfterAchievementPopupSize as P, nextSettingsAfterResolution as Q, nextSettingsAfterCardSize as R, gameVolumeRowInfoOf as S, guideRowDetailOf as T, nextSettingsAfterDisplayMode as U, nextSettingsAfterDeckListOnOpen as V, nextSettingsAfterEffectsVolume as W, nextSettingsAfterPlayAreaOrder as X, nextSettingsAfterMusicVolume as Y, nextSettingsAfterRenderScale as Z, effectsVolumeRowInfoOf as _, cardLanguageRowInfoOf as a, onlineNameRowInfoOf as at, fadedCampaignArtRowInfoOf as b, couchModeRowInfoOf as c, renderScaleRowShown as ct, deckCopyLimitsRowInfoOf as d, settingsRowInfoOf as dt, nextSettingsAfterThreatMeterStyle as et, deckListOnOpenRowInfoOf as f, showPreconDecksRowInfoOf as ft, earnedItemRowInfoOf as g, villainRowInfoOf as gt, displayModeRowInfoOf as h, undoPastTurnRowInfoOf as ht, cardHoverRowInfoOf as i, nextSettingsAfterVillainRow as it, musicVolumeRowInfoOf as j, liveWatchRowInfoOf as k, customPlacementRowInfoOf as l, resolutionRowInfoOf as lt, discordRowInfoOf as m, tokenMotionRowInfoOf as mt, achievementPopupSizeRowInfoOf as n, nextSettingsAfterTokenMotion as nt, cardSizeRowInfoOf as o, playAreaOrderRowInfoOf as ot, deckSignatureRowInfoOf as p, threatMeterStyleRowInfoOf as pt, nextSettingsAfterHeroArt as q, achievementPopupTimeRowInfoOf as r, nextSettingsAfterUndoPastTurn as rt, cheatUnlockWarningOf as s, renderScaleRowInfoOf as st, achievementPopupPlaceRowInfoOf as t, nextSettingsAfterToggle as tt, customUnlockedRowInfoOf as u, schemeFanBackgroundRowInfoOf as ut, extraModularSetsRowInfoOf as v, guideLevelSearchDetail as w, frameRateRowInfoOf as x, fadeColorRowInfoOf as y, nextSettingsAfterCouchMode as z };
