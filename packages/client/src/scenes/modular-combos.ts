/**
 * Set up the table's saved modular set combinations (#1383): Save names the sets chosen now and keeps them; Load lists
 * the saved ones to load or delete. Modeled on the online name prompt (`scenes/online-name.ts`): one element,
 * `mc-modular-combos-dialog` (`views/table-setup/`), mounted as an overlay by `OverlayScene`; the screen underneath takes
 * no input while it is up. The saving and the loading themselves are the caller's (`onSave`, `onLoad`); this keeps the
 * typed name and the list's Delete question.
 */
import "@mc/ui";
import "../views/table-setup/mc-modular-combos-dialog/mc-modular-combos-dialog.js";
import { collectStops } from "../dom/element-stops.js";
import { t, tPlural } from "../i18n/translate.js";
import { deleteModularCombo, savedModularCombos, type ModularComboSave } from "../platform/modular-combos.js";
import {
  cleanModularComboName,
  comboSetNameOf,
  MODULAR_COMBO_NAME_MAX,
  MODULAR_COMBOS_MAX,
  modularComboNamed,
  type ModularCombo,
} from "../view/modular-combos.js";
import { rowKey } from "../views/table-setup/mc-modular-combos-dialog/McModularCombosDialog.js";
import type { ModularCombosEventDetail } from "../views/table-setup/mc-modular-combos-dialog/mc-modular-combos-dialog.types.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export type ModularCombosData =
  | {
      readonly mode: "save";
      /** The name offered (the sets' names joined). */
      readonly name: string;
      /** The sets being saved, by name, for the explanation. */
      readonly setNames: readonly string[];
      /** Saves under the cleaned name. */
      readonly onSave: (name: string) => ModularComboSave;
    }
  | {
      readonly mode: "load";
      /** Each set's name now, by id (a set that is gone falls back to the name it was saved with). */
      readonly nameOf: (setId: string) => string | null;
      readonly onLoad: (combo: ModularCombo) => void;
    };

/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

/** "3 sets · Bomb Scare, Masters of Evil, Legions of Hydra". */
export function comboMetaOf(combo: ModularCombo, nameOf: (setId: string) => string | null): string {
  const names = combo.setIds.map((id) => comboSetNameOf(combo, id, nameOf));
  return `${tPlural("tableSetup.sets", combo.setIds.length)} · ${names.join(", ")}`;
}

export class ModularCombosOverlay extends OverlayScene<"mc-modular-combos-dialog"> {
  #data: ModularCombosData | null = null;
  #value = "";
  #problem: string | null = null;
  #confirming: string | null = null;
  /** The name Save was pressed on once while another combination already had it: a second press replaces that one. */
  #replacing: string | null = null;
  #done = false;

  constructor() {
    super(SCENES.modularCombos);
  }

  init(data: ModularCombosData): void {
    this.#data = data;
    this.#value = data.mode === "save" ? data.name : "";
    this.#problem = null;
    this.#confirming = null;
    this.#replacing = null;
    this.#done = false;
  }

  create(): void {
    const save = this.#data?.mode === "save";
    const { element } = this.openOverlay({
      tag: "mc-modular-combos-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      ...(save ? { field: () => this.#field() } : {}),
      route: { onCancel: () => this.#cancel(), primary: () => (save ? "save" : null) },
    })!;
    element.addEventListener("mc-modular-combos", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    this.#draw();
  }

  #field(): { blurInput(): void; focusInput(): void } | null {
    const element = this.overlay?.element;
    const found = element ? collectStops(element).find((stop) => stop.key === "field")?.element : undefined;
    return (found as { blurInput(): void; focusInput(): void } | undefined) ?? null;
  }

  #heard(detail: ModularCombosEventDetail): void {
    switch (detail.type) {
      case "input":
        this.#value = detail.text;
        this.#replacing = null;
        return;
      case "save":
        return this.#save();
      case "load":
        return this.#load(detail.id);
      case "delete":
        this.#confirming = detail.id;
        this.#problem = null;
        return this.#draw();
      case "keep":
        this.#confirming = null;
        this.#problem = null;
        return this.#draw();
      case "confirm":
        return this.#delete(detail.id);
      case "cancel":
        return this.#cancel();
    }
  }

  /** Delete, once asked: a list that could not be written keeps the row asking, so Delete can be pressed again. */
  #delete(id: string): void {
    if (deleteModularCombo(id)) {
      this.#confirming = null;
      this.#problem = null;
    } else {
      this.#confirming = id;
      this.#problem = t("tableSetup.comboDeleteFailed");
    }
    this.#draw();
  }

  #cancel(): void {
    if (this.#done) return;
    this.#done = true;
    this.scene.stop();
  }

  #save(): void {
    const data = this.#data;
    if (this.#done || data?.mode !== "save") return;
    const name = cleanModularComboName(this.#value);
    if (name === "") {
      this.#problem = t("tableSetup.comboNameEmpty");
      return this.#draw();
    }
    const taken = modularComboNamed(savedModularCombos(), name);
    if (taken && this.#replacing?.toLocaleLowerCase() !== name.toLocaleLowerCase()) {
      this.#replacing = name;
      this.#problem = t("tableSetup.comboReplaceAsk", { name: taken.name });
      return this.#draw();
    }
    const result = data.onSave(name);
    if (result !== "saved") {
      this.#problem =
        result === "full"
          ? t("tableSetup.comboFull", { max: MODULAR_COMBOS_MAX })
          : result === "empty"
            ? t("tableSetup.comboNameEmpty")
            : t("tableSetup.comboSaveFailed");
      return this.#draw();
    }
    this.#done = true;
    this.scene.stop();
  }

  #load(id: string): void {
    const data = this.#data;
    if (this.#done || data?.mode !== "load") return;
    const combo = savedModularCombos().find((c) => c.id === id);
    if (!combo) return this.#draw();
    this.#done = true;
    this.scene.stop();
    data.onLoad(combo);
  }

  #draw(): void {
    const glyphs = this.glyphs;
    const data = this.#data;
    if (!glyphs || !data) return;
    glyphs.reset();
    const combos = data.mode === "load" ? savedModularCombos() : [];
    const rows = combos.map((combo) => ({
      id: combo.id,
      name: combo.name,
      meta: comboMetaOf(combo, data.mode === "load" ? data.nameOf : () => null),
      confirming: combo.id === this.#confirming,
    }));
    const order =
      data.mode === "save"
        ? ["field", "cancel", "save"]
        : [
            ...rows.flatMap((row) =>
              row.confirming
                ? [rowKey("confirm", row.id), rowKey("keep", row.id)]
                : [rowKey("load", row.id), rowKey("delete", row.id)],
            ),
            "cancel",
          ];
    this.present(
      (element) => {
        element.model = {
          mode: data.mode,
          title: t(data.mode === "save" ? "tableSetup.comboSaveTitle" : "tableSetup.comboLoadTitle"),
          body:
            data.mode === "save"
              ? t("tableSetup.comboSaveBody", { sets: data.setNames.join(", ") })
              : t("tableSetup.comboLoadBody"),
          value: this.#value,
          placeholder: t("tableSetup.comboPlaceholder"),
          maxLength: MODULAR_COMBO_NAME_MAX,
          problem: this.#problem,
          rows,
          empty: t("tableSetup.comboNone"),
          saveLabel: t("tableSetup.comboSaveButton"),
          loadLabel: t("tableSetup.comboLoadButton"),
          deleteLabel: t("tableSetup.comboDelete"),
          confirmLabel: t("tableSetup.comboDeleteConfirm"),
          keepLabel: t("tableSetup.comboKeep"),
          cancelLabel: t(data.mode === "save" ? "tableSetup.comboCancel" : "tableSetup.comboClose"),
          cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
        };
        glyphs.settled();
      },
      {
        order,
        ...(data.mode === "save" ? { focus: () => this.#field() } : {}),
      },
    );
  }
}
