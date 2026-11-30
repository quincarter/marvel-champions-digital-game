import { n as deliverTextFile, r as pickFile } from "./file-transfer-DI4L_neR.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { a as ReplayOpenError, n as ReplayHost, r as WorkerReplayBackend } from "./replay-host-Blb0ZhWZ.js";
import { d as MAX_REPLAY_FILE_BYTES, f as REPLAY_EXTENSION } from "./session-core-nZsStAzY.js";
// src/replay/replay-files.ts
/**
* Replays in and out of the game (issue #693): opening one from a saved game or a file, handing a replay or a game's log
* out through the shell's own route (`save-data/file-transfer.ts`: the desktop Save dialog, Android's, the phone share
* sheet, or a download), and picking a replay file to watch.
*/
/** Opens a replay in its own worker. On failure the worker is closed and the error (a `ReplayOpenError`) passed on. */
async function openReplay(source, backend = () => new WorkerReplayBackend()) {
	const host = new ReplayHost(backend());
	try {
		await host.open(source.kind === "file" && !source.packs ? {
			...source,
			packs: loadedPacks()
		} : source);
		return host;
	} catch (cause) {
		host.dispose();
		throw cause;
	}
}
/** Hands a replay file out. Rejects with an AbortError when the player closes the dialog. */
function deliverReplayFile(bytes, name) {
	return deliverTextFile(name, new TextDecoder().decode(bytes), "text/plain", {
		title: "Export replay",
		filterName: "Replay",
		extension: REPLAY_EXTENSION.slice(1)
	});
}
/** Hands a game's log out as a text file. Rejects with an AbortError when the player closes the dialog. */
function deliverGameLog(text, name) {
	return deliverTextFile(name, text, "text/plain", {
		title: "Export game log",
		filterName: "Text",
		extension: "txt"
	});
}
/** Hands the MC Tracker CSV out (#757). Rejects with an AbortError when the player closes the dialog. */
function deliverTrackerCsv(text, name) {
	return deliverTextFile(name, text, "text/csv", {
		title: "Export for MC Tracker",
		filterName: "CSV",
		extension: "csv"
	});
}
/**
* Asks for a replay file and reads it: its bytes, "unreadable" when it couldn't be read, or null when the picker closed
* with nothing chosen. Whether it is a replay is the replay's open to say (`ReplayOpenError`).
*/
function pickReplayFile() {
	return pickFile(`${REPLAY_EXTENSION},.json,.txt,application/json,text/plain`, MAX_REPLAY_FILE_BYTES);
}
/** The message key that says why a replay couldn't be opened (`replay.error.*`), for any failure `openReplay` gives. */
function replayErrorKey(cause) {
	if (cause instanceof ReplayOpenError) switch (cause.code) {
		case "notReplay": return "replay.error.notReplay";
		case "newerFormat": return "replay.error.newerFormat";
		case "damaged": return "replay.error.damaged";
		case "missing": return "replay.error.missing";
		case "setup": return "replay.error.setup";
		case "missingPacks": return "replay.error.missingPacks";
	}
	return "replay.error.damaged";
}
export { pickReplayFile as a, openReplay as i, deliverReplayFile as n, replayErrorKey as o, deliverTrackerCsv as r, deliverGameLog as t };
