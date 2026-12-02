/** What a campaign screen shows while it cannot draw its content: a wait, or a failure (with Try again when it can help). */
export type StatusState =
  | { readonly kind: "loading" }
  | { readonly kind: "error"; readonly message: string; readonly retry: boolean };

export const LOADING: StatusState = { kind: "loading" };
