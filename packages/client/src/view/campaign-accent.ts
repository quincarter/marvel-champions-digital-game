/**
 * Each campaign's own colour, on its headings' rules (#1680): one of the theme's fills, so it holds in light and dark. Only
 * ever a line beside the words, which stay in ink, so nothing depends on telling two of them apart.
 */
const ACCENT: Readonly<Record<string, string>> = {
  trors: "--mc-fill-red",
  gmw: "--mc-fill-confused",
  mts: "--mc-fill-caution",
  sm: "--mc-fill-cost",
  mut_gen: "--mc-fill-justice",
  mojo: "--mc-fill-tough",
  next_evol: "--mc-fill-leadership",
  aoa: "--mc-fill-resource-mental",
  aos: "--mc-fill-basic",
  fne: "--mc-fill-aggression",
  shadowland: "--mc-fill-red",
};

/** The colour as a CSS value; Hero Red for a campaign with none of its own. */
export const campaignAccentOf = (campaignId: string): string => `var(${ACCENT[campaignId] ?? "--mc-fill-red"})`;
