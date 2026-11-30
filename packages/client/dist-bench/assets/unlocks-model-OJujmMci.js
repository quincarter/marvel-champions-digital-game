import { C as customHeroMode, S as customFreeHint, T as customScenarioMode, _ as scenarioCycleOf, a as UNLOCK_CAMPAIGNS, d as localName, h as relock, o as UNLOCK_HEROES, s as UNLOCK_WAVES, u as gateHintOf, v as scenarioNameOf, w as customNameOf, y as unlockByHand } from "./unlocks-CShbzcl5.js";
import { s as POOL_SCENARIOS } from "./pool-H7vPnMc2.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
// src/view/unlocks-model.ts
/**
* Settings ▸ Unlocks: champion points, the "Unlock everything" switch, one switch per campaign, then every wave in
* release order with what opens it and one row per scenario and hero in it. Pure, so the wording, each switch's state and what a
* tap costs are tested without a canvas; the scene (`scenes/unlocks.ts`) only draws these rows, asks before
* anything costs points, and saves what a tap changes.
*/
var formatPoints = (points) => points.toLocaleString(artLanguageNow() === "en" ? "en-US" : artLanguageNow());
function pointsRowOf(unlocks) {
	const { earned, spent, total } = unlocks.points();
	if (unlocks.everything) return {
		title: t("unlocks.points.off"),
		detail: t("unlocks.points.offDetail")
	};
	return {
		title: t("unlocks.points.title", { points: formatPoints(total) }),
		detail: t("unlocks.points.detail", {
			earned: earnedLineOf(unlocks, earned),
			spent: formatPoints(spent)
		})
	};
}
/** Where every earned point came from, so a total is never a mystery: "Earned 200: first win against Rhino (+100), …". */
function earnedLineOf(unlocks, earned) {
	const sources = unlocks.pointsSources();
	if (sources.length === 0) return t("unlocks.points.none");
	const shown = sources.slice(0, 4).map((s) => `${s.label} (+${s.points})`);
	const more = sources.length > 4 ? t("unlocks.points.more", { count: sources.length - 4 }) : "";
	return t("unlocks.points.earned", {
		points: formatPoints(earned),
		list: shown.join(", "),
		more
	});
}
function unlockAllRowOf(unlocks) {
	const detail = unlocks.devUnlockAll ? t("unlocks.all.dev") : t("unlocks.all.detail");
	return {
		title: t("unlocks.all.title"),
		detail,
		on: unlocks.prefs.unlockAll
	};
}
/** Settings ▸ Unlocks' "Official print-and-play sets" switch: its own opt-in, apart from Unlock everything. */
function printAndPlayRowOf(unlocks) {
	return {
		title: t("unlocks.pnp.title"),
		detail: t("unlocks.pnp.detail"),
		on: unlocks.officialPrintAndPlay
	};
}
/** The prefs after tapping the print-and-play switch: flips only that flag, free and immediate. */
function printAndPlayTapOf(unlocks) {
	const { officialPrintAndPlay: _was, ...rest } = unlocks.prefs;
	return unlocks.officialPrintAndPlay ? rest : {
		...rest,
		officialPrintAndPlay: true
	};
}
function unlockListRowsOf(unlocks, heroes = UNLOCK_HEROES, campaigns = UNLOCK_CAMPAIGNS) {
	const rows = [{
		kind: "section",
		id: "section:campaigns",
		title: t("unlocks.section.campaigns")
	}];
	for (const campaign of campaigns) {
		const state = switchStateOf(unlocks, unlocks.campaignEarned(campaign.campaignId), (u) => u.prefs.campaignIds.includes(campaign.campaignId));
		const lock = unlocks.campaignHint(campaign.campaignId);
		rows.push({
			kind: "campaign",
			id: `campaign:${campaign.campaignId}`,
			target: {
				kind: "campaign",
				campaignId: campaign.campaignId
			},
			title: t("unlocks.campaignRow", {
				volume: campaign.volume,
				name: localName(campaign.name)
			}),
			detail: state === "earned" ? t("unlocks.state.earned") : state === "off" ? lock ?? t("unlocks.state.locked") : state === "on" ? t("unlocks.state.handCast") : t("unlocks.state.everything"),
			state
		});
	}
	rows.push({
		kind: "section",
		id: "section:heroes",
		title: t("unlocks.section.waves")
	});
	for (const status of unlocks.waves()) {
		rows.push({
			kind: "wave",
			id: `wave:${status.wave.cycleId}`,
			title: localName(status.wave.name),
			status: status.wave.gate === null ? t("unlocks.state.always") : status.earned ? t("unlocks.state.unlocked") : status.unlocked ? t("unlocks.state.setting") : status.lockReasonIn(artLanguageNow()) ?? t("unlocks.state.locked"),
			open: status.unlocked
		});
		for (const scenario of POOL_SCENARIOS.filter((sc) => scenarioCycleOf(sc) === status.wave.cycleId)) {
			const id = scenario.id;
			const state = status.wave.gate === null ? "always" : switchStateOf(unlocks, unlocks.scenarioEarned(id), (u) => u.prefs.scenarioIds.includes(id));
			rows.push({
				kind: "scenario",
				id: `scenario:${id}`,
				target: {
					kind: "scenario",
					scenarioId: id
				},
				title: t("unlocks.scenarioRow", { name: scenarioNameOf(id) }),
				detail: state === "always" ? t("unlocks.state.core") : state === "earned" ? t("unlocks.state.earned") : state === "off" ? unlocks.scenarioLock(scenario) ?? t("unlocks.state.locked") : state === "on" ? t("unlocks.state.hand") : t("unlocks.state.everything"),
				state
			});
		}
		for (const hero of heroes.filter((h) => h.cycleId === status.wave.cycleId)) {
			const always = status.wave.gate === null;
			const viaCampaign = unlocks.heroManual(hero.identityCardId) && !unlocks.prefs.heroIds.includes(hero.identityCardId);
			const state = always ? "always" : switchStateOf(unlocks, unlocks.heroEarned(hero.identityCardId), (u) => u.prefs.heroIds.includes(hero.identityCardId));
			const shownState = state === "off" && viaCampaign ? "all" : state;
			const hint = unlocks.heroHint(hero.identityCardId, artLanguageNow());
			rows.push({
				kind: "hero",
				id: `hero:${hero.identityCardId}`,
				target: {
					kind: "hero",
					identityCardId: hero.identityCardId
				},
				title: hero.name,
				detail: shownState === "always" ? t("unlocks.state.core") : shownState === "earned" ? `${t("unlocks.state.earned")}${hint ? ` · ${hint}` : ""}` : shownState === "off" ? unlocks.heroLock(hero.identityCardId, artLanguageNow()) ?? t("unlocks.state.locked") : shownState === "on" ? t("unlocks.state.hand") : unlocks.everything ? t("unlocks.state.everything") : t("unlocks.state.campaign"),
				state: shownState
			});
		}
	}
	return rows;
}
function switchStateOf(unlocks, earned, byHand) {
	if (earned) return "earned";
	if (unlocks.everything) return "all";
	return byHand(unlocks) ? "on" : "off";
}
/** Only a thing's own `on`/`off` switch does anything when tapped. */
var switchToggleable = (state) => state === "on" || state === "off";
var switchLabel = (state) => state === "always" ? t("unlocks.switch.open") : state === "earned" ? t("unlocks.switch.earned") : state === "off" ? t("settings.toggleOff") : t("settings.toggleOn");
/**
* Switching off is free and immediate. Switching on asks first whenever it costs points, and always for Unlock
* everything, which is free but switches points off; something already paid for once switches straight back on.
*/
function tapOf(unlocks, target, currentlyOn) {
	if (currentlyOn) return {
		kind: "apply",
		prefs: relock(unlocks.prefs, target)
	};
	if (unlocks.chargesFor(target).length === 0 && target.kind !== "everything") return {
		kind: "apply",
		prefs: unlockByHand(unlocks, target)
	};
	return {
		kind: "confirm",
		confirm: confirmOf(unlocks, target)
	};
}
/** A list row's tap. */
function rowTapOf(unlocks, row) {
	if (row.kind !== "hero" && row.kind !== "campaign" && row.kind !== "scenario" || !switchToggleable(row.state)) return null;
	return tapOf(unlocks, row.target, row.state === "on");
}
var lowerFirst = (text) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
/** The name and the free way in, for each kind of thing that can be bought. */
function subjectOf(unlocks, target) {
	switch (target.kind) {
		case "hero": {
			const custom = customHeroMode(target.identityCardId);
			if (custom !== null) return customSubjectOf(unlocks, custom, customNameOf(target.identityCardId), "hero");
			const name = UNLOCK_HEROES.find((h) => h.identityCardId === target.identityCardId)?.name ?? t("unlock.thisHero");
			const hint = unlocks.heroHint(target.identityCardId, artLanguageNow());
			return {
				name,
				title: t("unlock.unlockByHand", { name }),
				free: hint ? t("unlock.freeHero", {
					hint: lowerFirst(hint),
					name
				}) : null,
				note: ` ${t("unlock.noteHero", { name })}`
			};
		}
		case "campaign": {
			const campaign = UNLOCK_CAMPAIGNS.find((c) => c.campaignId === target.campaignId);
			const wave = UNLOCK_WAVES.find((w) => w.campaignId === target.campaignId || w.alsoCampaignIds?.includes(target.campaignId));
			const cast = wave && wave.campaignId === target.campaignId && wave.starterHeroIds !== "all" ? wave.starterHeroIds.map((id) => UNLOCK_HEROES.find((h) => h.identityCardId === id)?.name ?? id) : [];
			const name = campaign ? localName(campaign.name) : t("unlock.thisCampaign");
			return {
				name,
				title: t("unlock.openByHand", { name }),
				free: wave?.gate ? t("unlock.freeCampaign", { hint: lowerFirst(gateHintOf(wave.gate)) }) : null,
				note: cast.length > 0 ? ` ${t("unlock.noteCast", { cast: cast.join(t("unlock.castJoin")) })}` : ""
			};
		}
		case "scenario": {
			const custom = customScenarioMode(target.scenarioId);
			if (custom !== null) return customSubjectOf(unlocks, custom, customNameOf(target.scenarioId), "scenario");
			const name = scenarioNameOf(target.scenarioId);
			const scenario = POOL_SCENARIOS.find((sc) => sc.id === target.scenarioId);
			const cycleId = scenario ? scenarioCycleOf(scenario) : void 0;
			const lock = unlocks.waveLock(cycleId);
			const wave = UNLOCK_WAVES.find((w) => w.cycleId === cycleId);
			return {
				name,
				title: t("unlock.unlockByHand", { name }),
				free: lock ? t("unlock.freeScenario", { lock: lowerFirst(lock) }) : null,
				note: ` ${t("unlock.noteScenario", {
					name,
					wave: wave ? localName(wave.name) : t("unlock.itsWave")
				})}`
			};
		}
	}
}
/** A custom pack's hero or scenario (issue #734): its own name, and the free way in when its creator chose wins. */
function customSubjectOf(unlocks, mode, found, kind) {
	const name = found ?? t(kind === "hero" ? "unlock.thisHero" : "unlock.thisScenario");
	const hint = customFreeHint(mode, unlocks.progress.wonScenarioIds.length);
	return {
		name,
		title: t("unlock.unlockByHand", { name }),
		free: hint ? t("unlock.freeCustom", {
			hint,
			name
		}) : null,
		note: ""
	};
}
function confirmOf(unlocks, target) {
	if (target.kind === "everything") return {
		target,
		title: t("unlock.everythingTitle"),
		body: t("unlock.everythingBody"),
		affordable: true,
		confirmLabel: t("unlock.everything")
	};
	const cost = unlocks.chargesFor(target).reduce((sum, c) => sum + c.points, 0);
	const have = unlocks.points().total;
	const subject = subjectOf(unlocks, target);
	const free = subject.free ? ` ${t("unlock.orFree", { free: subject.free })}` : "";
	if (cost > have) return {
		target,
		title: t("unlock.notEnough"),
		body: `${t("unlock.notEnoughCost", {
			name: subject.name,
			cost: formatPoints(cost),
			have: formatPoints(have)
		})} ${t("unlock.winMore", { free })} ${t("unlock.orEverything")}`,
		affordable: false,
		confirmLabel: ""
	};
	return {
		target,
		title: subject.title,
		body: `${t("unlock.costs", {
			cost: formatPoints(cost),
			have: formatPoints(have),
			left: formatPoints(have - cost)
		})} ` + t("unlock.noRefund", {
			free,
			note: subject.note
		}),
		affordable: true,
		confirmLabel: t("unlock.spend", { cost: formatPoints(cost) })
	};
}
/** The one line Settings shows under "Unlocks". */
function unlocksSummaryOf(unlocks) {
	if (unlocks.everything) return t("settings.unlocks.everything");
	const total = unlocks.points().total;
	const points = tPlural("settings.unlocks.points", total, { points: formatPoints(total) });
	const waves = unlocks.waves();
	const open = waves.filter((w) => w.unlocked).length;
	const next = waves.find((w) => !w.unlocked);
	const byHand = unlocks.prefs.heroIds.filter((id) => !unlocks.heroEarned(id)).length + unlocks.prefs.campaignIds.filter((id) => !unlocks.campaignEarned(id)).length;
	const parts = [points, t("settings.unlocks.waves", {
		open,
		total: waves.length
	})];
	if (byHand > 0) parts.push(tPlural("settings.unlocks.byHand", byHand));
	const reason = next?.lockReasonIn(artLanguageNow());
	return `${parts.join(" · ")}.${reason ? ` ${t("settings.unlocks.next", { reason })}` : ""}`;
}
export { rowTapOf as a, tapOf as c, unlocksSummaryOf as d, printAndPlayTapOf as i, unlockAllRowOf as l, pointsRowOf as n, switchLabel as o, printAndPlayRowOf as r, switchToggleable as s, confirmOf as t, unlockListRowsOf as u };
