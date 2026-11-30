import { n as enterReplay, r as leaveReplay, t as activeReplay } from "./replay-mode-CzB3mFB4.js";
import { r as goToScreen } from "./transitions-BhnwY3dE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { i as sceneLoader } from "./scene-loader-THBwn5d4.js";
// src/scenes/replay-entry.ts
/** The screen Exit goes back to. */
var returnTarget = SCENES.title;
/**
* Opens `host` on the board, from `from`. Exit returns to `returnTo` (a scene key). The host is closed if it can't be
* entered. `hold` keeps `from` up until it settles too, and `reveal` takes the place of the fade to the board (the
* versus screen starts the board under itself and splits apart over it, #858).
*/
async function watchReplay(from, host, returnTo, hold, reveal) {
	try {
		await enterReplay(host);
	} catch (cause) {
		host.dispose();
		throw cause;
	}
	await hold;
	if (!from.sys.isActive()) {
		leaveReplay();
		return;
	}
	returnTarget = returnTo;
	if (reveal) reveal();
	else goToScreen(from, SCENES.board, {});
}
/**
* Opens `host` the way every replay starts (#858): the versus screen of villain against heroes, which then puts it on
* the board (`watchReplay`). Exit returns to `returnTo`. The versus screen's code is loaded first; if it can't be, the
* host is closed and the error passed on for the caller to report.
*/
async function introReplay(from, host, returnTo) {
	try {
		await sceneLoader()?.load(SCENES.replayVersus);
	} catch (cause) {
		host.dispose();
		throw cause;
	}
	if (!from.sys.isActive()) return host.dispose();
	goToScreen(from, SCENES.replayVersus, {
		host,
		returnTo
	});
}
/** Leaves the replay being watched for the screen it was opened from. A no-op when none is up. */
function exitReplay(from) {
	if (!activeReplay()) return;
	const board = from.scene.get(SCENES.board);
	from.scene.stop(SCENES.replayTransport);
	goToScreen(board, returnTarget, {});
}
/** Where Exit goes, for the board's own cleanup when it is stopped some other way. */
function replayReturnTarget() {
	return returnTarget;
}
export { watchReplay as i, introReplay as n, replayReturnTarget as r, exitReplay as t };
