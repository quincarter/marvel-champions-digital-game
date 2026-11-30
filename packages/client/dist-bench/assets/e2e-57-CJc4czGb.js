import { l as POOL_VERSION } from "./pool-H7vPnMc2.js";
import { t as MemoryGameStorage } from "./game-storage-DtGzLCd2.js";
import { t as EngineSessionCore } from "./session-core-nZsStAzY.js";
import { i as ReplayCore, n as ReplayHost, t as LocalReplayBackend } from "./replay-host-Blb0ZhWZ.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
// src/store/dev-replay-game.ts
var CONFIG = {
	scenarioId: "ultron",
	difficulty: "standard",
	players: [{ starterDeckId: "core-captain-marvel-leadership" }, { starterDeckId: "core-iron-man-aggression" }],
	seed: 77
};
function anyLegalCommand(legal) {
	if (legal.kind === "choice") return {
		type: "resolveChoice",
		playerId: legal.choice.playerId,
		choiceId: legal.choice.choiceId,
		selectedOptionIds: legal.choice.options.slice(0, legal.choice.minSelections).map((option) => option.optionId)
	};
	if (legal.kind !== "turn") return null;
	const action = legal.legal.find((a) => a.action.kind === "endTurn") ?? legal.legal[0];
	return action ? action.example : null;
}
/** A game of up to `commands` commands, opened as a replay. */
async function openDevReplay(commands, options = {}) {
	const config = options.config ?? CONFIG;
	const storage = new MemoryGameStorage();
	const core = new EngineSessionCore({ storage });
	let toAct = (await core.start(config)).snapshot.legal?.playerId ?? null;
	for (let i = 0; i < commands && toAct; i++) {
		const command = anyLegalCommand(core.legalActions(toAct));
		if (!command) break;
		const dispatched = core.dispatch(command);
		if (!dispatched.ok) break;
		toAct = dispatched.snapshot.legal?.playerId ?? null;
	}
	await core.flushed();
	const [meta] = await storage.list();
	if (!meta) throw new Error("the dev game was not saved");
	const host = new ReplayHost(new LocalReplayBackend(new ReplayCore({
		appVersion: CLIENT_VERSION,
		contentVersion: POOL_VERSION
	}, storage)));
	await host.open({
		kind: "stored",
		gameId: meta.id
	});
	if (!options.otherBuild) return host;
	const { bytes } = await host.exportFile();
	host.dispose();
	const elsewhere = new ReplayHost(new LocalReplayBackend(new ReplayCore({
		appVersion: "0.0.1-dev",
		contentVersion: "other-pool"
	}, storage)));
	await elsewhere.open({
		kind: "file",
		bytes
	});
	return elsewhere;
}
export { openDevReplay };
