import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { lt } from "../../../scenes/table-setup/text/lt.js";
import { EDIT_SCENARIO_ID, summarySectionTitle } from "../../../view/civil-war-table-summary.js";
import type { HoodModularSetOption } from "../../../view/hood-modular-sets.js";
import {
  groupStartsOpen,
  modularCardLabel,
  modularGroupsOf,
  modularSectionsFor,
  requiredCardLabel,
  type ModularGroupSummary,
  type ModularSetOption,
} from "../../../view/modular-sets.js";
import { setupEvent, type SetupMode } from "../shared/setup-events.types.js";
import { setupRelay } from "../shared/setup-relay.js";
import type { SetTileEventDetail, SetTileInput } from "../../set-tile/mc-set-tile/mc-set-tile.types.js";
import type { ModularCombosInput, ModularsInput } from "./mc-setup-modulars.types.js";
import { McSetupModularsStyles } from "./mc-setup-modulars.styles.js";

/**
 * # Setup modular sets section
 * The Modular sets section: the header with its Random draw (with Random (thematic) on, both draws in a row of their own
 * under it, #1559), the picker (the scenario's required set(s), then every
 * candidate under its group's label; a Civil War build's read-only summary in its place) and The Hood's own set-aside
 * sets. Wide: a grid of set tiles. Phone: a list where each labeled group is a Show / Hide row. It draws what `input` says;
 * the tiles (`mc-set-tile`, neutral: its `mc-set-tile` event is mapped here to `modular-toggle` and `modular-cards`) and controls raise `mc-setup` events
 * `modular-random`, `modular-random-thematic`, `modular-save`, `modular-load`, `hood-toggle`, `edit-scenario`, `group-toggle`, `villain-cards`). Under the header, Save
 * and Load keep and bring back a named combination of sets (#1383), with a line saying what the last one did.
 *
 * @element mc-setup-modulars
 * @prop input - What it shows (`ModularsInput`).
 * @attr mode - wide | phone.
 * @attr onink - The ground is ink: headings are drawn in paper.
 * @fires mc-setup - `SetupEventDetail`.
 */
export class McSetupModulars extends LitElement {
  static override styles = McSetupModularsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    mode: { type: String, reflect: true },
    onink: { type: Boolean },
  };

  declare input: ModularsInput | null;
  declare mode: SetupMode;
  declare onink: boolean;

  constructor() {
    super();
    this.input = null;
    this.mode = "wide";
    this.onink = false;
    setupRelay(this);
  }

  #tileOf(input: ModularsInput, option: ModularSetOption): SetTileInput {
    const barred = option.disabledReason !== null;
    return {
      id: option.id,
      name: option.name,
      label: lt(modularCardLabel(option)),
      selected: option.selected,
      barred,
      dim: barred && !option.selected,
      ...(option.kind === "extra" || option.house ? { extra: true } : {}),
      picture: option.kind === "random" ? null : (input.pictures.get(option.id) ?? null),
    };
  }

  /** The neutral tile's `toggle` and `cards` are this screen's `modular-toggle` and `modular-cards`. */
  readonly #tileSaid = (event: CustomEvent<SetTileEventDetail>): void => {
    event.stopPropagation();
    const { type, id } = event.detail;
    this.dispatchEvent(setupEvent({ type: type === "toggle" ? "modular-toggle" : "modular-cards", id }));
  };

  #tile(input: ModularsInput, option: ModularSetOption) {
    return html`<mc-set-tile
      .tile=${this.#tileOf(input, option)}
      .mode=${this.mode}
      @mc-set-tile=${this.#tileSaid}
    ></mc-set-tile>`;
  }

  /** "CARDS ▸" on the villain's first set: every card the villain brings, its stages included, in one sheet (#1387). */
  #villainCards(label = t("tableSetup.cardsTab")) {
    return html`<mc-chip
      link
      class="tab"
      .stop=${"modular:villain-cards"}
      label=${label}
      .action=${{ type: "villain-cards" } as const}
    ></mc-chip>`;
  }

  /**
   * The same chip on a line of its own, where no one required row can carry it: a scenario with no set of its own, one
   * whose villains each bring a set (the chip says it shows them all), and a Civil War build's summary.
   */
  #looseVillainCards(input: ModularsInput) {
    const label = !input.cw && input.eachVillainHasASet ? t("tableSetup.villainsCardsTab") : undefined;
    return html`<div class="required-cards">${this.#villainCards(label)}</div>`;
  }

  /** Whether the first required row carries the villain's CARDS chip. */
  #firstCarriesCards(input: ModularsInput): boolean {
    return input.required.length > 0 && input.eachVillainHasASet !== true;
  }

  #requiredWide(input: ModularsInput) {
    const carries = this.#firstCarriesCards(input);
    return html`${input.required.map(
      (set, index) =>
        html`<div class=${carries && index === 0 ? "required tabbed" : "required"}>
          <div class="name">${set.name}</div>
          <div class="label">${lt(requiredCardLabel(input.villainName, set.cardCount))}</div>
          ${carries && index === 0 ? this.#villainCards() : nothing}
        </div>`,
    )}${carries ? nothing : this.#looseVillainCards(input)}`;
  }

  /** A phone's locked row is a checkbox, so the chip goes under it on a line of its own, never inside it. */
  #requiredPhone(input: ModularsInput) {
    const carries = this.#firstCarriesCards(input);
    return html`${input.required.map(
      (set, index) =>
        html`<mc-check-row
            locked
            name=${set.name}
            meta=${t("tableSetup.requiredBy", { villain: input.villainName })}
          ></mc-check-row>
          ${carries && index === 0 ? this.#looseVillainCards(input) : nothing}`,
    )}${carries ? nothing : this.#looseVillainCards(input)}`;
  }

  /** A Civil War build's summary lines and its "Edit scenario" control, in place of the picker. */
  #summary(input: ModularsInput, phone: boolean) {
    const cw = input.cw!;
    const edit = { type: "edit-scenario" } as const;
    const stop = `modular:${EDIT_SCENARIO_ID}`;
    const rows = cw.rows.map((row) =>
      phone
        ? html`<mc-check-row name=${row.label} meta=${row.value} locked></mc-check-row>`
        : html`<div class="info">
            <div class="name">${row.label}</div>
            <div class="label">${row.value}</div>
          </div>`,
    );
    const control = phone
      ? html`<mc-press-card .stop=${stop} .action=${edit}><div class="name">${cw.editLabel}</div></mc-press-card>`
      : html`<mc-press-card .stop=${stop} selected .action=${edit}>
          <div class="name">${cw.editLabel}</div>
        </mc-press-card>`;
    return html`<div class=${phone ? "list" : "grid"}>${rows}${control}${this.#looseVillainCards(input)}</div>`;
  }

  /** The wide picker: required tiles, then each labeled group's tiles under its label with the group's count. */
  #grid(input: ModularsInput) {
    const out: TemplateResult[] = [];
    let next = 0;
    for (const section of modularSectionsFor(input.required.length, input.options)) {
      if (section.id === "required") {
        next += section.itemCount;
        continue;
      }
      if (section.label) out.push(html`<div class="label group-label">${section.label}</div>`);
      for (const option of input.options.slice(
        next - input.required.length,
        next - input.required.length + section.itemCount,
      ))
        out.push(this.#tile(input, option));
      next += section.itemCount;
    }
    return html`<div class="grid">${this.#requiredWide(input)}${out}</div>`;
  }

  /** The phone's picker: the locked required rows, then a Show / Hide row per labeled group and its tiles while it is open. */
  #list(input: ModularsInput) {
    const groups = new Map(modularGroupsOf(input.options).map((group) => [group.id, group]));
    const open = (group: ModularGroupSummary): boolean => input.openGroups.get(group.id) ?? groupStartsOpen(group);
    const rows: TemplateResult[] = [];
    const announced = new Set<string>();
    for (const option of input.options) {
      const group = groups.get(option.groupId);
      if (group && !announced.has(group.id)) {
        announced.add(group.id);
        rows.push(this.#groupRow(group, open(group)));
      }
      if (!group || open(group)) rows.push(this.#tile(input, option));
    }
    return html`<div class="list">${this.#requiredPhone(input)}${rows}</div>`;
  }

  #groupRow(group: ModularGroupSummary, open: boolean) {
    const chosen = group.selectedCount > 0 ? t("tableSetup.chosen", { n: group.selectedCount }) : "";
    return html`<mc-press-card
      .stop=${`modulargroup:${group.id}`}
      .action=${{ type: "group-toggle", id: group.id, open: !open } as const}
    >
      <div class="group-row">
        <span class="label">${group.label} · ${tPlural("tableSetup.sets", group.count)}${chosen}</span>
        <span class="label">${t(open ? "tableSetup.hide" : "tableSetup.show")}</span>
      </div>
    </mc-press-card>`;
  }

  #hoodTile(option: HoodModularSetOption) {
    const label = option.included
      ? t("tableSetup.hoodIn", {
          label: lt(modularCardLabel({ selected: true, cardCount: option.cardCount, descriptor: option.descriptor })),
        })
      : t("tableSetup.hoodAside", { cards: tPlural("tableSetup.cardsN", option.cardCount) });
    const action = { type: "hood-toggle", id: option.id } as const;
    return this.mode === "phone"
      ? html`<mc-check-row
          .stop=${`hoodSet:${option.id}`}
          name=${option.name}
          meta=${label}
          ?checked=${option.included}
          .action=${action}
        ></mc-check-row>`
      : html`<mc-press-card
          class="hood-tile"
          .stop=${`hoodSet:${option.id}`}
          ?selected=${option.included}
          .action=${action}
        >
          <div class="name">${option.name}</div>
          <div class="label">${label}</div>
        </mc-press-card>`;
  }

  #hood(input: ModularsInput, phone: boolean) {
    if (input.hood.length === 0) return nothing;
    const included = input.hood.filter((option) => option.included).length;
    const right = phone
      ? t("tableSetup.hoodChoose")
      : t("tableSetup.hoodCount", { included, total: input.hood.length });
    return html`<div class="hood">
      <mc-section-heading label=${t("tableSetup.hoodTitle")} right=${right} ?onink=${this.onink}></mc-section-heading>
      <div class=${phone ? "list" : "grid"}>
        ${repeat(
          input.hood,
          (option) => option.id,
          (option) => this.#hoodTile(option),
        )}
      </div>
    </div>`;
  }

  /** The Random draw's chip (`modular-random`). */
  #randomChip() {
    return html`<mc-chip
      .stop=${"modular:random-draw"}
      label=${t("tableSetup.random")}
      .action=${{ type: "modular-random" } as const}
    ></mc-chip>`;
  }

  /** Save these sets / Load saved sets, and the line saying what the last save or load did. */
  #combos(combos: ModularCombosInput | null, notice: string | null) {
    if (!combos) return nothing;
    const load = combos.saved > 0 ? t("tableSetup.comboLoadChipN", { n: combos.saved }) : t("tableSetup.comboLoadChip");
    return html`<div class="combos">
        <mc-chip
          .stop=${"modular:combo-save"}
          label=${t("tableSetup.comboSaveChip")}
          ?disabled=${!combos.canSave}
          .action=${{ type: "modular-save" } as const}
        ></mc-chip>
        <mc-chip
          .stop=${"modular:combo-load"}
          label=${load}
          ?disabled=${combos.saved === 0}
          .action=${{ type: "modular-load" } as const}
        ></mc-chip>
      </div>
      ${notice ? html`<p class="notice" role="status">${notice}</p>` : nothing}`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const phone = this.mode === "phone";
    return html`
      <mc-section-heading
        label=${input.cw ? summarySectionTitle() : t("tableSetup.modular")}
        right=${input.right}
        ?onink=${this.onink}
      >
        ${input.randomSets && !input.thematicRandom ? this.#randomChip() : nothing}
      </mc-section-heading>
      ${
        // Two draws do not fit the heading's row on a phone (375 px, or the longer Spanish heading): they get a row of
        // their own under it, as Save and Load do.
        input.randomSets && input.thematicRandom
          ? html`<div class="randoms">
              ${this.#randomChip()}
              <mc-chip
                .stop=${"modular:random-thematic"}
                label=${t("tableSetup.randomThematic")}
                .action=${{ type: "modular-random-thematic" } as const}
              ></mc-chip>
            </div>`
          : nothing
      }
      ${input.cw ? nothing : this.#combos(input.combos, input.notice)}
      ${input.cw ? this.#summary(input, phone) : phone ? this.#list(input) : this.#grid(input)}
      ${this.#hood(input, phone)}
    `;
  }
}
