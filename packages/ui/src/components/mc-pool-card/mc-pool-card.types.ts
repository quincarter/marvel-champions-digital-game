/**
 * How the card is framed: `flat` (a bare frame in a grid, the Collection pool), `boxed` (an ink box with a controls strip,
 * the deck builder) or `deck` (an ink box with a header of cost pip, name and type over the scan, a strip of rules and a
 * "x2" badge: Deck Check's list).
 */
export type PoolCardVariant = "flat" | "boxed" | "deck";
