const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/e2e-9-BQdRCLsK.js","assets/idb-game-storage-BmTkRclD.js","assets/save-data-changed-uh6zJI-g.js","assets/game-storage-DtGzLCd2.js","assets/app-version-Bfkgcw2n.js"])))=>i.map(i=>d[i]);
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { l as POOL_VERSION } from "./pool-H7vPnMc2.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { w as currentPlayPlatform } from "./log-lines-BpMwm75_.js";
import "./game-storage-DtGzLCd2.js";
import { s as buildCommit } from "./summary-backfill-CYIi3Kq0.js";
import { f as parseLiveHeader } from "./replay-host-Blb0ZhWZ.js";
import { a as saveTextOnAndroid, o as savesThroughAndroidPicker } from "./file-transfer-DI4L_neR.js";
import { m as takeRoomSalvage } from "./live-watch-D67-b6K5.js";
// src/live/room-continue.ts
/** The room ends that leave a game worth carrying on: the host closed it, it sat idle, or the service switched rooms off. */
var CLOSES_UNDER_A_GAME = /* @__PURE__ */ new Set([
	"closed-host",
	"closed-idle",
	"closed-disabled"
]);
/** The most commands a saved game may hold (a replay's own cap, `MAX_REPLAY_COMMANDS`). */
var MAX_COMMANDS = 2e4;
/**
* Whether the "Room closed" notice offers "Continue in single player": the room was closed (not replaced, full or gone)
* under a guest who held a seat, with a game started and not over, and the device holds all of it (`salvage` is the log
* the room worker kept; absent when the game was over, still arriving, or there was none).
*/
function offersContinue(input) {
	return CLOSES_UNDER_A_GAME.has(input.problem) && input.role === "guest" && input.started && input.seated && input.salvage !== null;
}
/** The room's own fields: left out of the setup so the saved game is no room's (they never reach the rules). */
function ownSetup(config) {
	const { packs: _packs, watchable: _watchable, room: _room, roomPlayMode: _roomPlayMode, roomUndo: _roomUndo, roomCheats: _roomCheats, roomHandsHidden: _roomHandsHidden, roomLobbyRev: _roomLobbyRev, ...rest } = config;
	return rest;
}
/** A guest's log as the device's own saved game, or why it cannot be one. Pure: nothing is written. */
function roomGameSave(salvage, roomId, deps) {
	const header = parseLiveHeader(salvage.header);
	const players = (header?.config)?.players;
	if (!header || !Array.isArray(players) || players.length < 1 || players.length > 4 || salvage.commands.length > MAX_COMMANDS || !salvage.commands.every(isCommand)) return {
		ok: false,
		reason: "unreadable"
	};
	const commands = salvage.commands;
	let config = ownSetup(header.config);
	const refs = header.packs ?? [];
	if (refs.length > 0) {
		const found = refs.map((ref) => deps.packs.find((pack) => pack.id === ref.id && pack.version === ref.version));
		if (found.some((pack) => pack === void 0)) return {
			ok: false,
			reason: "missingPacks"
		};
		config = {
			...config,
			packs: found
		};
	}
	const at = deps.now();
	const adjusted = header.adjusted === true || salvage.adjusted === true || commands.some((command) => command.type === "adjust");
	return {
		ok: true,
		meta: {
			id: deps.newId(),
			schema: 4,
			config,
			createdAt: header.createdAt,
			updatedAt: at,
			status: "active",
			round: typeof header.initialState.round === "number" ? header.initialState.round : 1,
			commandCount: commands.length,
			outcome: null,
			campaignId: null,
			campaignNodeId: null,
			...adjusted ? { adjusted: true } : {},
			continuedFromRoom: roomId
		},
		initialState: header.initialState,
		commands
	};
}
function isCommand(value) {
	return typeof value === "object" && value !== null && typeof value.type === "string";
}
/** Writes the guest's log as a saved game in `storage`; the new game's id, or null when it could not be kept. Never throws. */
async function saveRoomGame(salvage, roomId, storage, deps) {
	const save = roomGameSave(salvage, roomId, deps);
	if (!save.ok) return null;
	try {
		await storage.importGame(save.meta, save.initialState, save.commands);
		return save.meta.id;
	} catch {
		return null;
	}
}
// src/platform/room-continue.ts
/**
* The main thread's part of keeping a closed room's game (`live/room-continue.ts` has the rules): takes the game the room
* worker handed over, and, when the notice should offer "Continue in single player", writes it to this device's saved
* games, in the same IndexedDB the engine worker reads, so the Title's own Continue path opens it.
*/
/**
* Called as the room closes under a player in a game, with the room's state from before it ended. The id of the saved
* game when one was kept and should be offered, else null. Always takes the handed-over game, so none lingers.
*/
async function keepClosedRoomGame(before, problem) {
	const salvage = takeRoomSalvage();
	const roomId = before.roomId;
	if (!roomId || !offersContinue({
		problem,
		role: before.role,
		started: before.started,
		seated: before.mySeats.length > 0,
		salvage
	})) return null;
	const { IdbGameStorage } = await __vitePreload(async () => {
		const { IdbGameStorage } = await import("./e2e-9-BQdRCLsK.js");
		return { IdbGameStorage };
	}, __vite__mapDeps([0,1,2,3,4]));
	const platform = currentPlayPlatform(detectPlatform());
	return saveRoomGame(salvage, roomId, new IdbGameStorage(indexedDB, {
		...platform ? { platform } : {},
		appVersion: CLIENT_VERSION,
		contentVersion: POOL_VERSION,
		...buildCommit() ? { build: buildCommit() } : {}
	}), {
		packs: loadedPacks(),
		now: () => Date.now(),
		newId: () => crypto.randomUUID()
	});
}
// src/ui/report-export.ts
/**
* The report panel's two ways out for the log (#176, `scenes/report-issue.ts`): the clipboard and a saved file.
* Both are plain DOM, since the canvas has neither, except in the Android app, whose WebView drops downloads: there the
* file goes through Android's own Save dialog (#534).
*/
/** Copies `text`; resolves false when neither the Clipboard API nor the old `execCommand` fallback worked. */
async function copyText(text) {
	const clipboard = navigator.clipboard;
	if (clipboard) try {
		await clipboard.writeText(text);
		return true;
	} catch {}
	const field = document.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
	document.body.appendChild(field);
	field.select();
	try {
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		field.remove();
	}
}
/**
* Saves `text` as `fileName` through the browser's download, or Android's Save dialog in the Android app. Resolves
* false when the player closes that dialog without saving.
*/
async function downloadText(text, fileName) {
	if (savesThroughAndroidPicker(detectPlatform(), globalThis.navigator?.userAgent ?? "")) return saveTextOnAndroid(fileName, text, "text/plain");
	const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	link.style.display = "none";
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1e4);
	return true;
}
export { downloadText as n, keepClosedRoomGame as r, copyText as t };
