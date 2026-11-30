const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/e2e-80-CmoeHJNe.js","assets/sync-wiring-BBYZaimw.js","assets/pool-H7vPnMc2.js","assets/src-CjKF1qqL.js","assets/src-DScCXzM6.js","assets/setup-DwgtlrGq.js","assets/campaign-BkCTHFs4.js","assets/src-Bd5ah3Vu.js","assets/setup-B2CYFpGG.js","assets/core-z89V8WXK.js","assets/deadly-contraptions-D6uU7icy.js","assets/setup-DBR9_Mxt.js","assets/wave11-DRQrzolw.js","assets/cards-DaRWqPGn.js","assets/scenario-options-ieT5nTSj.js","assets/pack-registry-v1TXLJl5.js","assets/session-DZB5jeGQ.js","assets/campaign-storage-CWlS0x0x.js","assets/decks-BO4Ly5jq.js","assets/packs-Cx7JSjdH.js","assets/pad-family-D_HkGtTP.js","assets/translate-7QrPtBxA.js","assets/art-source-BkYxbMUr.js","assets/language-change-FOdj55m0.js","assets/es-BWBBODjg.js","assets/game-deps-B_0NJ16s.js","assets/deck-search-BIRMHXTh.js","assets/log-lines-BpMwm75_.js","assets/preload-helper-BhofnfyO.js","assets/hero-names-Ca-JpI-O.js","assets/names-Bs13_Idf.js","assets/foe-words-1gIsln3S.js","assets/platform-gHsC5gzk.js","assets/game-packs-BubFS9oL.js","assets/save-data-changed-uh6zJI-g.js","assets/session-core-nZsStAzY.js","assets/game-storage-DtGzLCd2.js","assets/app-version-Bfkgcw2n.js","assets/hidden-reverse-OYP4jsIK.js","assets/team-outcome-ZLUncJd6.js","assets/game-record-Ct8Uw8l3.js","assets/record-together-BEyVKPiQ.js","assets/payment-verdict-B20P-zRR.js","assets/version-CV8y2rRT.js","assets/summary-backfill-CYIi3Kq0.js","assets/room-play-DUOxtgzl.js","assets/session-store-Br3D6ePJ.js","assets/seat-context-C_y0C3I0.js","assets/room-state-DjyPSKJY.js","assets/highlights-Ps3aF7yr.js","assets/input-shortcuts-BDd0Axu9.js","assets/color-scheme-CdFQ4fsx.js","assets/continue-label-Wy4wmbIM.js","assets/guide-store-BNm0s3vv.js","assets/guide-prefs-CzNMKVzA.js","assets/progression-CQTdvYyC.js","assets/earned-items-BY3HUmF8.js","assets/watch-history-Jv1zIOcC.js","assets/aspects-r_ZbQDO6.js","assets/tutorial-lessons-DysqgprR.js","assets/pack-store-D24Yf28V.js","assets/room-seats-Cux08ftV.js","assets/scenario-art-C13ueZXn.js","assets/focus-BvlFw55X.js","assets/pictures-WLbUCBA8.js","assets/bitmap-canvas-DziMgXH3.js","assets/picture-bake-client-DwJB9Jvy.js","assets/hero-art-B0d4E6cL.js","assets/side-stories-MX-wMtsK.js","assets/team-up-art-DvWSinwI.js","assets/title-art-BtbCBIWf.js","assets/music-catalog-BUwvw1-q.js","assets/story-BYbBQe1z.js","assets/books-B4olIkoi.js","assets/unlocks-CShbzcl5.js","assets/app-links-C6J0Igsy.js","assets/site-urls-DNRKsixW.js","assets/sync-events-D2L_f6vR.js","assets/save-file-DTKmYj8o.js","assets/sync-credentials-ztWRIsXJ.js","assets/transfer-crypto-CDXswlv2.js","assets/sync-status-C3nU6mIV.js","assets/transfer-config-C9eU-U5f.js"])))=>i.map(i=>d[i]);
import { i as syncNowAvailableAt, n as sameSyncChip, r as syncChipInputOf } from "./sync-chip-model-8cBEhY6B.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/sync/sync-chip-watch.ts
/** How often the "… ago" words are worked out again while a screen shows them. */
var SYNC_CHIP_TICK_MS = 3e4;
/** The last time the player pressed Sync now, on any screen, this run (null: not yet). */
var lastPressAt = null;
/** The last Sync now press (for the chip's words and Save data's button). */
var lastSyncNowPress = () => lastPressAt;
/** Forgets the last press (tests). */
function resetSyncNowPress() {
	lastPressAt = null;
}
/**
* The player's Sync now, from any screen: runs a sync unless one is running or the cooldown holds it back. Returns
* whether a sync was asked for.
*/
function pressSyncNow(service, now = Date.now()) {
	const status = service.status.get();
	if (status.state === "syncing" || now < syncNowAvailableAt(status, lastPressAt)) return false;
	lastPressAt = now;
	service.syncNow().catch(() => {});
	return true;
}
var loadService = async () => (await __vitePreload(async () => {
	const { syncService } = await import("./e2e-80-CmoeHJNe.js");
	return { syncService };
}, __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82]))).syncService();
function watchSyncChip(onChange, source = loadService(), now = Date.now) {
	let service = null;
	let current = null;
	let stopped = false;
	let unsubscribe = null;
	let timer = null;
	/** Rewords the chip the moment its cooldown ends, so the button comes back without waiting for the next tick. */
	let release = null;
	const reword = () => {
		if (stopped || !service) return;
		const at = now();
		const status = service.status.get();
		const next = syncChipInputOf(service.isOn(), status, at, lastPressAt);
		if (release !== null) clearTimeout(release);
		release = null;
		if (next?.cooldown) release = setTimeout(reword, Math.max(0, syncNowAvailableAt(status, lastPressAt) - at) + 50);
		if (sameSyncChip(current, next)) return;
		current = next;
		onChange(next);
	};
	source.then((loaded) => {
		if (stopped) return;
		service = loaded;
		unsubscribe = loaded.status.subscribe(reword);
		timer = setInterval(reword, SYNC_CHIP_TICK_MS);
	}).catch(() => {});
	return {
		chip: () => current,
		syncNow: () => {
			if (!service) return;
			pressSyncNow(service, now());
			reword();
		},
		stop: () => {
			stopped = true;
			unsubscribe?.();
			unsubscribe = null;
			if (timer !== null) clearInterval(timer);
			timer = null;
			if (release !== null) clearTimeout(release);
			release = null;
		}
	};
}
export { watchSyncChip as a, resetSyncNowPress as i, lastSyncNowPress as n, pressSyncNow as r, SYNC_CHIP_TICK_MS as t };
