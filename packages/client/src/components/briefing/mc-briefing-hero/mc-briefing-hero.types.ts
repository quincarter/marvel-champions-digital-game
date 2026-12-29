import type { PictureSource } from "@mc/ui";

/** The head of the Briefing: the issue's picture, its number and its title, already translated. */
export interface HeroModel {
  readonly picture: PictureSource | null;
  readonly kicker: string;
  /** Empty while the issue has no name yet. */
  readonly title: string;
}
