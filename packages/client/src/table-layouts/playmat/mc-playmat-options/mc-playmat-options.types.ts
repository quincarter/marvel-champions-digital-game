import type { CardLanguage } from "../../../art/card-language.js";

export interface McPlaymatOptionsProps {
  readonly language: CardLanguage;
  readonly stopPrefix: string;
}
