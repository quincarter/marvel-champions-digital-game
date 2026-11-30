import { v as currentScenarios } from "./pool-H7vPnMc2.js";
import { O as reportHostActivity } from "./room-Dz31bzXh.js";
import { m as roomSetupActive } from "./room-table-setup-C-U6VIJJ.js";
// src/scenes/room-setup-report.ts
/**
* Tells the room which setup step the host is in (issue #880): picking a scenario, setting the table, choosing modular
* sets. Called from the New game flow's screens, and does nothing unless the flow is a room host's (room mode), so a
* single-player or offline game never touches the network path. The room shows it to everyone as a status line.
*/
function reportRoomSetup(step, scenarioId) {
	if (!roomSetupActive()) return;
	const name = scenarioId ? currentScenarios().find((s) => s.id === scenarioId)?.name : void 0;
	reportHostActivity(step, name);
}
export { reportRoomSetup as t };
