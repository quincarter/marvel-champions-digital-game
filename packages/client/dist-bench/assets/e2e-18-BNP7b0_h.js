import { t as SAVE_FILE_FORMAT } from "./save-file-DTKmYj8o.js";
// src/save-data/transfer-fixtures.ts
/** A save-data file for the transfer tests: big and repetitive enough to show compression. */
function sampleSaveFile(games = 40) {
	return {
		format: SAVE_FILE_FORMAT,
		version: 1,
		exportedAt: Date.UTC(2026, 9, 21, 12),
		appVersion: "0.14.0",
		databases: { "mc-saves": {
			version: 1,
			stores: { games: Array.from({ length: games }, (_, i) => ({
				id: `game-${i}`,
				note: "Spider-Man ".repeat(30)
			})) }
		} },
		localStorage: { "mc-unlocks": "{}" }
	};
}
export { sampleSaveFile };
