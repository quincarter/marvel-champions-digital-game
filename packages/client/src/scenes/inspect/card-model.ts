/**
 * The card face the page draws, from the view model: the words under their translated labels, the scan the scene hands
 * over (`picture`), or what to say in its place (`artMissing`), and how tall its box is (`artAspect`).
 */
import type { ResourceIconType } from "@mc/content";
import type { PictureSource } from "@mc/ui";
import { t } from "../../i18n/translate.js";
import { resourceGlyph } from "../../view/resource-glyphs.js";
import { statLineOf } from "../../view/inspect-model.js";
import type { InspectModel } from "../../view/inspect-model.js";
import type { InspectCardInput } from "../../components/inspect/shared/inspect.types.js";

/** "Pays 2 energy when you spend it.": the pips grouped by type, so two energy pips read as "2 energy" rather than "energy, energy". */
export function resourcePipLabel(model: InspectModel): string {
  const counts = new Map<ResourceIconType, number>();
  for (const icon of model.resourceIcons) counts.set(icon, (counts.get(icon) ?? 0) + 1);
  const list = [...counts.entries()].map(([type, count]) => `${count} ${t(`deckBuilder.icon.${type}`).toLowerCase()}`);
  return t("inspect.pays", { list: list.join(", ") });
}

/** Whether two wordings read the same: letter case, line breaks and the shape of the quote marks aside. */
function sameWords(a: string, b: string): boolean {
  const plain = (text: string): string =>
    text
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  return plain(a) === plain(b);
}

export interface CardFaceOptions {
  /** The scan to draw, once the scene has it; null says "no scan" (or "facedown") in its place. */
  readonly picture: PictureSource | null;
  readonly artAspect: number;
  readonly largeText: boolean;
  /** The set's words for this card: its pack's name, and its hero's for a hero's own card. Absent with none known. */
  readonly setName?: { readonly pack: string; readonly hero: string | null };
}

/** "Core Set, Spider-Man, #5, 3 in the set, Unique"; the model's own two halves when no pack name is known. */
function setLine(model: InspectModel, setName: CardFaceOptions["setName"]): string {
  const set = model.set;
  if (!set || !setName) return [model.footerLeft, model.footerRight].filter(Boolean).join(" · ");
  return [
    setName.pack,
    setName.hero,
    `#${set.number}`,
    t("inspect.inSet", { count: set.copies }),
    set.unique ? t("inspect.unique") : null,
  ]
    .filter(Boolean)
    .join(", ");
}

export function cardFaceOf(model: InspectModel, options: CardFaceOptions): InspectCardInput {
  const perPlayer = model.perPlayerCost;
  return {
    name: model.name,
    // The traits have a line of their own, so the type line says the type and aspect.
    typeLine: model.typeWord ?? model.typeLine,
    cost:
      model.cost === null
        ? null
        : {
            value: String(model.cost),
            caption: perPlayer ? t("inspect.perPlayerCaption", { rate: perPlayer.rate }) : null,
          },
    stats: model.stats.length > 0 ? statLineOf(model.stats) : null,
    houseRule: model.balancedNote ?? null,
    // A V2-style scan's wording (issue #1539), with the text the game plays under it where the two read differently.
    rulesText: model.scanText ?? model.rulesText,
    printed:
      model.scanText !== undefined
        ? // The superseded printing is on neither the scan nor the table, so a V2 scan never shows it.
          sameWords(model.scanText, model.rulesText)
          ? null
          : { label: t("inspect.originalText"), text: model.rulesText }
        : model.printedText
          ? { label: t("inspect.printedText"), text: model.printedText }
          : null,
    flavor: model.flavor,
    pips:
      model.resourceIcons.length > 0
        ? {
            icons: model.resourceIcons.map((icon) => resourceGlyph(icon)),
            types: model.resourceIcons,
            label: resourcePipLabel(model),
          }
        : null,
    footer: setLine(model, options.setName),
    picture: options.picture,
    artMissing: options.picture ? null : model.hidden ? t("inspect.facedown") : t("inspect.noScan"),
    artAspect: options.artAspect,
    largeText: options.largeText,
  };
}
