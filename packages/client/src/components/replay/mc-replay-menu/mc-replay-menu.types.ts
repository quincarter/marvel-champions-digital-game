export interface ReplayMenuItem {
  /** What `mc-activate` says, and the focus stop. */
  readonly key: string;
  /** Already translated. */
  readonly label: string;
  readonly enabled: boolean;
}

export interface ReplayMenuModel {
  readonly heading: string;
  /** The groups, top to bottom: what the replay's bar has no room for, then the app's own. An empty one draws nothing. */
  readonly groups: readonly (readonly ReplayMenuItem[])[];
  readonly closeLabel: string;
}
