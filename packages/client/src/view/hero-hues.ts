/**
 * Each hero's own colour, as a hue and a saturation. A picture's strongest hue is often its sky or its fire rather
 * than the hero, so the heroes the game knows are named here. A hero not named here has none.
 */
export const HERO_HUES: Readonly<Record<string, readonly [number, number]>> = Object.fromEntries(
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

/** Lightness every tag colour is painted at: low enough that light lettering reads on any hue. */
const TAG_LIGHTNESS = 0.29;

/** The hero's colour as 0xRRGGBB, dark enough for light lettering, or null for a hero with none. */
export function heroTagColour(name: string): number | null {
  const own = HERO_HUES[name];
  if (!own) return null;
  const [hue, saturation] = own;
  const chroma = saturation * Math.min(TAG_LIGHTNESS, 1 - TAG_LIGHTNESS);
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return Math.round((TAG_LIGHTNESS - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}
