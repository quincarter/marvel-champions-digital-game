import type { CardLanguage } from "../../../art/card-language.js";

export interface McLayoutOptionsProps {
  readonly layoutId: string;
  readonly language: CardLanguage;
  readonly stopPrefix: string;
}
