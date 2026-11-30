const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/core-iIW_76d8.js","assets/core-BmCth7or.js"])))=>i.map(i=>d[i]);
import { T as WorkerEngineHost, t as appSession } from "./session-DZB5jeGQ.js";
import { c as presencePackTable } from "./pack-art-B4J1_eE9.js";
import { r as onActivePackStatuses } from "./active-packs-BuO9aId4.js";
import { a as onCatalogCached, t as CATALOG_CACHE_KEY } from "./catalog-DN4T1J2s.js";
import { t as SAGA_VOLUMES } from "./story-BYbBQe1z.js";
import { n as takePresenceEnd } from "./live-presence-link-D7-Wb4YW.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/view/discord-campaign-name.ts
/**
* The campaign box's name for a campaign id, on the main thread (it reads the saga shelf, which carries the story
* text, so the engine and presence workers never import it; they are handed the table of names instead).
*/
/** Every campaign id on the shelf with its box name: what the presence worker names a campaign game from. */
function campaignNameTable() {
	return Object.fromEntries(SAGA_VOLUMES.map((volume) => [volume.campaignId, volume.name]));
}
// src/platform/discord-scene-watch.ts
var MARKER = Symbol.for("mc.discordSceneWatch");
/**
* Installs the hooks once. `systems` is Phaser's `Scenes.Systems` class (or any scene's `sys` prototype). A second call
* (a hot reload) only swaps the listener: the methods are never wrapped twice. A throwing listener never breaks a scene.
*/
function watchScenes(systems, listener) {
	const proto = systems.prototype;
	const marked = proto[MARKER];
	if (marked) {
		marked.listener = listener;
		return;
	}
	const state = { listener };
	proto[MARKER] = state;
	const wrap = (name, up) => {
		const original = proto[name];
		proto[name] = function(data) {
			const result = original.call(this, data);
			try {
				const settings = this.settings;
				const extra = up ? settings.data : void 0;
				state.listener({
					up,
					key: settings.key,
					...typeof extra?.campaignId === "string" ? { campaignId: extra.campaignId } : {},
					...typeof extra?.runId === "string" ? { runId: extra.runId } : {}
				});
			} catch (error) {
				console.error("[mc] discord scene watch listener failed:", error);
			}
			return result;
		};
	};
	wrap("start", true);
	wrap("wake", true);
	wrap("shutdown", false);
	wrap("sleep", false);
}
// src/platform/discord-presence.ts
var started = false;
var enabled = true;
var post = null;
/** Starts the watcher once the game exists. A no-op everywhere but the desktop app. */
function startDiscordPresence(game) {
	if (started || detectPlatform() !== "tauri") return;
	started = true;
	enabled = appSession().settings.discordPresence;
	begin(game);
}
/** The Settings toggle: a message to the worker, which clears at once on off and shows again on on. */
function syncDiscordPresence(on) {
	enabled = on;
	post?.({
		kind: "enabled",
		on
	});
}
async function begin(game) {
	let invoke;
	try {
		({invoke} = await __vitePreload(() => import("./core-iIW_76d8.js"), __vite__mapDeps([0,1])));
		if (!(await invoke("discord_status")).enabled) return;
	} catch {
		return;
	}
	const worker = new Worker(new URL(
		/* @vite-ignore */
		"/assets/discord-presence.worker-C0_TY0jB.js",
		"" + import.meta.url
	), {
		type: "module",
		name: "mc-discord-presence"
	});
	const send = (message, transfer = []) => worker.postMessage(message, transfer);
	post = send;
	let warned = false;
	worker.addEventListener("message", (event) => {
		const { activity } = event.data;
		invoke("discord_set_activity", { activity }).catch((error) => {
			send({ kind: "sendFailed" });
			if (!warned) console.warn("discord presence:", error);
			warned = true;
		});
	});
	const host = appSession().host;
	let gamePort;
	if (host instanceof WorkerEngineHost) {
		const channel = new MessageChannel();
		host.attachPresencePort(channel.port1);
		gamePort = channel.port2;
	}
	const livePort = takePresenceEnd();
	send({
		kind: "init",
		enabled,
		campaignNames: campaignNameTable(),
		...gamePort ? { gamePort } : {},
		...livePort ? { livePort } : {}
	}, [...gamePort ? [gamePort] : [], ...livePort ? [livePort] : []]);
	const postPackArt = () => {
		let catalog = null;
		try {
			catalog = localStorage.getItem(CATALOG_CACHE_KEY);
		} catch {}
		send({
			kind: "packArt",
			packs: presencePackTable(),
			catalog,
			trustUnrecorded: true
		});
	};
	postPackArt();
	onActivePackStatuses(postPackArt);
	onCatalogCached(postPackArt);
	for (const scene of game.scene.getScenes(true)) {
		const data = scene.sys.settings.data ?? {};
		send({
			kind: "sceneUp",
			key: scene.scene.key,
			...typeof data.campaignId === "string" ? { campaignId: data.campaignId } : {},
			...typeof data.runId === "string" ? { runId: data.runId } : {}
		});
	}
	const firstSys = game.scene.getScenes(false)[0]?.sys;
	if (firstSys) watchScenes({ prototype: Object.getPrototypeOf(firstSys) }, (signal) => {
		if (signal.up) send({
			kind: "sceneUp",
			key: signal.key,
			...signal.campaignId ? { campaignId: signal.campaignId } : {},
			...signal.runId ? { runId: signal.runId } : {}
		});
		else send({
			kind: "sceneDown",
			key: signal.key
		});
	});
	window.addEventListener("pagehide", () => send({ kind: "clear" }));
}
export { syncDiscordPresence as n, startDiscordPresence as t };
