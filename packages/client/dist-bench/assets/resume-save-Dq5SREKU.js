import { a as setGuideRunLevelOverride } from "./guide-store-BNm0s3vv.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/resume-save.ts
/**
* Resumes a local save the way Title's Continue does, for the screens that bring a player back after a reload
* (`scenes/rejoin.ts`, a host rejoining its room on `scenes/online.ts`): never a guided run (guidance is not part of a
* save), the local save only, and the setup deal screen when the mulligans are not done yet.
*/
/** The screen the resumed game opens on, or null when the save could not be resumed (the host has retired it). */
async function resumeLocalSave(gameId) {
	const session = appSession();
	session.guidedRun = false;
	session.guidedRunKind = void 0;
	setGuideRunLevelOverride(null);
	try {
		await session.store.resume(gameId, { sync: false });
	} catch {
		return null;
	}
	const { store } = session;
	if (store.state.status === "failed") return null;
	return store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board;
}
export { resumeLocalSave as t };
