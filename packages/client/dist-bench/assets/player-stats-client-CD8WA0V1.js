const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/player-stats-model-Cb70SJvS.js","assets/player-stats-model-BG1toRls.js","assets/game-storage-DtGzLCd2.js","assets/app-version-Bfkgcw2n.js","assets/past-games-model-CbjeXuze.js","assets/version-CV8y2rRT.js","assets/aspect-stamp-CfxuPBrd.js","assets/translate-7QrPtBxA.js","assets/art-source-BkYxbMUr.js","assets/language-change-FOdj55m0.js","assets/es-BWBBODjg.js","assets/deck-search-BIRMHXTh.js","assets/continue-label-Wy4wmbIM.js","assets/scenario-options-ieT5nTSj.js","assets/src-CjKF1qqL.js","assets/setup-DwgtlrGq.js","assets/src-Bd5ah3Vu.js","assets/setup-B2CYFpGG.js","assets/setup-DBR9_Mxt.js","assets/cards-DaRWqPGn.js","assets/src-DScCXzM6.js","assets/campaign-BkCTHFs4.js","assets/core-z89V8WXK.js","assets/deadly-contraptions-D6uU7icy.js","assets/wave11-DRQrzolw.js","assets/deck-insights-D6XcfBGN.js","assets/room-play-DUOxtgzl.js","assets/room-seats-Cux08ftV.js","assets/player-stats-names-CiIXIGQF.js","assets/player-stats-names-BDSg95Sk.js","assets/pool-H7vPnMc2.js","assets/pack-registry-v1TXLJl5.js","assets/hero-names-Ca-JpI-O.js","assets/modular-candidates-DWf_q8w5.js","assets/deck-insights-B4p69bqh.js"])))=>i.map(i=>d[i]);
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/view/player-stats-client.ts
var spawnStatsWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/player-stats.worker-CWHPv_Vy.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-player-stats"
		});
	} catch {
		return null;
	}
};
async function statsHere(saves, filter = {}, designers = {}) {
	const [{ playerStatsOf }, { statsNamesForSaves }] = await Promise.all([__vitePreload(() => import("./player-stats-model-Cb70SJvS.js"), __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27])), __vitePreload(() => import("./player-stats-names-CiIXIGQF.js"), __vite__mapDeps([28,29,30,14,20,15,21,16,17,22,23,18,24,19,13,31,32,33]))]);
	return playerStatsOf(saves, statsNamesForSaves(saves, void 0, designers), filter);
}
/** The installed packs' designers by pack id (`designersOfPacks`, kept here so this module stays light). */
function installedDesigners() {
	return Object.fromEntries(loadedPacks().filter((pack) => (pack.authors?.length ?? 0) > 0).map((pack) => [pack.id, pack.authors]));
}
async function insightsHere(saves) {
	const [{ deckInsightsOf }, { statsNamesForSaves }] = await Promise.all([__vitePreload(() => import("./deck-insights-B4p69bqh.js"), __vite__mapDeps([34,25,2,3,26,27])), __vitePreload(() => import("./player-stats-names-CiIXIGQF.js"), __vite__mapDeps([28,29,30,14,20,15,21,16,17,22,23,18,24,19,13,31,32,33]))]);
	return deckInsightsOf(saves, statsNamesForSaves(saves));
}
/** One request to a worker that ends as soon as it answers; `here` when there is no worker or it fails. */
function ask(request, pick, here, factory) {
	const worker = factory();
	if (!worker) return here();
	return new Promise((resolve) => {
		const finish = (answer) => {
			worker.onmessage = null;
			worker.onerror = null;
			worker.terminate();
			if (answer !== void 0) resolve(answer);
			else here().then(resolve);
		};
		worker.onmessage = (event) => finish(pick(event.data));
		worker.onerror = () => finish(void 0);
		try {
			worker.postMessage(request);
		} catch {
			finish(void 0);
		}
	});
}
/** The Stats screen's rows for these saves. */
function loadPlayerStats(saves, factory = spawnStatsWorker, filter = {}) {
	const designers = installedDesigners();
	return ask({
		saves,
		filter,
		designers
	}, (response) => "stats" in response ? response.stats : void 0, () => statsHere(saves, filter, designers), factory);
}
/** The deck-building insights for these saves: every hero's and every deck's games. */
function loadDeckInsights(saves, factory = spawnStatsWorker) {
	return ask({
		saves,
		kind: "insights"
	}, (response) => "insights" in response ? response.insights : void 0, () => insightsHere(saves), factory);
}
export { loadPlayerStats as n, loadDeckInsights as t };
