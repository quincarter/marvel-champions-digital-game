import { A as packsOwningContent, I as packCampaignDefinitionOf, L as packCampaignRecords, P as withRequiredPacks } from "./pool-H7vPnMc2.js";
import { Lc as campaignId, Rc as cardId, Uc as scenarioId, Vc as encounterSetId, Wc as setCode, t as CAMPAIGNS } from "./src-CjKF1qqL.js";
import { n as campaignDefinitionOf } from "./src-DScCXzM6.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
var BASE_IDS = new Set(CAMPAIGNS.map((campaign) => campaign.id));
/** Every campaign of `packs`, in pack then file order, leaving out one whose id is a base-game campaign's. */
function packCampaignEntries(packs) {
	return packs.flatMap((pack) => packCampaignRecords([pack]).filter((campaign) => !BASE_IDS.has(campaign.id)).map((campaign) => ({
		campaign,
		pack: {
			id: pack.id,
			name: pack.name,
			version: pack.version
		}
	})));
}
/** The pack campaign with this id among `packs`, or undefined (also for a base-game campaign's id). */
function packCampaignEntryOf(packs, campaignId) {
	return packCampaignEntries(packs).find((entry) => entry.campaign.id === campaignId);
}
/** The pack campaign's definition from the loaded packs, or undefined: what the service uses before a run has its own copy. */
function loadedPackCampaignDefinition(packs, campaignId) {
	return BASE_IDS.has(campaignId) ? void 0 : packCampaignDefinitionOf(packs, campaignId);
}
/**
* What a new run of this pack campaign keeps (`CampaignRecord.pack`), or undefined when no loaded pack has the campaign:
* the owning pack, the packs owning its nodes' scenarios and campaign sets, and every pack those require, as loaded now.
*/
function packRefOf(packs, campaignId) {
	const entry = packCampaignEntryOf(packs, campaignId);
	const owner = entry ? packs.find((pack) => pack.id === entry.pack.id) : void 0;
	if (!entry || !owner) return void 0;
	const used = /* @__PURE__ */ new Set([
		owner,
		...entry.campaign.record.scenarioIds.flatMap((scenarioId) => packsOwningContent(scenarioId, [], packs)),
		...packsOwningContent("", entry.campaign.record.campaignSetIds, packs)
	]);
	return {
		id: entry.pack.id,
		version: entry.pack.version,
		name: entry.pack.name,
		packs: withRequiredPacks([...used], packs)
	};
}
/** The campaign of a run's own embedded packs, or undefined. */
function embeddedCampaignEntry(ref, campaignId) {
	return packCampaignEntryOf(ref.packs, campaignId);
}
/** The definition a run plays by: the one embedded in it, whatever is installed now. */
function embeddedDefinitionOf(ref, campaignId) {
	return embeddedCampaignEntry(ref, campaignId)?.campaign.definition;
}
/**
* The `@mc/content` `Campaign` a pack campaign stands in for: no box code (the screens print none), the pack's
* display name and its content record. `packCode` is the pack's id, never a base set code.
*/
function campaignOfPackRecord(entry) {
	const { campaign, pack } = entry;
	const prohibited = campaign.record.prohibited;
	return {
		id: campaignId(campaign.id),
		name: campaign.name,
		boxCode: "",
		packCode: setCode(pack.id),
		scenarioIds: campaign.record.scenarioIds.map(scenarioId),
		campaignSetIds: campaign.record.campaignSetIds.map(encounterSetId),
		...prohibited ? { prohibited: {
			...prohibited.cardIds ? { cardIds: prohibited.cardIds.map(cardId) } : {},
			...prohibited.encounterSetIds ? { encounterSetIds: prohibited.encounterSetIds.map(encounterSetId) } : {}
		} } : {},
		logSheetReference: ""
	};
}
/** The base game's record, or a loaded pack campaign's stand-in; undefined for neither. */
function campaignRecordIn(packs, campaignId) {
	const base = CAMPAIGNS.find((campaign) => campaign.id === campaignId);
	if (base) return base;
	const entry = packCampaignEntryOf(packs, campaignId);
	return entry ? campaignOfPackRecord(entry) : void 0;
}
var speakerOf = (speaker) => speaker;
/**
* The client's `CampaignStory` from a pack's story fields. Every field a screen needs and the pack left out gets the
* client's plain wording, so a pack with no story at all still reads; the pack's own story is only ever words (no
* art, no comic pages, no `comicFor`, no `handledWords`).
*/
function storyOfPackCampaign(campaign) {
	const story = campaign.story;
	const nodes = campaign.definition.graph.nodes;
	const line = (value, fallback) => value ? {
		speaker: speakerOf(value.speaker),
		text: value.text
	} : {
		speaker: { kind: "narrator" },
		text: fallback
	};
	const issues = nodes.map((node) => {
		const own = story?.issues?.find((issue) => issue.nodeId === node.id);
		const title = own?.title ?? node.label;
		const briefing = line(own?.briefing, own?.blurb ?? `${title}. The next issue of ${campaign.name}.`);
		return {
			nodeId: node.id,
			title,
			villain: own?.villain ?? node.label,
			blurb: own?.blurb ?? `The next issue of ${campaign.name}.`,
			recap: own?.aftermath?.text ?? `${title} is behind you.`,
			opener: [{
				art: { kind: "villain" },
				caption: own?.blurb ?? title,
				lines: own?.briefing ? [briefing] : []
			}],
			stageLines: {},
			briefing,
			...own?.aftermath ? { aftermath: line(own.aftermath, "") } : {},
			rewindTaunt: own?.rewindTaunt ?? "Try again.",
			teaser: own?.blurb ?? "The next issue awaits."
		};
	});
	return {
		campaignId: campaign.id,
		tagline: campaign.tagline ?? `A story in ${nodes.length} issue${nodes.length === 1 ? "" : "s"}`,
		blurb: story?.blurb ?? campaign.description,
		rosterBanner: story?.rosterBanner ?? "Sign the roster.",
		castIdentityIds: [],
		issues,
		campaignLost: {
			headline: "Campaign\nLost.",
			line: "The campaign ends here."
		},
		finale: {
			caption: story?.finale?.caption ?? `${campaign.name} is complete.`,
			headline: story?.finale?.headline ?? "The End",
			sfx: "",
			villainLine: story?.finale?.villainLine ?? "",
			heroLines: story?.finale?.heroLines ?? ["Well done."]
		}
	};
}
var STORY_CACHE = /* @__PURE__ */ new WeakMap();
/** The story of a loaded pack's campaign, built once per loaded set; undefined for any other id. */
function packStoryIn(packs, campaignId) {
	if (packs.length === 0 || BASE_IDS.has(campaignId)) return void 0;
	let stories = STORY_CACHE.get(packs);
	if (!stories) {
		stories = new Map(packCampaignEntries(packs).map((entry) => [entry.campaign.id, storyOfPackCampaign(entry.campaign)]));
		STORY_CACHE.set(packs, stories);
	}
	return stories.get(campaignId);
}
/**
* The stories of the runs the screens have opened, by campaign id: the story a run reads is the one in its own embedded
* pack, so an update or removal never rewrites it. `CampaignService` remembers a run when it starts or loads it, and the
* latest one wins; a campaign no run has opened this session reads the installed pack's story (`packStoryIn`).
*/
var RUN_STORIES = /* @__PURE__ */ new Map();
function rememberRunPack(ref, campaignId) {
	const entry = embeddedCampaignEntry(ref, campaignId);
	if (entry) RUN_STORIES.set(campaignId, storyOfPackCampaign(entry.campaign));
}
var runStoryOf = (campaignId) => RUN_STORIES.get(campaignId);
/** A Saga volume for a pack campaign: numbered past the base game's, named for the campaign, badged by its pack. */
function sagaVolumeOf(entry, index) {
	return {
		number: 101 + index,
		campaignId: entry.campaign.id,
		boxCode: "",
		name: entry.campaign.name,
		custom: {
			packId: entry.pack.id,
			packName: entry.pack.name
		}
	};
}
/**
* The shelf's Custom campaigns section: every loaded pack campaign, then each campaign that only a stored run still
* knows (its pack was removed: the run keeps its own content and goes on from it). Orphans are named from the run.
*/
function customSagaVolumes(packs, summaries) {
	const entries = packCampaignEntries(packs);
	const out = entries.map((entry, index) => ({
		volume: sagaVolumeOf(entry, index),
		definition: entry.campaign.definition,
		installedVersion: entry.pack.version
	}));
	const known = /* @__PURE__ */ new Set([...BASE_IDS, ...entries.map((entry) => entry.campaign.id)]);
	for (const summary of summaries) {
		const campaignId = summary.campaignId;
		if (!summary.pack || known.has(campaignId)) continue;
		known.add(campaignId);
		out.push({
			volume: {
				number: 101 + out.length,
				campaignId,
				boxCode: "",
				name: summary.name,
				custom: {
					packId: summary.pack.id,
					packName: summary.pack.name
				}
			},
			definition: packRunDefinition(summary)
		});
	}
	return out;
}
/**
* A stand-in `CampaignDefinition` for the shelf and the run list, which read only a run's version and node ids, from what
* a summary holds (`CampaignSummary.pack`). Never handed to the runner: `CampaignService.definitionFor` reads the real one.
*/
function packRunDefinition(summary) {
	return {
		campaignId: summary.campaignId,
		version: summary.definitionVersion,
		graph: {
			kind: "linear",
			nodes: (summary.pack?.nodeIds ?? []).map((id) => ({ id }))
		}
	};
}
/**
* The content record of any campaign the screens open: a base box, a run's own embedded pack campaign, or a loaded pack
* campaign's stand-in.
*/
function campaignRecordOf(campaignId, run) {
	const embedded = run?.pack ? embeddedCampaignEntry(run.pack, campaignId) : void 0;
	return embedded ? campaignOfPackRecord(embedded) : campaignRecordIn(loadedPacks(), campaignId);
}
/** The definition a screen reads for a campaign id: the run's own embedded copy, a base box's, or a loaded pack campaign's. */
function campaignDefinitionIn(campaignId, run) {
	return (run?.pack ? embeddedDefinitionOf(run.pack, campaignId) : void 0) ?? campaignDefinitionOf(campaignId) ?? loadedPackCampaignDefinition(loadedPacks(), campaignId);
}
var PAD_FAMILY_SETTING_VALUES = ["auto", ...[
	"xbox",
	"playstation",
	"nintendo"
]];
var VENDOR_FAMILY = {
	"045e": "xbox",
	"054c": "playstation",
	"057e": "nintendo",
	"28de": "xbox"
};
/** An 8BitDo product name that says it is the Switch-layout model. */
var EIGHTBITDO_SWITCH = /switch|\bns\b|\bpro\b/;
/** Valve product ids for the Steam Deck's own controls. */
var STEAM_DECK_PRODUCTS = /* @__PURE__ */ new Set(["1205"]);
/**
* The vendor and product ids in a `Gamepad.id`, in the forms browsers use: Chromium's "(… Vendor: 054c Product:
* 0ce6)" and Firefox's "054c-0ce6-DualSense…". Lowercase, or null when the id carries none (Chromium's XInput ids,
* Safari's plain names).
*/
function vendorProductOf(id) {
	const chromium = /vendor:\s*([0-9a-f]{4})\s+product:\s*([0-9a-f]{4})/i.exec(id);
	if (chromium && chromium[1] === "0000") return null;
	if (chromium) return {
		vendor: chromium[1].toLowerCase(),
		product: chromium[2].toLowerCase()
	};
	const firefox = /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
	if (firefox) return {
		vendor: firefox[1].toLowerCase().padStart(4, "0"),
		product: firefox[2].toLowerCase().padStart(4, "0")
	};
	return null;
}
/** What a connected pad is, from its `Gamepad.id`. An unknown pad is treated as Xbox, the layout most pads copy. */
function detectPad(id) {
	const name = id.toLowerCase();
	const ids = vendorProductOf(id);
	const steam = ids?.vendor === "28de" || name.includes("steam");
	const handheld = ids?.vendor === "28de" && STEAM_DECK_PRODUCTS.has(ids.product) || /steam deck|rog ally|legion go|claw/.test(name);
	if (steam) return {
		family: "xbox",
		steam: true,
		handheld
	};
	if (ids?.vendor === "2dc8") return {
		family: EIGHTBITDO_SWITCH.test(name) ? "nintendo" : "xbox",
		steam,
		handheld
	};
	const byVendor = ids ? VENDOR_FAMILY[ids.vendor] : void 0;
	if (byVendor) return {
		family: byVendor,
		steam: false,
		handheld
	};
	if (/dualsense|dualshock|playstation/.test(name) || ids === null && name.startsWith("wireless controller")) return {
		family: "playstation",
		steam,
		handheld
	};
	if (name.startsWith("8bitdo") && !EIGHTBITDO_SWITCH.test(name)) return {
		family: "xbox",
		steam,
		handheld
	};
	if (/pro controller|joy-con|nintendo|switch/.test(name)) return {
		family: "nintendo",
		steam,
		handheld
	};
	return {
		family: "xbox",
		steam,
		handheld
	};
}
var identityCache = /* @__PURE__ */ new Map();
/**
* `detectPad`, parsed once per id and always the same object for one pad: the input-mode store compares the pad by
* identity, so two objects for one pad would flip it twice a frame (`platform/input-device.ts`).
*/
function padIdentityOf(id) {
	let identity = identityCache.get(id);
	if (!identity) {
		identity = detectPad(id);
		identityCache.set(id, identity);
	}
	return identity;
}
/** The family glyphs are drawn in: the player's setting, else what was detected, else Xbox. */
function resolvePadFamily(setting, detected) {
	return setting === "auto" ? detected?.family ?? "xbox" : setting;
}
/** True when buttons act by their Nintendo label: our setting is on, the family is Nintendo, and Steam isn't driving. */
function usesNintendoSwap(family, nintendoLayout, detected) {
	return nintendoLayout && family === "nintendo" && detected?.steam !== true;
}
/**
* The standard-layout index whose meaning a press on `index` takes. With the Nintendo swap the face buttons trade
* places (bottom with right, left with top), so a press on the right button (A on a Switch) acts as the bottom one
* (confirm). The swap is its own inverse, so this also maps an intent's bound index to the button to draw.
*/
function physicalIndexOf(index, swap) {
	if (!swap) return index;
	return index === 0 ? 1 : index === 1 ? 0 : index === 2 ? 3 : index === 3 ? 2 : index;
}
var FACE = {
	xbox: [
		"A",
		"B",
		"X",
		"Y"
	],
	playstation: [
		"✕",
		"○",
		"□",
		"△"
	],
	nintendo: [
		"B",
		"A",
		"Y",
		"X"
	]
};
var SHOULDERS = {
	xbox: [
		"LB",
		"RB",
		"LT",
		"RT"
	],
	playstation: [
		"L1",
		"R1",
		"L2",
		"R2"
	],
	nintendo: [
		"L",
		"R",
		"ZL",
		"ZR"
	]
};
var SYSTEM = {
	xbox: ["View", "Menu"],
	playstation: ["Create", "Options"],
	nintendo: ["−", "+"]
};
/** The glyph printed at a standard-layout index on this family's pad, or null for an index the layout doesn't name. */
function padGlyphOf(family, index) {
	const face = FACE[family];
	const shoulders = SHOULDERS[family];
	const system = SYSTEM[family];
	switch (index) {
		case 0:
		case 1:
		case 2:
		case 3: return {
			label: face[index],
			shape: "face",
			name: `${face[index]} button`
		};
		case 4: return {
			label: shoulders[0],
			shape: "shoulder",
			name: "Left bumper"
		};
		case 5: return {
			label: shoulders[1],
			shape: "shoulder",
			name: "Right bumper"
		};
		case 6: return {
			label: shoulders[2],
			shape: "trigger",
			name: "Left trigger"
		};
		case 7: return {
			label: shoulders[3],
			shape: "trigger",
			name: "Right trigger"
		};
		case 8: return {
			label: system[0],
			shape: "system",
			name: system[0]
		};
		case 9: return {
			label: system[1],
			shape: "system",
			name: system[1]
		};
		case 10: return {
			label: "L3",
			shape: "stick",
			name: "Left stick press"
		};
		case 11: return {
			label: "R3",
			shape: "stick",
			name: "Right stick press"
		};
		case 12: return {
			label: "▲",
			shape: "dpad",
			name: "D-pad up"
		};
		case 13: return {
			label: "▼",
			shape: "dpad",
			name: "D-pad down"
		};
		case 14: return {
			label: "◀",
			shape: "dpad",
			name: "D-pad left"
		};
		case 15: return {
			label: "▶",
			shape: "dpad",
			name: "D-pad right"
		};
		default: return index > 16 ? {
			label: `E${index - 16}`,
			shape: "system",
			name: `Extra ${index - 16}`
		} : null;
	}
}
/**
* The Xbox face buttons' letter colors, by standard-layout index (0 bottom A, 1 right B, 2 left X, 3 top Y). Only the
* Xbox family wears them; the letter sits on an ink disc. PlayStation, Switch and the handheld drawing stay plain.
*/
var XBOX_FACE_COLORS = [
	6079569,
	16734798,
	5217791,
	16765503
];
/** The letter color for a face glyph, or null where the family has none. */
function faceColorOf(family, index) {
	return family === "xbox" && index >= 0 && index <= 3 ? XBOX_FACE_COLORS[index] : null;
}
/** The family's display name for a toast or a Controls heading. */
function padFamilyName(family) {
	return family === "xbox" ? "Xbox" : family === "playstation" ? "PlayStation" : "Nintendo Switch";
}
export { packRefOf as _, padGlyphOf as a, rememberRunPack as b, resolvePadFamily as c, campaignOfPackRecord as d, campaignRecordOf as f, packCampaignEntryOf as g, loadedPackCampaignDefinition as h, padFamilyName as i, usesNintendoSwap as l, embeddedDefinitionOf as m, detectPad as n, padIdentityOf as o, customSagaVolumes as p, faceColorOf as r, physicalIndexOf as s, PAD_FAMILY_SETTING_VALUES as t, campaignDefinitionIn as u, packRunDefinition as v, runStoryOf as x, packStoryIn as y };
