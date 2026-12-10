/** The screens the Account page's "Your profile" section opens (the profile hub). */
export type AccountProfileTarget = "cloud-sync" | "save-data" | "stats" | "trophies" | "past-games";

export interface AccountProfileLinkModel {
  readonly target: AccountProfileTarget;
  /** Already translated. */
  readonly label: string;
}

export interface AccountProfileLinksModel {
  readonly heading: string;
  readonly links: readonly AccountProfileLinkModel[];
}
