import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, i as collectStops } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { U as cardOf } from "./setup-DwgtlrGq.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { T as sceneOpen } from "./input-DMPENlYx.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as onArtChange } from "./language-change-FOdj55m0.js";
import { N as roomState, R as setEpic, a as assignTableHost, tt as watchTable, u as dropTable, y as onRoomState } from "./room-Dz31bzXh.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { d as statusKey, g as withTableName, n as difficultyOf, u as planOf } from "./epic-lobby-model-BiesB0n4.js";
import { r as askToConfirm } from "./end-turn-confirm-DuJXp_Q-.js";
import "./src-Bd5ah3Vu.js";
import { t as gameCardsById } from "./game-deps-B_0NJ16s.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { t as activeReplay } from "./replay-mode-CzB3mFB4.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/epic/epic-answers.ts
/**
* Epic buttons as `mc-answer-row` chips. `markPrimary`: the primary one (the character the engine lists the power for) wears
* the chosen look, as on a card in another table; a table's own buttons are all plain.
*/
function epicAnswers(buttons, markPrimary) {
	return buttons.map((button) => ({
		stop: button.stop,
		label: button.label,
		action: button.action,
		disabled: button.disabled === true,
		selected: markPrimary && button.look === "primary"
	}));
}
// src/components/epic/epic.types.ts
var EPIC_EVENT = "mc-epic";
// src/components/epic/epic.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against EpicEvent). */
var EPIC_FEATURE = defineFeature(EPIC_EVENT, {
	remote: {
		rowKey: ["string"],
		characterId: ["string"]
	},
	watch: { table: ["string"] },
	drop: { table: ["string"] },
	host: {
		table: ["string"],
		participant: ["string", "null"]
	},
	done: {},
	close: {}
});
// src/views/epic/mc-epic-sheet/mc-epic-sheet.styles.ts
var McEpicSheetStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .heading {
    margin: 4px 0 8px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 17px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .none,
  .note {
    margin: 0 0 8px;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .note {
    font-weight: 800;
    opacity: 1;
  }
  .field {
    height: 52px;
    margin-top: 8px;
  }
  mc-answer-row {
    margin-right: 6px;
  }
  .wide {
    display: block;
    margin: 0 6px 6px 0;
    --chip-size: 13px;
    min-height: 44px;
  }
  .done {
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
    --chip-size: 14px;
    min-height: 52px;
  }
`;
// src/views/epic/mc-epic-sheet/McEpicSheet.ts
/**
* # Epic Multiplayer's sheet
* One overlay with the pickers the lobby and the board need, as an `mc-dialog` over whichever screen opened it (which stays
* shown under its scrim): `tables` (the cards in other tables my table may attack or thwart, `mc-answer-row` in its card look, then every
* table with its status, `mc-answer-row`), `rename` (a table's name, in a real field) and `host` (who hosts a table). The
* list scrolls natively and every control is a tap (a swipe never presses one: issue #227). Nothing is decided here: each press
* is the one `mc-epic` event. A tap on the scrim leaves without applying a rename.
*
* Needs `@mc/ui` defined. Focus stops: the rows' stable `row:<command>:<id>` keys, `rename-field` and `done`.
*
* @element mc-epic-sheet
* @prop model - The sheet (`EpicSheetModel`); null draws nothing.
* @fires mc-epic - `EpicEvent`.
*/
var McEpicSheet = class extends i$1 {
	static styles = [ThemeStyles, McEpicSheetStyles];
	static properties = { model: { attribute: false } };
	#relay = new FeatureRelay(this, EPIC_FEATURE);
	constructor() {
		super();
		this.model = null;
	}
	/** The list's scrolling box, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#chip(button) {
		return b`<mc-chip
      class="wide"
      data-stop=${button.stop}
      .label=${button.label}
      ?selected=${button.look === "primary"}
      ?disabled=${button.disabled === true}
      .action=${button.action}
    ></mc-chip>`;
	}
	#close = (event) => {
		event.stopPropagation();
		this.#relay.say({ type: "close" });
	};
	#tables(m) {
		return b`${m.reach ? b`<h3 class="heading">${m.reach.heading}</h3>
            ${m.reach.none === null ? A : b`<p class="none">${m.reach.none}</p>`}
            ${m.reach.rows.map((row) => b`<mc-answer-row
                  look="card"
                  .heading=${row.name}
                  .detail=${row.tableName}
                  .note=${row.noHero ?? ""}
                  .picture=${row.picture}
                  .cardId=${row.cardId}
                  .answers=${epicAnswers(row.actions, true)}
                ></mc-answer-row>`)}` : A}
    ${m.tables.map((table) => b`<mc-answer-row
          .heading=${table.status}
          .detail=${table.info}
          .answers=${epicAnswers(table.buttons, false)}
        ></mc-answer-row>`)}
    ${m.note === null ? A : b`<p class="note">${m.note}</p>`}`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog
      .heading=${m.title}
      .width=${560}
      ?tall=${m.kind === "tables"}
      @mc-dialog-dismiss=${this.#close}
    >
      ${m.kind === "rename" && m.rename ? b`<mc-search-field
              class="field"
              data-stop="rename-field"
              .value=${m.rename.value}
              .placeholder=${m.rename.label}
              .maxLength=${40}
              .debounce=${0}
              .clearable=${false}
              keep-focus
            ></mc-search-field>` : m.kind === "host" ? b`${m.hostNobody === null ? A : b`<p class="none">${m.hostNobody}</p>`}
              ${m.people.map((person) => this.#chip(person))}` : this.#tables(m)}
      <mc-chip slot="footer" class="done" data-stop="done" .label=${m.doneLabel} .action=${{ type: "done" }}></mc-chip>
    </mc-dialog>`;
	}
};
// src/views/epic/mc-epic-sheet/mc-epic-sheet.ts
if (!customElements.get("mc-epic-sheet")) customElements.define("mc-epic-sheet", McEpicSheet);
// src/view/epic-reach.ts
/** The characters the engine lists a basic `power` for, in its order. */
function powerCharacters(legal, power, nameOfInstance) {
	const kind = power === "attack" ? "basicAttack" : "basicThwart";
	const found = [];
	const list = legal && "legal" in legal.actions ? legal.actions.legal : [];
	for (const entry of list) {
		const action = entry.action;
		if (action.kind !== kind) continue;
		if (found.some((c) => c.instanceId === action.instanceId)) continue;
		found.push({
			instanceId: action.instanceId,
			name: nameOfInstance(action.instanceId),
			example: entry.example ?? null
		});
	}
	return found;
}
/** One row per card I may reach, with who may use the power on it. */
function reachRows(targets, legal, nameOfCard, nameOfInstance) {
	return targets.map((target) => {
		const card = target.card;
		return {
			key: `${target.table}:${card.instanceId}`,
			table: target.table,
			tableName: target.tableName,
			cardId: card.cardId,
			name: nameOfCard(card.cardId),
			power: card.by,
			left: card.by === "attack" ? card.remainingHitPoints ?? 0 : card.threat ?? 0,
			characters: powerCharacters(legal, card.by, nameOfInstance)
		};
	});
}
/** The `remotePower` command for `character` against `row`'s card (`playerId` is the player who must act). */
function remotePowerCommand(playerId, row, target, character) {
	const example = character.example;
	const fromExample = example && (example.type === "basicAttack" || example.type === "basicThwart") ? {
		...example.payment ? { payment: example.payment } : {},
		...example.costChoices ? { costChoices: example.costChoices } : {}
	} : {};
	return {
		type: "remotePower",
		playerId,
		characterInstanceId: character.instanceId,
		power: row.power,
		toGroupId: row.table,
		targetInstanceId: target.card.instanceId,
		...fromExample
	};
}
// src/view/epic-row-key.ts
/**
* The key of a button in the Epic sheet's list: the command and the thing it acts on (a table, a person, a character),
* never the row's place. The panel keeps a button's element, and a finger already down on it, across a redraw; a key by
* place would hand that press to whatever row moved into the place.
*/
var epicRowKey = (kind, ...ids) => `row:${[kind, ...ids].join(":")}`;
// src/scenes/epic-sheet/epic-sheet-model.ts
/**
* Epic Multiplayer's sheet model (`EpicSheetModel`) from the room and the game: the tables list (what my table may attack or
* thwart in other tables, then every table in words), the host picker, or the rename field. Nothing here decides a rule: the
* engine lists who may use a power on which card (`view/epic-reach.ts`), and the room or engine refuses what it will not allow.
* Every button's key names the command and the thing it acts on (`epicRowKey`), never the row's place.
*/
var secondary = (stop, label, action, disabled = false) => ({
	stop,
	label,
	action,
	look: "secondary",
	...disabled ? { disabled } : {}
});
function reachOf(input, into) {
	const epic = input.state.epic;
	if (!epic || epic.myTable === null) return null;
	const preview = input.data.preview !== void 0;
	const store = appSession().store.state;
	const game = store.game;
	const nameOfInstance = (id) => game ? cardOf(game, id)?.name ?? id : id;
	const models = reachRows(epic.remoteTargets, preview ? null : store.legal, (id) => gameCardsById().get(id)?.name ?? id, nameOfInstance).map((r) => {
		into.set(r.key, {
			row: r,
			target: epic.remoteTargets.find((x) => `${x.table}:${x.card.instanceId}` === r.key)
		});
		const card = gameCardsById().get(r.cardId);
		const held = input.leases.image(card ? artFor(card, { kind: "front" }) : null);
		const picture = {
			src: held.src,
			missing: r.name,
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
		return {
			key: r.key,
			cardId: r.cardId,
			name: `${r.name} (${r.left})`,
			tableName: r.tableName,
			picture,
			noHero: r.characters.length === 0 ? t("epic.sheet.noHero") : null,
			actions: r.characters.map((character) => ({
				stop: epicRowKey("remote", r.key, character.instanceId),
				label: t(r.power === "attack" ? "epic.sheet.attack" : "epic.sheet.thwart", { hero: character.name }),
				look: "primary",
				action: {
					type: "remote",
					rowKey: r.key,
					characterId: character.instanceId
				}
			}))
		};
	});
	return {
		heading: t("epic.sheet.reach").toUpperCase(),
		rows: models,
		none: models.length === 0 ? t("epic.sheet.reachNone") : null
	};
}
function tablesOf(state) {
	const epic = state.epic;
	if (!epic) return [];
	return epic.tables.map((table) => {
		const buttons = [];
		if (activeReplay() && epic.myTable === null) {
			const following = Array.isArray(epic.following) && epic.following.includes(table.id);
			buttons.push(secondary(epicRowKey("watch", table.id), following ? t("epic.sheet.watching") : t("epic.sheet.watch"), {
				type: "watch",
				table: table.id
			}, following));
		}
		if (epic.organizer && table.status === "waiting") buttons.push(secondary(epicRowKey("drop", table.id), t("epic.sheet.drop"), {
			type: "drop",
			table: table.id
		}));
		return {
			id: table.id,
			status: `${table.name} · ${t(statusKey(table.status))}${table.round > 0 ? ` · ${t("epic.sheet.round", { round: table.round })}` : ""}`,
			info: `${epic.pods.find((p) => p.id === table.pod)?.name ?? table.pod} · ${t(`epic.difficulty.${difficultyOf(table.difficulty)}`)}` + (table.watching > 0 ? ` · ${t("epic.sheet.watchers", { count: table.watching })}` : ""),
			buttons
		};
	});
}
/** Who may host `table`: the people at its seats, and the organizer when no other table has them. */
function peopleOf(state, tableId) {
	const epic = state.epic;
	const table = epic?.tables.find((x) => x.id === tableId);
	const names = /* @__PURE__ */ new Map();
	for (const id of table?.seats ?? []) {
		const seat = state.seats.find((s) => s.id === id);
		if (seat?.holder) names.set(seat.holder, seat.holderName ?? seat.holder);
	}
	const organizer = state.participants.find((p) => p.role === "host");
	if (epic && organizer && !epic.tables.some((x) => x.id !== tableId && x.host === organizer.id)) names.set(organizer.id, organizer.name);
	const people = [...names].map(([id, name]) => ({
		stop: epicRowKey("host", tableId, id),
		label: name,
		look: table?.host === id ? "primary" : "secondary",
		action: {
			type: "host",
			table: tableId,
			participant: id
		}
	}));
	if (table?.host) people.push({
		stop: epicRowKey("host", tableId, "none"),
		label: t("epic.table.hostTake"),
		look: "secondary",
		action: {
			type: "host",
			table: tableId,
			participant: null
		}
	});
	return {
		people,
		nobody: names.size === 0 ? t("epic.table.hostNobody") : null
	};
}
function epicSheetModelOf(input) {
	const { data, state } = input;
	const reach = /* @__PURE__ */ new Map();
	const epic = state.epic;
	const base = {
		reach: null,
		tables: [],
		people: [],
		hostNobody: null,
		rename: null
	};
	if (data.kind === "rename") return {
		reach,
		model: {
			...base,
			kind: "rename",
			title: t("epic.table.newName"),
			doneLabel: "OK",
			note: null,
			rename: {
				value: input.value,
				label: t("epic.table.newName")
			}
		}
	};
	if (data.kind === "host") {
		const { people, nobody } = peopleOf(state, data.table);
		return {
			reach,
			model: {
				...base,
				kind: "host",
				title: t("epic.table.hostPickTitle", { table: epic?.tables.find((x) => x.id === data.table)?.name ?? data.table }),
				doneLabel: t("epic.sheet.close"),
				note: null,
				people,
				hostNobody: nobody
			}
		};
	}
	return {
		reach,
		model: {
			...base,
			kind: "tables",
			title: t("epic.sheet.title"),
			doneLabel: t("epic.sheet.close"),
			reach: epic ? reachOf(input, reach) : null,
			tables: tablesOf(state),
			note: input.note
		}
	};
}
// src/scenes/epic-sheet.ts
/**
* Epic Multiplayer's sheet (issue #882, docs/live-game-rooms.md section 10): one overlay with the pickers the lobby and
* the board need, over whichever screen opened it. Nothing is decided here: each press is a room call (`setEpic`,
* `assignTableHost`, `watchTable`, `dropTable`) or an ordinary command (`remotePower`), and the room or engine refuses
* what it will not allow.
*
* - `tables` (board): what my table may attack or thwart in other tables of its pod (card art, hover, one button per
*   character the engine lists the power for), then every table with its status in words, a Watch button for a watcher,
*   and the organizer's "Drop table" for a table whose host is away.
* - `rename`: a table's name (the organizer). `host`: who hosts a table (the organizer).
*
* **The sheet is one custom element**, `mc-epic-sheet` (`views/epic`), an `mc-dialog` over the screen it opened over, which
* stays shown under its scrim. This scene sets its model (`epic-sheet/epic-sheet-model.ts`), handles the typed `mc-epic`
* event, keeps the rename field's accepted text, and owns the focus route and the card hover popover. The list scrolls
* natively and every control is a tap (a swipe never presses one: the "no tap on finger lift" rule, issue #227); the
* rename field is a real input in the sheet, so it moves with the sheet and needs no cut-out.
*/
var FIELD = "rename-field";
/**
* The dev preview records calls instead of sending them (the e2e specs read `__mcRoomCalls`); a shipped build has no
* preview, so nothing.
*/
var record = (call) => {
	(globalThis.__mcRoomCalls ??= []).push(call);
};
var EpicSheetOverlay = class extends OverlayScene {
	#render = new SceneRender(() => sceneOpen(this));
	#data = { kind: "tables" };
	#state = roomState();
	#hover = null;
	#cardUi = null;
	/** The pack pictures' blob URLs the list shows, held while their lazy images may still load them. */
	#leases = new PictureLeases();
	#build = null;
	#value = "";
	#note = null;
	#typing = false;
	#off = null;
	constructor() {
		super(SCENES.epicSheet);
	}
	init(data) {
		this.#data = data;
		this.#state = data.preview ?? roomState();
		this.#note = null;
		this.#typing = false;
		this.#build = null;
		if (data.kind === "rename") this.#value = this.#state.epic?.tables.find((x) => x.id === data.table)?.name ?? "";
	}
	get #preview() {
		return this.#data.preview !== void 0;
	}
	create() {
		this.#render.reopen();
		const { region, element } = this.openOverlay({
			tag: "mc-epic-sheet",
			shield: false,
			redraw: () => this.#draw(),
			field: () => {
				const field = this.#field();
				return field ? {
					focused: field.focused ?? false,
					blurInput: () => field.blurInput?.()
				} : null;
			},
			route: {
				blocked: () => this.#typing,
				onCancel: () => this.#close(),
				primary: () => this.#build ? "done" : null
			}
		});
		this.#leases.watch(element);
		element.addEventListener(EPIC_EVENT, (event) => this.#handle(event.detail));
		element.addEventListener("mc-search", (event) => {
			this.#value = event.detail.value;
		});
		element.addEventListener("mc-search-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		resetHoverCards(this);
		this.#cardUi = bindRegionCards(this, region, {
			fallbackFace: { kind: "front" },
			blocked: () => this.#typing
		});
		this.#hover = this.#cardUi.hover;
		if (!this.#preview) this.#off = onRoomState((state) => {
			this.#state = state;
			if (this.sys.isActive()) this.#draw();
		});
		const offArt = onArtChange(() => this.sys.isActive() && this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			offArt();
			this.#leases.dispose();
			this.#off?.();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
		});
		this.#draw();
		if (this.#data.kind === "rename") this.#focusField();
	}
	/** The rename field, found through the collected stops (never by a selector). */
	#field() {
		const page = this.overlay?.element;
		return page ? collectStops(page).find((stop) => stop.key === FIELD)?.element ?? null : null;
	}
	async #focusField() {
		const page = this.overlay?.element;
		const focus = () => this.#field()?.focusInput?.();
		if (page) await this.#render.after(page, focus);
		else focus();
	}
	#close() {
		this.scene.stop();
	}
	#done() {
		if (this.#data.kind === "rename") this.#applyRename();
		this.#close();
	}
	#handle(event) {
		switch (event.type) {
			case "done": return this.#done();
			case "close": return this.#close();
			case "remote":
				this.#remote(event.rowKey, event.characterId);
				return;
			case "watch":
				this.#watch(event.table);
				return;
			case "drop": {
				const table = this.#state.epic?.tables.find((x) => x.id === event.table);
				return this.#askDrop(event.table, table?.name ?? event.table, table?.hostName ?? "");
			}
			case "host": return this.#hostIs(event.table, event.participant);
		}
	}
	/** The organizer's plan changes: the whole new plan goes to the room (or is recorded in a preview). */
	#send(plan) {
		if (this.#preview) record(`setEpic(${plan.tables.length}t,${plan.seats.length}s)`);
		else setEpic(plan.tables, plan.pods, plan.seats);
	}
	#applyRename() {
		const data = this.#data;
		if (data.kind !== "rename") return;
		const plan = planOf(this.#state);
		if (plan) this.#send(withTableName(plan, data.table, this.#value));
	}
	async #remote(rowKey, characterId) {
		const found = this.#build?.reach.get(rowKey);
		if (!found || !found.target || this.#preview) return record(`remotePower(${rowKey})`);
		const { store } = appSession();
		const playerId = store.state.legal?.playerId;
		const character = found.row.characters.find((c) => c.instanceId === characterId);
		if (!playerId || !character) return;
		if (await store.dispatch(remotePowerCommand(playerId, found.row, found.target, character))) this.#close();
		else {
			this.#note = store.state.error ?? t("room.refusal.generic");
			this.#draw();
		}
	}
	#hostIs(table, participant) {
		if (this.#preview) record(`assignTableHost(${table},${participant})`);
		else assignTableHost(table, participant);
		this.#close();
	}
	/** Moves the watch to `table`: its game opens as a live watch and replaces the one under the board (no lobby trip). */
	async #watch(table) {
		if (this.#preview) return record(`watchTable(${table})`);
		const result = await watchTable(table);
		if (!result.ok) {
			this.#note = t(result.message);
			if (this.sys.isActive()) this.#draw();
			return;
		}
		const board = this.scene.get(SCENES.board);
		this.scene.stop();
		await board.swapReplay(result.host);
	}
	#askDrop(table, name, host) {
		askToConfirm(this, t("epic.sheet.dropTitle", { table: name }), t("epic.sheet.dropBody", {
			table: name,
			name: host
		}), t("epic.sheet.dropConfirm"), () => {
			if (this.#preview) record(`dropTable(${table})`);
			else dropTable(table);
		});
	}
	/** The model from the room and the game, set on the sheet; the route's stops are read once it has drawn. */
	#draw() {
		this.#leases.begin();
		resetHoverCards(this);
		const build = epicSheetModelOf({
			data: this.#data,
			state: this.#state,
			leases: this.#leases,
			note: this.#note,
			value: this.#value
		});
		this.#build = build;
		this.present((element) => {
			element.model = build.model;
		}, {
			before: () => this.#leases.end(),
			then: () => this.#hover?.onDraw()
		});
	}
};
export { EpicSheetOverlay };
