/** One way out: what it does in words, and its button. */
export interface CompetitiveConcedeChoice {
  /** Its focus stop key (`team`, `alone`). */
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

export interface CompetitiveConcedeModel {
  readonly choices: readonly CompetitiveConcedeChoice[];
  readonly cancelLabel: string;
}
