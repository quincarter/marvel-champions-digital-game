import { G as i$1, J as b, X as i } from "./dom-ring-DIjOu6gq.js";
import "./setup-DwgtlrGq.js";
import { n as campaignDefinitionOf } from "./src-DScCXzM6.js";
import "./src-Bd5ah3Vu.js";
import { n as isAdjustedCampaign } from "./campaign-storage-CWlS0x0x.js";
import { v as packRunDefinition } from "./pad-family-D_HkGtTP.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { c as storyFor, t as SAGA_VOLUMES } from "./story-BYbBQe1z.js";
import { s as lostAtNodeIdOf } from "./campaign-run-model-Y4qcSKAv.js";
// src/components/campaign/mc-campaign-pips/mc-campaign-pips.styles.ts
var McCampaignPipsStyles = i`
  :host {
    display: block;
    /* A paper-light that dark mode leaves alone: the pips sit on an ink panel that is dark in both modes. */
    --pip-light: #f4efe4;
    --pip-height: 7px;
  }
  .strip {
    display: flex;
    gap: 5px;
    height: calc(var(--pip-height) + 4px);
    align-items: center;
  }
  .pip {
    flex: 1 1 0;
    min-width: 0;
    height: var(--pip-height);
    box-sizing: border-box;
  }
  .pip[data-state="done"] {
    background: var(--pip-light);
  }
  .pip[data-state="current"] {
    background: var(--mc-fill-red);
    box-shadow: 0 0 0 2px var(--pip-light);
  }
  .pip[data-state="empty"] {
    border: 2px solid color-mix(in srgb, var(--pip-light) 35%, transparent);
  }
`;
// src/components/campaign/mc-campaign-pips/McCampaignPips.ts
/**
* # Campaign issue pips
* One box per issue: a filled light box for an issue done, the red one (ringed in light) for the issue up next, an outlined
* one for the rest. The pips sit on an ink panel that is dark in both modes, so the light colour is no theme token.
*
* @element mc-campaign-pips
* @prop pips - `PipState[]`.
* @attr label - The strip's accessible name, already translated.
* @attr height - A box's height in px (7).
*/
var McCampaignPips = class extends i$1 {
	static styles = [McCampaignPipsStyles];
	static properties = {
		pips: { attribute: false },
		label: { type: String },
		height: { type: Number }
	};
	constructor() {
		super();
		this.pips = [];
		this.label = "";
		this.height = 7;
	}
	render() {
		this.style.setProperty("--pip-height", `${this.height}px`);
		return b`<div class="strip" role="img" aria-label=${this.label}>
      ${this.pips.map((state) => b`<span class="pip" data-state=${state}></span>`)}
    </div>`;
	}
};
// src/components/campaign/mc-campaign-pips/mc-campaign-pips.ts
if (!customElements.get("mc-campaign-pips")) customElements.define("mc-campaign-pips", McCampaignPips);
// src/view/campaign-list-model.ts
/**
* The campaign browser (docs/campaign-mode-design.md §10.2, `campaign-list-model.ts`): one row per campaign, with
* the Continue / Abandon affordances a row can offer.
*
* Pure: takes the summaries `CampaignStorage.list()` already returned rather than touching storage, so it's plain
* TypeScript with Vitest tests — the same discipline `results-history.ts` documents.
*
* **Compatibility is never guessed.** A row's "can this be resumed?" question is answered from two stamps a
* `CampaignSummary` already carries: `schema` (`CampaignLog`'s own shape stamp, `CAMPAIGN_LOG_SCHEMA`) and
* `definitionVersion` (the box's own, bumped whenever an instruction/log-field/node id changes — design §5's
* versioning table). Neither is retried here; a client never decides whether a log is safe to resume by anything
* other than comparing these two stamps to what this build actually has registered
* (`@mc/cards`'s `campaignDefinitionOf`), exactly the same "ask, don't reimplement" discipline `EngineSessionCore`
* follows for `SaveMeta.schema` (`game-storage.ts`'s `isCurrentSchema`). This module never *writes* `status`; a
* caller that decides to retire an incompatible row still has to call `CampaignStorage.setStatus` itself.
*/
function positionLabelOf(summary, definition) {
	if (!definition) return "Unknown campaign";
	const total = definition.graph.nodes.length;
	const completed = Object.values(summary.position.resolved).filter((mark) => mark === "completed").length;
	if (summary.status === "active" && definition.graph.kind === "linear") {
		const index = definition.graph.nodes.findIndex((node) => node.id === summary.position.nextNodeId);
		if (index >= 0) return `Scenario ${index + 1} of ${total}`;
	}
	return `${completed} of ${total} completed`;
}
function incompatibleReasonOf(summary, definition) {
	if (summary.status !== "active") return null;
	if (!definition) return t("campaign.incompat.noContent", { box: summary.box });
	if (summary.schema !== 1) return t("campaign.incompat.oldLog", {
		saved: summary.schema,
		current: 1
	});
	if (summary.definitionVersion !== definition.version) return t("campaign.incompat.changed", {
		name: summary.name,
		was: summary.definitionVersion,
		now: definition.version
	});
	return null;
}
/**
* One row per summary, in the order given — `CampaignStorage.list()` already returns most-recently-played first,
* so this never re-sorts.
*/
function campaignListRows(summaries, definitionOf = campaignDefinitionOf) {
	return summaries.map((summary) => {
		const definition = definitionOf(summary.campaignId, summary);
		const incompatibleReason = incompatibleReasonOf(summary, definition);
		return {
			id: summary.id,
			campaignId: summary.campaignId,
			name: summary.name,
			box: summary.box,
			status: summary.status,
			positionLabel: positionLabelOf(summary, definition),
			seats: summary.seats,
			modes: summary.modes,
			updatedAt: summary.updatedAt,
			canResume: summary.status === "active" && incompatibleReason === null,
			canAbandon: summary.status === "active",
			incompatibleReason,
			adjusted: isAdjustedCampaign(summary)
		};
	});
}
// src/view/campaign-saga-model.ts
/**
* The Saga shelf (C00b): one row per `SAGA_VOLUMES` entry, each carrying everything `scenes/campaign/saga.ts`
* needs to draw it — status, the CTA it offers, its roster and issue progress — without the scene itself touching
* storage or a `CampaignDefinition`.
*
* Pure and Vitest-tested, the same discipline `campaign-list-model.ts` documents. Built on top of that module's
* `campaignListRows` rather than reading `CampaignSummary` twice over: this is "group those rows by box, add the
* saga's own sequencing rule".
*
* **Unlock rule** (design: "win a volume on Standard to open the next"): volume 1 is always open; volume N+1 opens
* once volume N has a run *won on Standard* (`!modes.campaign?.expertCampaign`). A volume this build has no
* `CampaignDefinition` for can never be opened regardless of the unlock rule — `campaignDefinitionOf` is the one
* source of truth for "is this box playable here", exactly as `campaign-list-model.ts`'s own
* `incompatibleReasonOf` uses it.
*
* **Progression** (`progression/unlocks.ts`) sits on top: a volume whose wave the player hasn't opened stays sealed
* with that wave's own reason ("Beat Rhino to unlock The Rise of Red Skull"), and
* a volume opened by hand (Settings ▸ Unlocks: one campaign, or "Unlock everything") opens regardless of the
* Standard-win order.
*
* **Adjusted wins** (issue #869): a run an adjusted game was folded into (`CampaignSummary.adjusted`, issue #791) still
* finishes its volume and still counts for that box's own Expert Campaign (MC10 p. 17), but it opens nothing: the
* unlock path (`progressOf`) leaves it out, so the shelf does too, and says so on both volumes.
*/
var defaultIdentityNameOf = (id) => id;
function totalIssuesOf(definition) {
	if (definition && definition.graph.kind === "linear") return definition.graph.nodes.length;
	return 5;
}
/** One row per `SAGA_VOLUMES` entry, in volume order. */
function campaignSagaRows(summaries, options = {}) {
	const baseDefinitionOf = options.definitionOf ?? campaignDefinitionOf;
	const customVolumes = options.customVolumes ?? [];
	const customDefinitions = new Map(customVolumes.map((custom) => [custom.volume.campaignId, custom.definition]));
	const definitionOf = (campaignId) => baseDefinitionOf(campaignId) ?? customDefinitions.get(campaignId);
	const identityNameOf = options.identityNameOf ?? defaultIdentityNameOf;
	const waveLockOf = options.waveLockOf ?? (() => null);
	const openedByHandOf = options.openedByHandOf ?? (() => false);
	const rows = campaignListRows(summaries, (campaignId, summary) => summary?.pack ? packRunDefinition(summary) : definitionOf(campaignId));
	const rowsByCampaign = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const list = rowsByCampaign.get(row.campaignId) ?? [];
		list.push(row);
		rowsByCampaign.set(row.campaignId, list);
	}
	let previousWonStandard = true;
	let previousWonAdjustedOnly = false;
	const out = [];
	for (const volume of [...SAGA_VOLUMES, ...customVolumes.map((custom) => custom.volume)]) {
		const custom = volume.custom !== void 0;
		const ownRows = [...rowsByCampaign.get(volume.campaignId) ?? []].sort((a, b) => b.updatedAt - a.updatedAt);
		const activeRow = ownRows.find((r) => r.status === "active") ?? null;
		const wonRows = ownRows.filter((r) => r.status === "won");
		const wonStandard = wonRows.some((r) => r.modes.campaign?.expertCampaign !== true);
		const wonStandardByRules = wonStandard && wonRows.some((r) => !r.adjusted);
		const wonExpert = wonRows.some((r) => r.modes.campaign?.expertCampaign === true);
		const byHand = !custom && openedByHandOf(volume.campaignId);
		const waveLock = byHand || custom ? null : waveLockOf(volume.campaignId);
		const unlocked = custom || byHand || previousWonStandard && waveLock === null;
		const summary = summaries.find((s) => s.id === (activeRow?.id ?? wonRows[0]?.id ?? "")) ?? null;
		const definition = summary?.pack ? packRunDefinition(summary) : definitionOf(volume.campaignId);
		const hasDefinition = definition !== void 0;
		let status;
		let lockReason = null;
		let featuredRow = null;
		if (activeRow) {
			status = "live";
			featuredRow = activeRow;
		} else if (wonRows.length > 0) {
			status = "done";
			featuredRow = wonRows[0];
		} else if (unlocked && hasDefinition) status = "fresh";
		else {
			status = "sealed";
			if (unlocked && !hasDefinition) lockReason = t("saga.lock.notBuilt");
			else if (waveLock !== null) lockReason = waveLock;
		}
		const total = totalIssuesOf(definition);
		let issueNumber = null;
		let pips = Array.from({ length: total }, () => "empty");
		if (status === "done") pips = Array.from({ length: total }, () => "done");
		else if (status === "live" && summary && definition?.graph.kind === "linear") {
			const nodes = definition.graph.nodes;
			const index = nodes.findIndex((n) => n.id === summary.position.nextNodeId);
			issueNumber = index >= 0 ? index + 1 : null;
			pips = nodes.map((n) => {
				if (n.id === summary.position.nextNodeId) return "current";
				if (summary.position.resolved[n.id] === "completed") return "done";
				return "empty";
			});
		}
		const story = storyFor(volume.campaignId);
		const rosterNames = summary ? summary.seats.map((seat) => seat.identityName ?? identityNameOf(seat.identityCardId)) : story?.castIdentityIds.map((id) => identityNameOf(id)) ?? [];
		let lost = null;
		if (status === "fresh") {
			const lostRow = ownRows.find((r) => r.status === "lost");
			const lostSummary = lostRow ? summaries.find((s) => s.id === lostRow.id) : void 0;
			if (lostRow && lostSummary && definition) {
				const nodeIds = definition.graph.nodes.map((n) => n.id);
				const nodeId = lostAtNodeIdOf(lostSummary, nodeIds);
				if (nodeId) lost = {
					runId: lostRow.id,
					issueNumber: nodeIds.indexOf(nodeId) + 1
				};
			}
		}
		const custom0 = customVolumes.find((entry) => entry.volume.campaignId === volume.campaignId);
		const runPack = summary?.pack;
		const packNote = custom && runPack ? custom0?.installedVersion === void 0 ? t("saga.packNote.missing") : custom0.installedVersion !== runPack.version ? t("saga.packNote.version", {
			kept: runPack.version,
			installed: custom0.installedVersion
		}) : null : null;
		out.push({
			volume,
			status,
			hasDefinition,
			unlocked,
			runId: featuredRow?.id ?? null,
			wonStandard,
			wonExpert,
			wonStandardAdjustedOnly: wonStandard && !wonStandardByRules,
			wonAdjustedOnly: wonRows.length > 0 && wonRows.every((r) => r.adjusted),
			adjustedWinKeepsNextSealed: false,
			previousWonAdjustedOnly: status === "sealed" && !unlocked && previousWonAdjustedOnly,
			canResume: activeRow?.canResume ?? false,
			incompatibleReason: activeRow?.incompatibleReason ?? null,
			issueNumber,
			totalIssues: total,
			pips,
			rosterNames,
			lockReason,
			lost,
			packNote
		});
		if (!custom) {
			previousWonStandard = wonStandardByRules;
			previousWonAdjustedOnly = wonStandard && !wonStandardByRules;
		}
	}
	return out.map((row, index) => out[index + 1]?.previousWonAdjustedOnly === true && !row.volume.custom ? {
		...row,
		adjustedWinKeepsNextSealed: true
	} : row);
}
/** The volume shown featured by default: the live one, else the first fresh one, else Vol. 1. */
function defaultFeaturedVolume(rows) {
	return rows.find((r) => r.status === "live")?.volume.number ?? rows.find((r) => r.status === "fresh")?.volume.number ?? rows[0]?.volume.number ?? 1;
}
/** How many volumes are open (playable right now) — half of the "N OF TOTAL COMPLETE · N OPEN" header label. */
function openVolumeCount(rows) {
	return rows.filter((r) => r.status !== "sealed").length;
}
/** How many volumes are won — the other half of the header label. */
function doneVolumeCount(rows) {
	return rows.filter((r) => r.status === "done").length;
}
/** Has any run of `campaignId` been won on Standard — the Cover screen's "Expert Campaign" unlock (MC10 p. 17). */
function wonStandardOf(campaignId, summaries) {
	return summaries.some((s) => s.campaignId === campaignId && s.status === "won" && s.modes.campaign?.expertCampaign !== true);
}
export { wonStandardOf as a, openVolumeCount as i, defaultFeaturedVolume as n, doneVolumeCount as r, campaignSagaRows as t };
