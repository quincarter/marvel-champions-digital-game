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
import type { TableCharacter } from "../table-layout.js";
import type { MatCrop } from "./mat-bake.js";
import { inksOf } from "./mat-palette.js";
import type { MatMotif } from "./mat-patterns.js";
import { DEFAULT_STRENGTH, type MatDescription } from "./mats.js";

/** The picture in a printed card's frame, inside its borders and above its text. */
export const SCAN_WINDOW: MatCrop = { x: 0.08, y: 0.11, width: 0.84, height: 0.43 };

/**
 * Each hero's own colour, as a hue and a saturation. A picture's strongest hue is often its sky or its fire rather
 * than the hero, so the heroes the game knows are named here; anyone else (a villain, a custom hero) takes the
 * picture's.
 */
const HERO_HUES: Readonly<Record<string, readonly [number, number]>> = Object.fromEntries(
  (
    [
      [0, 0.7, ["Iron Man", "Ant-Man", "Ironheart"]],
      [355, 0.72, ["Spider-Man", "Doctor Strange", "Deadpool", "Daredevil", "Elektra", "Wonder Man", "Thor"]],
      [347, 0.65, ["Scarlet Witch", "Spider-Ham", "SP//dr Suit", "Magneto"]],
      [8, 0.65, ["Spider-Woman", "Star-Lord", "Colossus", "Falcon"]],
      [350, 0.42, ["Black Widow"]],
      [22, 0.65, ["Phoenix", "Rocket Raccoon", "Echo", "Tigra"]],
      [34, 0.6, ["Groot", "Bishop", "Hercules", "Magik"]],
      [44, 0.75, ["Wasp", "Spectrum", "Adam Warlock", "Nova", "Wolverine", "Jubilee", "Luke Cage", "X-23"]],
      [115, 0.55, ["Hulk"]],
      [138, 0.55, ["She-Hulk", "Gamora", "Vision", "Rogue", "Hulkling", "Iron Fist"]],
      [165, 0.5, ["Drax"]],
      [193, 0.65, ["Quicksilver", "Iceman", "Angel"]],
      [208, 0.6, ["Captain Marvel", "Nebula", "Valkyrie", "Cable"]],
      [220, 0.65, ["Captain America", "Cyclops", "Silk"]],
      [234, 0.55, ["Ms. Marvel", "Shadowcat", "Nightcrawler"]],
      [250, 0.45, ["Storm"]],
      [268, 0.52, ["Black Panther", "Psylocke"]],
      [285, 0.55, ["Hawkeye"]],
      [318, 0.6, ["Ghost-Spider", "Gambit"]],
      [222, 0.22, ["Venom", "War Machine", "Winter Soldier", "Nick Fury", "Maria Hill"]],
      [262, 0.26, ["Domino", "Jessica Jones"]],
    ] as const
  ).flatMap(([hue, saturation, names]) => names.map((name) => [name, [hue, saturation] as const])),
);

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

/** What a card's mat is printed like, whatever picture it takes; worked out once a card. */
const looks = new Map<string, MatLook>();

function lookOf(slot: "hero" | "villain", cardId: string): MatLook {
  const key = `${slot}|${cardId}`;
  let look = looks.get(key);
  if (!look) {
    const card = CARDS_BY_ID.get(cardId);
    const traits: readonly string[] = card && "traits" in card ? (card.traits as readonly string[]) : [];
    const spider = card !== undefined && /spider|venom|carnage/i.test(`${card.name} ${traits.join(" ")}`);
    const motif: MatMotif = spider ? "web" : slot === "villain" ? "cracks" : "hatch";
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
