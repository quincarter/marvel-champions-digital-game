/**
 * The card face the page draws, from the view model: the words under their translated labels. The picture is the scene's
 * (`art.ts`); this only says whether there is one (`artMissing`) and how tall its box is (`artAspect`).
 */
import type { ResourceIconType } from "@mc/content";
import { t } from "../../i18n/translate.js";
import { statLineOf } from "../../view/inspect-model.js";
import type { InspectModel } from "../../view/inspect-model.js";
import type { InspectCardInput } from "../../components/inspect/shared/inspect.types.js";

/** "energy" to "E", the letter drawn inside a resource pip so its type is never colour-only. */
function resourcePipGlyph(icon: ResourceIconType): string {
  switch (icon) {
    case "physical":
      return "P";
    case "mental":
      return "M";
    case "energy":
      return "E";
    case "wild":
      return "W";
  }
}

/** "generates 2 energy when spent": the pips grouped by type, so two energy pips read as "2 energy" rather than "energy, energy". */
export function resourcePipLabel(model: InspectModel): string {
  const counts = new Map<ResourceIconType, number>();
  for (const icon of model.resourceIcons) counts.set(icon, (counts.get(icon) ?? 0) + 1);
  const list = [...counts.entries()].map(([type, count]) => `${count} ${t(`deckBuilder.icon.${type}`).toLowerCase()}`);
  return t("inspect.pips", { list: list.join(", ") });
}

export interface CardFaceOptions {
  /** Whether the scene has a scan to draw; false says "no scan" (or "facedown") in its place. */
  readonly hasArt: boolean;
  readonly artAspect: number;
  readonly largeText: boolean;
}

export function cardFaceOf(model: InspectModel, options: CardFaceOptions): InspectCardInput {
  const perPlayer = model.perPlayerCost;
  return {
    name: model.name,
    typeLine: model.typeLine,
    cost:
      model.cost === null
        ? null
        : {
            value: String(model.cost),
            caption: perPlayer ? t("inspect.perPlayerCaption", { rate: perPlayer.rate }) : null,
          },
    stats: model.stats.length > 0 ? statLineOf(model.stats) : null,
    rulesText: model.rulesText,
    printed: model.printedText ? { label: t("inspect.printedText"), text: model.printedText } : null,
    flavor: model.flavor,
    pips:
      model.resourceIcons.length > 0
        ? { icons: model.resourceIcons.map(resourcePipGlyph), label: resourcePipLabel(model) }
        : null,
    footerLeft: model.footerLeft,
    footerRight: model.footerRight,
    artMissing: options.hasArt ? null : model.hidden ? t("inspect.facedown") : t("inspect.noScan"),
    artAspect: options.artAspect,
    largeText: options.largeText,
  };
}
