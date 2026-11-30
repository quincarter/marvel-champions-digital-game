import { i as t } from "./translate-7QrPtBxA.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { r as syncService } from "./sync-wiring-BBYZaimw.js";
import { i as setToasts } from "./toast-state-C_KDgVKn.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as CONFLICT_CLOSED } from "./sync-model-BOIMIeob.js";
var SOURCE = "sync-prompt";
var checkingText = () => t("sync.checkingText");
var SyncPromptScene = class extends __webpack_exports__default.Scene {
	#queue = [];
	#line = false;
	#timer = null;
	#checking = false;
	/** A prompt has been launched and has not closed yet (it may still be loading, so `isActive` can't say). */
	#open = false;
	constructor() {
		super(SCENES.syncPrompt);
	}
	create() {
		this.#queue = [];
		const service = syncService();
		const stopConflicts = service.onConflict((pending) => {
			this.#queue.push(pending);
			this.#openNext();
		});
		const stopChecking = service.onResumeChecking((checking) => this.#setChecking(checking));
		const onClosed = () => {
			this.#open = false;
			this.time.delayedCall(0, () => this.#openNext());
		};
		this.game.events.on(CONFLICT_CLOSED, onClosed);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			stopConflicts();
			stopChecking();
			this.game.events.off(CONFLICT_CLOSED, onClosed);
			setToasts(SOURCE, []);
		});
	}
	#setChecking(checking) {
		this.#checking = checking;
		this.#timer?.remove(false);
		this.#timer = null;
		if (!checking) {
			this.#line = false;
			setToasts(SOURCE, []);
			return;
		}
		this.#timer = this.time.delayedCall(300, () => {
			this.#timer = null;
			if (!this.#checking || this.#line) return;
			this.#line = true;
			setToasts(SOURCE, [{
				key: SOURCE,
				variant: "line",
				box: {
					x: 0,
					y: 0,
					width: 0,
					height: 0
				},
				anchor: "bottom-center",
				bottom: 24,
				alpha: 1,
				dx: 0,
				dy: 0,
				text: checkingText()
			}]);
		});
	}
	#openNext() {
		if (this.#open) return;
		const service = syncService();
		while (this.#queue.length > 0 && !service.pendingConflicts().includes(this.#queue[0])) this.#queue.shift();
		const next = this.#queue.shift();
		if (!next) return;
		this.#open = true;
		this.scene.launch(SCENES.syncConflict, { pending: next });
	}
};
export { SyncPromptScene };
