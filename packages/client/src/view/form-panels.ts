/**
 * What the yellow box shows of each form a hero may change to ("Which form?"): its name, its printed stats and hand
 * size, and the face its picture comes from. Read from the identity card, so a community pack's hero has them too.
 */
import type { StatStar } from "@mc/content";
import { cardOf, heroFacesOf, type GameState } from "@mc/engine";
import { artFor, printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import { traitWord } from "./ability-refusal.js";
import { localizedFaceOf } from "./card-text.js";
import type { FormSource } from "./change-form-choice.js";
import { ownTraitOf } from "./hero-names.js";

/** How big the form is drawn beside the others: a printed TINY one smaller, a GIANT one larger. */
export type FormSize = "tiny" | "plain" | "giant";

export interface FormStat {
  readonly stat: "thw" | "atk" | "def" | "rec";
  readonly value: number;
  /** The printed star beside it. */
  readonly star: boolean;
}

export interface FormPanel {
  readonly source: FormSource;
  readonly cardId: string;
  readonly face: CardFace;
  readonly name: string;
  readonly size: FormSize;
  readonly stats: readonly FormStat[];
  readonly handSize: number;
  /** No other face of the card has its picture. A pack has one for all of a hero's hero forms. */
  readonly ownPicture: boolean;
}

const sizeOf = (traits: readonly string[]): FormSize =>
  traits.includes("GIANT") ? "giant" : traits.includes("TINY") ? "tiny" : "plain";

/** Small to large, so the largest stands last; the way back to alter-ego comes before a hero form of its own size. */
const orderOf = ({ size, face }: FormPanel): number =>
  size === "tiny" ? 0 : size === "giant" ? 3 : face.kind === "alterEgo" ? 1 : 2;

/** The forms offered, smallest first, or null when one is not a face of the player's identity card. */
export function formPanels(
  state: GameState,
  sources: readonly FormSource[],
  lang: CardLanguage = BASE_CARD_LANGUAGE,
): readonly FormPanel[] | null {
  const panels: FormPanel[] = [];
  for (const source of sources) {
    const { action, example } = source.entry;
    if (action.kind !== "changeForm" || action.to === undefined) return null;
    const player = state.players.find((seat) => seat.playerId === example.playerId);
    const card = player ? cardOf(state, player.identity.instanceId) : undefined;
    if (card?.type !== "hero_identity") return null;
    // The identity printing the seat plays, as `faceOf` has it (#1186): its two first faces have their own pictures.
    const printing = player?.identityPrinting ? { printing: player.identityPrinting as string } : {};
    const faceAt = (index: number): CardFace =>
      index === 0 ? { kind: "hero", ...printing } : { kind: "heroForm", index };
    const everyFace: readonly CardFace[] = [
      { kind: "alterEgo", ...printing },
      ...heroFacesOf(card).map((_, index) => faceAt(index)),
    ];
    const ownPicture = (face: CardFace): boolean => {
      const picture = artFor(card, face)?.key;
      return !picture || everyFace.filter((each) => artFor(card, each)?.key === picture).length === 1;
    };
    const stars = (printed: { readonly statStars?: readonly StatStar[] }, stat: FormStat["stat"]): boolean =>
      printed.statStars?.includes(stat) ?? false;
    const nameOf = (face: CardFace, name: string): string => {
      const code = printedFaceCodeOf(card, face);
      return (code && localizedFaceOf(code, lang)?.n) || name;
    };
    if (action.to === "alterEgo") {
      const printed = card.alterEgo;
      const face: CardFace = { kind: "alterEgo", ...printing };
      panels.push({
        source,
        cardId: card.id,
        face,
        name: nameOf(face, printed.faceName),
        size: sizeOf(printed.traits),
        stats: [{ stat: "rec", value: printed.rec, star: stars(printed, "rec") }],
        handSize: printed.handSize,
        ownPicture: ownPicture(face),
      });
      continue;
    }
    const index = action.to.heroForm;
    const faces = heroFacesOf(card);
    const printed = faces[index];
    if (!printed) return null;
    const face = faceAt(index);
    // Ant-Man's Tiny and Giant faces print one name: the trait only one of them has tells them apart.
    const sharing = faces.filter((other) => other !== printed && other.faceName === printed.faceName);
    const own = sharing.length > 0 ? ownTraitOf(printed, sharing) : undefined;
    panels.push({
      source,
      cardId: card.id,
      face,
      name: own ? traitWord(own, lang) : nameOf(face, printed.faceName),
      size: sizeOf(printed.traits),
      stats: (["thw", "atk", "def"] as const).map((stat) => ({
        stat,
        value: printed[stat],
        star: stars(printed, stat),
      })),
      handSize: printed.handSize,
      ownPicture: ownPicture(face),
    });
  }
  return panels.sort((a, b) => orderOf(a) - orderOf(b));
}
