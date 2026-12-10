/** The screens the Account page's "Your profile" section opens (the profile hub). */
export type AccountProfileTarget = "cloud-sync" | "save-data" | "stats" | "trophies" | "past-games";

export interface AccountProfileLinkModel {
  readonly target: AccountProfileTarget;
  /** Already translated. */
  readonly label: string;
}

export interface AccountProfileLinksModel {
  readonly heading: string;
  /** True while an account action runs: the links are disabled, so no other screen opens mid-action. */
  readonly busy?: boolean;
  readonly links: readonly AccountProfileLinkModel[];
}
