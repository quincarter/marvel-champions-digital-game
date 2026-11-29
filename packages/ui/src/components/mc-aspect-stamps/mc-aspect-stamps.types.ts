/** One aspect's stamp: its name on its printed frame colour (CSS colours), and for the `fit` look the shorter ways to say it. */
export interface McAspectStamp {
  readonly label: string;
  readonly fill: string;
  readonly ink: string;
  /** The three-letter code, for a `fit` stamp with too little room for the name; left out, the name's first three letters. */
  readonly code?: string;
  /** The first letter, for a `fit` stamp with room for nothing else; left out, the name's first letter. */
  readonly letter?: string;
}

/** `tag`: wrapping tags in a deck row. `foot`: flush stamps along a picture's foot. `fit`: chips across a picture's width that shorten their words. */
export type McAspectStampsLook = "tag" | "foot" | "fit";

export interface McAspectStampsProps {
  readonly stamps: readonly McAspectStamp[];
  readonly look: McAspectStampsLook;
}
