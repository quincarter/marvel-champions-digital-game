/**
 * Who a mat shows and which of the game's own pictures it prints: the character's full picture where there is one,
 * else the art window of their card's scan, else nothing (bare ground and dots).
 */

import { CARDS_BY_ID, POOL_CARDS } from "../../content/pool.js";
import { artFor, type ArtSource } from "../../art/art-source.js";
import { HERO_ART, heroArtForIdentity } from "../../art/hero-art.js";
import { isPackArtKey, packHasPicture, packPictureFor } from "../../art/pack-art.js";
import type { Picture } from "../../art/pictures.js";
import { ART_CATALOG, villainArtFor } from "../../art/scenario-art.js";
import { isCustomCard } from "../../view/custom-content.js";
import { HERO_HUES } from "../../view/hero-hues.js";
import type { TableCharacter } from "../table-layout.js";
import type { MatCrop } from "./mat-bake.js";
import { inksOf } from "./mat-palette.js";
import type { MatMotif } from "./mat-patterns.js";
import { DEFAULT_STRENGTH, type MatDescription } from "./mats.js";

/** The picture in a printed card's frame, inside its borders and above its text. */
export const SCAN_WINDOW: MatCrop = { x: 0.08, y: 0.11, width: 0.84, height: 0.43 };

/** Where the game's full pictures come from; injectable so the choice is tested without the art folder. */
export interface MatArtSources {
  hero(cardId: string): Picture | ArtSource | null;
  villain(scenarioId: string | null, cardId: string): Picture | ArtSource | null;
  /** A pack ships this character a picture that is not read yet: wait for it rather than print something else. */
  pending?(role: "hero" | "villain", cardId: string): boolean;
}

/** The only cards a hero's picture is looked up among: the ground is redrawn on every scroll step. */
const IDENTITIES = POOL_CARDS.filter((card) => card.type === "hero_identity");

const SOURCES: MatArtSources = {
  hero: (cardId) =>
    isCustomCard(cardId) ? packPictureFor("hero", cardId) : heroArtForIdentity(HERO_ART, cardId, IDENTITIES, () => 0),
  pending: (role, cardId) => isCustomCard(cardId) && packHasPicture(role, cardId),
  villain: (scenarioId, cardId) =>
    isCustomCard(cardId)
      ? packPictureFor("villain", cardId)
      : scenarioId === null
        ? null
        : villainArtFor(ART_CATALOG, scenarioId, () => 0),
};

type MatLook = Pick<MatDescription, "motif" | "colours">;

/** Heroes whose mat has a pattern of its own (the catalogue's mat of that name). */
const HERO_MOTIFS: Readonly<Record<string, MatMotif>> = { "Iron Man": "hex" };

/** What a card's mat is printed like, whatever picture it takes; worked out once a card. */
const looks = new Map<string, MatLook>();

function lookOf(slot: "hero" | "villain", cardId: string): MatLook {
  const key = `${slot}|${cardId}`;
  let look = looks.get(key);
  if (!look) {
    const card = CARDS_BY_ID.get(cardId);
    const traits: readonly string[] = card && "traits" in card ? (card.traits as readonly string[]) : [];
    const spider = card !== undefined && /spider|venom|carnage/i.test(`${card.name} ${traits.join(" ")}`);
    const named = slot === "hero" ? HERO_MOTIFS[card?.name ?? ""] : undefined;
    const motif: MatMotif = named ?? (spider ? "web" : slot === "villain" ? "cracks" : "hatch");
    const own = slot === "hero" ? HERO_HUES[card?.name ?? ""] : undefined;
    look = { motif, colours: own ? inksOf(own[0], own[1], "bright") : null };
    looks.set(key, look);
  }
  return look;
}

/** Each pack picture's mat as last described, by slot and card: it stands while the picture's URL is read again. */
const described = new Map<string, MatDescription>();

export function matFor(
  slot: "hero" | "villain",
  character: TableCharacter | null,
  sources: MatArtSources = SOURCES,
): MatDescription {
  const mood = slot === "hero" ? "bright" : "brooding";
  const quiet: MatDescription = {
    kind: "quiet",
    id: `quiet:${slot}`,
    picture: null,
    colours: null,
    mood,
    motif: "none",
    strength: 0,
  };
  if (!character) return quiet;
  const { cardId } = character;
  const full = slot === "hero" ? sources.hero(cardId) : sources.villain(character.scenarioId, cardId);
  // Under the same id as before, so a print already made is drawn; one never read has none to wait with.
  if (!full && sources.pending?.(slot, cardId)) return described.get(`${slot}|${cardId}`) ?? quiet;
  // A hero's card side is used for both forms, so changing form never prints a new mat.
  const scan = (slot === "hero" ? artFor(CARDS_BY_ID.get(cardId), { kind: "front" }) : null) ?? character.scan;
  const source = full ?? scan;
  if (!source) return quiet;
  const focus = "focus" in source ? source.focus : undefined;
  const mat: MatDescription = {
    kind: "character",
    // By key, not URL: a pack picture's blob URL changes each time it is read again.
    id: `${slot}:${source.key}`,
    picture: { url: source.url, ...(focus ? { focus } : {}), ...(full ? {} : { crop: SCAN_WINDOW }) },
    ...(isPackArtKey(source.key) ? { pack: source.key } : {}),
    ...lookOf(slot, cardId),
    mood,
    strength: DEFAULT_STRENGTH,
  };
  if (mat.pack) described.set(`${slot}|${cardId}`, mat);
  return mat;
}
