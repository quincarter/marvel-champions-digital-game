import { en } from "./en.js";
import { es } from "./es.js";

export type Language = "en" | "es";
export type Text = typeof en;

const TEXT: Record<Language, Text> = { en, es };

export const textOf = (language: Language): Text => TEXT[language];

/** The first of the browser's languages the panel speaks; English otherwise. */
export function languageOf(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "en" || base === "es") return base;
  }
  return "en";
}
