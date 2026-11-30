import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
// src/view/campaign-pool-model.ts
/** Encounter-side card types (`@mc/content`'s `AnyCard["type"]` union) — anything else is a player-side card. */
var ENCOUNTER_CARD_TYPES = /* @__PURE__ */ new Set([
	"minion",
	"treachery",
	"side_scheme",
	"obligation",
	"environment",
	"main_scheme",
	"villain",
	"evidence"
]);
var withFirstPlayer = (text, firstPlayerName) => firstPlayerName ? text.replace(/\{firstPlayer\}/g, firstPlayerName) : text.replace(/\{firstPlayer\}/g, "the first player");
var POOL_FIELD_LABEL = /^(.+?) added to campaign pool$/i;
var DESTINATION_PREFIX = /^if .+? is in the campaign pool,\s*/i;
/** Whether `text` is one of this module's own "reads a pool card back" sentences — exported so a generic step
* list (`campaign-briefing-model.ts`'s "Handled for you") can drop a row already shown, in better words, under
* "From the pool" instead of repeating it. */
var isPoolDestinationText = (text) => DESTINATION_PREFIX.test(text);
/** Every shared flag field this definition uses as a campaign-pool slot, in the field's printed (declared) order. */
function poolFieldsOf(definition) {
	const found = [];
	for (const field of definition.logFields) {
		if (field.scope !== "shared" || field.type.kind !== "flag") continue;
		const match = POOL_FIELD_LABEL.exec(field.label);
		if (!match) continue;
		found.push({
			fieldId: field.id,
			name: match[1],
			citation: field.citation
		});
	}
	return found;
}
function helpsOf(name, cardTypeOf) {
	const meta = cardTypeOf?.(name);
	if (!meta) return true;
	return !ENCOUNTER_CARD_TYPES.has(meta.type);
}
/** Every setup/composition instruction across the whole graph, in printed (node, then array) order. */
function allInstructionsOf(definition) {
	const found = [];
	for (const node of definition.graph.nodes) for (const instruction of [...node.composition ?? [], ...node.setup]) found.push({
		node,
		instruction
	});
	return found;
}
/**
* The first instruction (in printed order) that reads `field.name`'s pool flag back into a game — the
* `"If <name> is in the campaign pool, …"` sentence every reading instruction shares. Composition-only bridge
* instructions (`composeCarriedForward`'s own parenthetical text) never match this phrasing, so they're skipped
* automatically rather than needing to be named.
*/
function firstDestinationInstructionOf(definition, field) {
	const prefix = new RegExp(`^if ${escapeRegExp(field.name)} is in the campaign pool,`, "i");
	for (const entry of allInstructionsOf(definition)) if (prefix.test(entry.instruction.text)) return entry;
	return null;
}
/** Every instruction in `node`'s own setup/composition that reads `field`'s pool flag back — see the doc comment above. */
function nodeReadsField(definition, node, field) {
	const prefix = new RegExp(`^if ${escapeRegExp(field.name)} is in the campaign pool,`, "i");
	return [...node.composition ?? [], ...node.setup].some((instruction) => prefix.test(instruction.text));
}
/** The first instruction (in printed order) whose `record`/`betweenGames` write sets `field.fieldId` true. */
function firstSourceInstructionOf(definition, field) {
	for (const node of definition.graph.nodes) for (const instruction of [...node.victory, ...node.defeat ?? []]) if (instructionWritesFlagTrue(instruction, field.fieldId)) return {
		node,
		instruction
	};
	return null;
}
function instructionWritesFlagTrue(instruction, fieldId) {
	const step = instruction.step;
	if (step.kind === "betweenGames") return step.ops.some((op) => op.kind === "setField" && op.field === fieldId);
	if (step.kind === "record") return step.writes.some((write) => write.field === fieldId);
	return false;
}
function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/** Strips the shared `"If <name> is in the campaign pool, "` lead-in and capitalizes what's left. */
function destinationTextOf(raw) {
	const stripped = raw.replace(DESTINATION_PREFIX, "").trim();
	if (stripped.length === 0) return raw;
	return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}
var nodeIssueLabel = (definition, node) => `#${definition.graph.nodes.findIndex((candidate) => candidate.id === node.id) + 1}`;
function destinationKindOf(destinationText, meta) {
	if (/encounter deck/i.test(destinationText)) return "encounterDeck";
	if (/into play/i.test(destinationText)) return "intoPlay";
	if (meta?.type === "upgrade") return "upgrades";
	return "eachPlayersDeck";
}
/**
* Null for a definition with no pool-shaped fields at all — the Dossier/Briefing render exactly as they do today.
* `copy`/`firstPlayerName` are the box's own authored voice (`PoolFieldCopy`'s own doc comment) — both optional,
* falling back to the real printed instruction text with no story at all.
*/
function campaignDossierPool(record, definition, cardTypeOf, copy, firstPlayerName) {
	const fields = poolFieldsOf(definition);
	if (fields.length === 0) return null;
	const isSet = (fieldId) => {
		const value = record.shared[fieldId];
		return value?.kind === "flag" && value.value === true;
	};
	const cards = [];
	const stillInPlayFor = [];
	const emptySlots = [];
	for (const field of fields) {
		const fieldCopy = copy?.[field.fieldId];
		const source = firstSourceInstructionOf(definition, field);
		const generatedNote = source ? `${nodeIssueLabel(definition, source.node)} · ${source.instruction.text}` : null;
		const emptyNote = fieldCopy ? withFirstPlayer(fieldCopy.stillInPlayFor ?? fieldCopy.source, firstPlayerName) : generatedNote;
		emptySlots.push({
			fieldId: field.fieldId,
			name: field.name,
			note: emptyNote
		});
		if (isSet(field.fieldId)) {
			const destinationEntry = firstDestinationInstructionOf(definition, field);
			const generatedDestination = destinationEntry ? destinationTextOf(destinationEntry.instruction.text) : "";
			const destination = fieldCopy ? withFirstPlayer(fieldCopy.destination, firstPlayerName) : generatedDestination;
			cards.push({
				fieldId: field.fieldId,
				name: field.name,
				helps: helpsOf(field.name, cardTypeOf),
				destination,
				source: fieldCopy ? withFirstPlayer(fieldCopy.source, firstPlayerName) : generatedNote ?? ""
			});
		} else if (source) stillInPlayFor.push({
			fieldId: field.fieldId,
			name: field.name,
			citation: source.instruction.citation,
			note: fieldCopy ? withFirstPlayer(fieldCopy.stillInPlayFor ?? fieldCopy.source, firstPlayerName) : generatedNote ?? source.instruction.text
		});
	}
	const grouped = [...cards.filter((card) => card.helps), ...cards.filter((card) => !card.helps)];
	return {
		totalSlots: fields.length,
		filledSlots: cards.length,
		helpsCount: cards.filter((card) => card.helps).length,
		hurtsCount: cards.filter((card) => !card.helps).length,
		cards: grouped,
		stillInPlayFor,
		emptySlots
	};
}
var GROUP_TITLES = {
	intoPlay: "Into play",
	encounterDeck: "Encounter deck",
	eachPlayersDeck: "Each player's deck",
	upgrades: "Upgrades"
};
var GROUP_SUBTITLES = {
	intoPlay: "Put into play at setup.",
	encounterDeck: "Shuffled in.",
	eachPlayersDeck: "One copy per hero.",
	upgrades: "Attached at setup."
};
var GROUP_ORDER = [
	"intoPlay",
	"encounterDeck",
	"eachPlayersDeck",
	"upgrades"
];
var badgeLabelFor = (kind, helps) => {
	if (kind === "intoPlay" || kind === "encounterDeck") return helps ? "ALLY" : "ENEMY";
	return helps ? "HELPS" : "AGAINST";
};
/**
* Not-grouped (an ordinary issue): every pooled card *this node's own* setup/composition actually reads back
* (`nodeReadsField`) and that is currently resolved true — a field this run never reached, or one true but not read
* by this issue, produces no row. Null when there's nothing to show (issue #1, before anything has ever entered the
* pool).
*
* `grouped` (the box's finale) instead recaps the *whole* pool regardless of what this last node's own setup reads
* — the finale's own framing is "everything we carried, all at once" (`26-…-briefing-finale-pool.png`), not "what
* changes in this specific game" (MC21's own finale composes only Odin; Cosmo/Security Breach/Black Swan were
* already resolved back in issue #3 and have nothing left to do). Pass `true` for the box's own finale node
* (`docs/campaign-client-per-box.md` never keys this by `campaignId`; a caller decides "is this the last node" the
* same way `campaign-run-model.ts`'s own callers do) to get the finale's "one section per destination" layout.
*/
function campaignBriefingPool(record, definition, node, cardTypeOf, grouped = false, copy, firstPlayerName) {
	const fields = grouped ? poolFieldsOf(definition) : poolFieldsOf(definition).filter((field) => nodeReadsField(definition, node, field));
	const isSet = (fieldId) => {
		const value = record.shared[fieldId];
		return value?.kind === "flag" && value.value === true;
	};
	const rows = [];
	for (const field of fields) {
		if (!isSet(field.fieldId)) continue;
		const destinationEntry = firstDestinationInstructionOf(definition, field);
		if (!destinationEntry) continue;
		const fieldCopy = copy?.[field.fieldId];
		const generatedDestination = destinationTextOf(destinationEntry.instruction.text);
		const destination = fieldCopy ? withFirstPlayer(fieldCopy.destination, firstPlayerName) : generatedDestination;
		const meta = cardTypeOf?.(field.name);
		const helps = helpsOf(field.name, cardTypeOf);
		const destinationKind = destinationKindOf(generatedDestination, meta);
		rows.push({
			fieldId: field.fieldId,
			name: field.name,
			helps,
			destination,
			destinationKind,
			badgeLabel: badgeLabelFor(destinationKind, helps)
		});
	}
	if (rows.length === 0) return null;
	if (!grouped) return {
		rows,
		groups: null
	};
	return {
		rows,
		groups: GROUP_ORDER.map((kind) => ({
			kind,
			subtitle: GROUP_SUBTITLES[kind],
			title: GROUP_TITLES[kind],
			rows: rows.filter((row) => row.destinationKind === kind)
		})).filter((group) => group.rows.length > 0)
	};
}
// src/view/campaign-option-labels.ts
var titleCase = (word) => word.charAt(0).toUpperCase() + word.slice(1);
/** A log id read as words: "brawler" -> "Brawler", "role-upgrade" -> "Role upgrade". */
var idWords = (id) => `${titleCase(id).replace(/[-_]/g, " ")}`;
function aspectOf(card) {
	const aspect = card.aspect;
	if (!aspect || aspect === "none") return null;
	return aspect.startsWith("hero:") ? "Signature" : aspectName(aspect);
}
function optionLabelsOf(options, cardOf, packNameOf = (code) => code, titleOf = () => void 0) {
	const nameOf = (id) => cardOf(id)?.name ?? titleOf(id) ?? id;
	const groups = /* @__PURE__ */ new Map();
	for (const id of options) groups.set(nameOf(id), [...groups.get(nameOf(id)) ?? [], id]);
	const labels = /* @__PURE__ */ new Map();
	for (const id of options) {
		const group = groups.get(nameOf(id));
		const card = cardOf(id);
		if (!card || group.length < 2) {
			labels.set(id, nameOf(id));
			continue;
		}
		const aspects = group.map((other) => aspectOf(cardOf(other)));
		const aspect = aspectOf(card);
		const suffix = aspect !== null && new Set(aspects).size === group.length ? aspect : packNameOf(card.setCode);
		labels.set(id, `${nameOf(id)} · ${suffix}`);
	}
	return labels;
}
/** The scheme prompt's option labels: the row title, then the environment it earns ("Mission Prep → Mission Prepped"). */
function sideSchemeOptionLabels(rows) {
	return new Map(rows.map((row) => [row.name, row.environment ? `${row.name} → ${row.environment.name}` : row.name]));
}
// src/view/campaign-hidden-evidence-model.ts
/**
* The one hidden field this build supports showing an envelope for — null when the box declares no field that is
* actually *this* module's envelope. A `hidden` field alone is not enough: MC27 p. 22's `reputationBefore` is a
* plain hidden number (the reputation-crossing predicate's own working baseline), and its `communityServiceDealt`
* (p. 9) is a hidden `cardRef` too, but only as an internal scratch slot carrying one between-games random draw
* to the in-game effect that shuffles it in — overwritten every scenario, never a pile the players are meant to
* see "how many cards are sealed" for. Neither prints an envelope on the box the way MC50 p. 5 does.
*
* The signal this module actually needs is the **reveal pairing** its own class doc comment is built around: a
* genuine envelope is a hidden `cardList`/`cardRef` field with a paired `<id>Revealed` field *declared* alongside
* it (`sealedEvidence`/`sealedEvidenceRevealed` in the synthetic fixture — whether that reveal field is itself
* correctly non-hidden is `hiddenEvidenceEnvelope`'s own concern below, not this lookup's) — the whole point of an
* envelope is that it *stays* sealed across scenarios until some later instruction reveals it, which is exactly
* what that pairing exists to express. A hidden field with no such pairing declared at all is just an
* implementation detail of the between-games step list, not a player-facing mystery, and gets no banner at all.
*/
function hiddenFieldOf(definition) {
	return definition.logFields.find((field) => field.hidden && (field.type.kind === "cardList" || field.type.kind === "cardRef") && definition.logFields.some((candidate) => candidate.id === `${field.id}Revealed`)) ?? null;
}
/** Card ids out of a `LogValue`, for the field shapes MC50's envelope could plausibly use (`cardList`/`cardRef`). Every other shape has no cards to count, so it reads as empty rather than guessed. */
function cardIdsOf$1(value) {
	if (!value || typeof value !== "object") return [];
	const v = value;
	if (v.kind === "cardList" && Array.isArray(v.cardIds)) return v.cardIds;
	if (v.kind === "cardRef" && v.cardId) return [v.cardId];
	return [];
}
/** Null when the box declares no hidden field. Shown on both the Dossier overview and the Briefing screen (docs/campaign-mode-design.md Q4). */
function hiddenEvidenceEnvelope(record, definition, cardName) {
	const field = hiddenFieldOf(definition);
	if (!field) return null;
	const cardIds = cardIdsOf$1(record.hidden[field.id]);
	const revealField = definition.logFields.find((f) => f.id === `${field.id}Revealed` && !f.hidden);
	const revealValue = revealField ? record.shared[revealField.id] : void 0;
	const isRevealed = !!revealValue && "kind" in revealValue && revealValue.kind === "flag" && revealValue.value === true;
	return {
		label: field.label,
		citation: field.citation,
		cardCount: cardIds.length,
		revealedCards: isRevealed ? cardIds.map((id) => cardName(id)) : null
	};
}
// src/view/campaign-side-scheme-model.ts
var constantId = (value) => value.kind === "const" && typeof value.value === "string" ? value.value : null;
function eachOp(ops, visit) {
	const walk = (list, guard) => {
		for (const op of list) {
			visit(op, guard);
			if (op.kind === "forEachSeat") walk(op.ops, guard);
			if (op.kind === "if") {
				walk(op.then, op.when);
				if (op.else) walk(op.else, null);
			}
		}
	};
	walk(ops, null);
}
/** The row title a guard picks out (`fieldContains(<field>, <title>)`, alone or inside an `and`), or null. */
function guardTitle(guard) {
	if (!guard) return null;
	if (guard.kind === "fieldContains") return guard.value;
	if (guard.kind === "and") for (const part of guard.of) {
		const found = guardTitle(part);
		if (found) return found;
	}
	return null;
}
var stepOps = (instruction) => instruction.step.kind === "betweenGames" ? instruction.step.ops : [];
var nodeInstructions = (node) => [
	...node.composition ?? [],
	...node.setup,
	...node.victory,
	...node.defeat ?? []
];
/** The side-scheme choice a definition prints, or null. Pure over the definition. */
function sideSchemeSpecOf(definition) {
	const points = [];
	let strikeField = null;
	for (const node of definition.graph.nodes) for (const instruction of [...node.composition ?? [], ...node.setup]) {
		const ops = stepOps(instruction);
		eachOp(ops, (op) => {
			if (op.kind !== "choose" || op.from.kind !== "fieldOptions" || !op.from.unstruckOnly || !op.repeatOnRetry) return;
			const field = definition.logFields.find((candidate) => candidate.id === op.from.field);
			if (field?.type.kind !== "strikeList") return;
			strikeField ??= field.id;
			if (field.id !== strikeField) return;
			let pickField = null;
			eachOp(ops, (inner) => {
				if (inner.kind === "setField" && inner.value.kind === "choice" && inner.value.slot === op.slot) pickField = inner.field;
			});
			points.push({
				node,
				instruction,
				slot: op.slot,
				pickField
			});
		});
	}
	if (!strikeField || points.length === 0) return null;
	const strikeDef = definition.logFields.find((candidate) => candidate.id === strikeField);
	const options = strikeDef.type.kind === "strikeList" ? strikeDef.type.options : [];
	const cards = new Map(options.map((name) => [name, {}]));
	for (const node of definition.graph.nodes) for (const instruction of nodeInstructions(node)) eachOp(stepOps(instruction), (op, guard) => {
		const title = guardTitle(guard);
		const entry = title ? cards.get(title) : void 0;
		if (!entry) return;
		if (op.kind === "setAsideCards" && entry.scheme === void 0) {
			const id = op.cards.length > 0 ? constantId(op.cards[0]) : null;
			if (id) entry.scheme = id;
		} else if (op.kind === "appendToList" && entry.encounterCard === void 0) {
			const id = constantId(op.value);
			if (id) entry.encounterCard = id;
		} else if (op.kind === "removeFromCampaign" && entry.environment === void 0) {
			const id = op.cards.length > 1 ? constantId(op.cards[1]) : null;
			if (id) entry.environment = id;
		}
	});
	return {
		strikeField,
		options,
		points,
		cards
	};
}
var refOf = (cardId, cardName) => cardId ? {
	cardId,
	name: cardName(cardId)
} : null;
function rowsOf(spec, cardName) {
	return spec.options.map((name) => {
		const ids = spec.cards.get(name) ?? {};
		return {
			name,
			scheme: refOf(ids.scheme, cardName) ?? {
				cardId: "",
				name
			},
			environment: refOf(ids.environment, cardName),
			encounterCard: refOf(ids.encounterCard, cardName)
		};
	});
}
var struckOf = (shared, field) => {
	const value = shared[field];
	return value?.kind === "strikeList" ? value.struck : [];
};
var cardIdsOf = (value) => value?.kind === "cardList" ? value.cardIds : [];
/** Every log field an effect tree reads, and whether it deals a card facedown (the structural walk the Briefing uses). */
function readsOf(effects, fields = /* @__PURE__ */ new Set(), found = { facedownDeal: false }) {
	if (Array.isArray(effects)) for (const item of effects) readsOf(item, fields, found);
	else if (effects !== null && typeof effects === "object") {
		const record = effects;
		if (record.kind === "campaignLog" && typeof record.field === "string") fields.add(record.field);
		if (record.kind === "dealAsEncounterCard") found.facedownDeal = true;
		for (const value of Object.values(record)) readsOf(value, fields, found);
	}
	return {
		fields,
		...found
	};
}
/** Plain words for what a carried-in field does here (a few words each), keyed by field id like the Briefing's other tables. */
var CARRY_IN_WORDS = {
	maraudersDefeated: {
		title: (_n, names) => `Marauders out: ${names}`,
		detail: "Removed from the game first."
	},
	morlocksSaved: {
		title: (n) => `Morlocks saved: ${n}`,
		detail: "Each lets a player search their deck."
	},
	environmentsEarned: {
		title: (n) => `Environments earned: ${n}`,
		detail: "Each is put into play."
	},
	encounterCards: {
		title: (n) => `Encounter cards added: ${n}`,
		detail: "All shuffled into the deck."
	},
	hopeDamage3: {
		title: (n) => `Hope Summers: ${n} damage`,
		detail: "Place it on her, or as threat."
	},
	hopeDamage4: {
		title: (n) => `Hope Summers: ${n} damage`,
		detail: "Place it on her, or as threat."
	}
};
/** An in-game instruction that deals cards facedown, by id: its plain words (title and a few-word detail). */
var FACEDOWN_DEAL_WORDS = { "mc40.s3.setup.black-tom": {
	title: "Black Tom deal",
	detail: "Tom or a Willow, facedown, one each."
} };
function carryInsOf(definition, spec, node, shared, cardName) {
	const own = /* @__PURE__ */ new Set([spec.strikeField, ...spec.points.flatMap((point) => point.pickField ? [point.pickField] : [])]);
	const rows = [];
	const seen = /* @__PURE__ */ new Set();
	const labelOf = (id) => definition.logFields.find((field) => field.id === id)?.label ?? id;
	for (const instruction of [...node.composition ?? [], ...node.setup]) {
		if (instruction.step.kind !== "inGame") continue;
		const read = readsOf(instruction.step.effects);
		if (read.facedownDeal) {
			const words = FACEDOWN_DEAL_WORDS[instruction.id];
			rows.push({
				key: `deal:${instruction.id}`,
				title: words?.title ?? "Facedown encounter cards",
				detail: words?.detail ?? "One dealt to each player.",
				cards: []
			});
		}
		for (const field of read.fields) {
			if (own.has(field) || seen.has(field)) continue;
			seen.add(field);
			const value = shared[field];
			const words = CARRY_IN_WORDS[field];
			if (value?.kind === "number") {
				if (value.value === 0) continue;
				rows.push({
					key: `field:${field}`,
					title: words ? words.title(value.value, "") : `${labelOf(field)}: ${value.value}`,
					detail: words?.detail ?? "",
					cards: []
				});
			} else if (value?.kind === "cardList") {
				if (value.cardIds.length === 0) continue;
				const cards = value.cardIds.map((cardId) => ({
					cardId,
					name: cardName(cardId)
				}));
				const names = [...new Set(cards.map((card) => card.name))].join(", ");
				rows.push({
					key: `field:${field}`,
					title: words ? words.title(value.cardIds.length, names) : `${labelOf(field)}: ${value.cardIds.length}`,
					detail: words?.detail ?? "",
					cards
				});
			}
		}
	}
	return rows;
}
/** The scheme choice of the node a briefing is for, with what carries in from the log. Null for a box without one. */
function sideSchemeBriefingOf(input) {
	const { definition, record, pending, cardName } = input;
	const spec = sideSchemeSpecOf(definition);
	if (!spec) return null;
	const attempt = record.attempt;
	const nodeId = input.nodeId ?? attempt?.nodeId ?? record.position.nextNodeId ?? "";
	const point = spec.points.find((candidate) => candidate.node.id === nodeId);
	if (!point) return null;
	const rows = rowsOf(spec, cardName);
	const rowByName = new Map(rows.map((row) => [row.name, row]));
	const baseline = attempt && attempt.nodeId === nodeId ? attempt.logBefore.shared : record.shared;
	const struck = new Set(struckOf(baseline, spec.strikeField));
	const unstruck = rows.filter((row) => !struck.has(row.name));
	const made = (attempt?.nodeId === nodeId ? attempt.steps.flatMap((step) => step.choices) : []).find((choice) => choice.slot === point.slot);
	const pickedName = made?.picked[0];
	const chosen = pickedName ? rowByName.get(pickedName) ?? null : null;
	const repeated = made?.repeated === true;
	const offered = repeated ? [] : pending?.slot === point.slot ? pending.options.flatMap((name) => rowByName.get(name) ?? []) : unstruck;
	return {
		nodeId,
		scenarioNumber: definition.graph.nodes.findIndex((node) => node.id === nodeId) + 1,
		instructionId: point.instruction.id,
		text: point.instruction.text,
		citation: point.instruction.citation,
		offered,
		chosen,
		repeated,
		requiredSetIds: (point.node.requiredModularSetIds ?? []).map((id) => id),
		carryIns: carryInsOf(definition, spec, point.node, record.shared, cardName)
	};
}
var TALLIES = [
	{
		field: "maraudersDefeated",
		label: "Marauders defeated"
	},
	{
		field: "morlocksSaved",
		label: "Morlocks saved"
	},
	{
		field: "environmentsEarned",
		label: "Environments earned"
	},
	{
		field: "encounterCards",
		label: "Encounter cards added"
	},
	{
		field: "hopeDamage3",
		label: "Hope's damage after #3"
	},
	{
		field: "hopeDamage4",
		label: "Hope's damage after #4"
	}
];
/** The six-row table and the log's other tallies for the Dossier, or null for a box without the choice. */
function sideSchemeTableOf(record, definition, cardName = (id) => id) {
	const spec = sideSchemeSpecOf(definition);
	if (!spec) return null;
	const rows = rowsOf(spec, cardName);
	const struck = new Set(struckOf(record.shared, spec.strikeField));
	const removed = new Set(record.removedFromCampaign.map((face) => face.cardId));
	const earned = new Set(cardIdsOf(record.shared["environmentsEarned"]).map((id) => id));
	const added = new Set(cardIdsOf(record.shared["encounterCards"]).map((id) => id));
	const scenarioOf = (name) => {
		for (const point of spec.points) {
			const value = point.pickField ? record.shared[point.pickField] : void 0;
			if (value?.kind === "choice" && value.option === name) return definition.graph.nodes.findIndex((node) => node.id === point.node.id) + 1;
		}
		return null;
	};
	const tableRows = rows.map((row) => {
		const isRemoved = removed.has(row.scheme.cardId);
		const isEarned = row.environment !== null && earned.has(row.environment.cardId);
		const state = isRemoved ? "removed" : isEarned ? "earned" : struck.has(row.name) ? "chosen" : "open";
		return {
			...row,
			state,
			struck: isRemoved,
			scenarioNumber: scenarioOf(row.name),
			encounterAdded: row.encounterCard !== null && added.has(row.encounterCard.cardId)
		};
	});
	const tallies = [];
	for (const { field, label } of TALLIES) {
		const def = definition.logFields.find((candidate) => candidate.id === field);
		if (!def) continue;
		const value = record.shared[field];
		if (value?.kind === "number") {
			const max = def.type.kind === "number" ? def.type.max : void 0;
			tallies.push({
				key: field,
				label,
				value: max === void 0 ? String(value.value) : `${value.value} of ${max}`,
				cards: []
			});
		} else if (value?.kind === "cardList" || value === void 0) {
			const ids = cardIdsOf(value);
			const cards = ids.map((cardId) => ({
				cardId,
				name: cardName(cardId)
			}));
			tallies.push({
				key: field,
				label,
				value: field === "maraudersDefeated" ? ids.length === 0 ? "—" : [...new Set(cards.map((card) => card.name))].join(", ") : field === "environmentsEarned" ? `${ids.length} of ${rows.length}` : String(ids.length),
				cards
			});
		}
	}
	const strikeDef = definition.logFields.find((candidate) => candidate.id === spec.strikeField);
	return {
		label: strikeDef.label,
		citation: strikeDef.citation,
		rows: tableRows,
		tallies
	};
}
export { optionLabelsOf as a, campaignDossierPool as c, idWords as i, isPoolDestinationText as l, sideSchemeTableOf as n, sideSchemeOptionLabels as o, hiddenEvidenceEnvelope as r, campaignBriefingPool as s, sideSchemeBriefingOf as t, poolFieldsOf as u };
