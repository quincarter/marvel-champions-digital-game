/**
 * How "Which form?" shows a hero's forms in the yellow box, as the player chose (`Settings.formPicker`): a panel of art
 * for each, the cards themselves, or a button with a portrait. `view/form-box-layout.ts` places each of them.
 */
export const FORM_PICKERS = ["panels", "cards", "buttons"] as const;
export type FormPicker = (typeof FORM_PICKERS)[number];
