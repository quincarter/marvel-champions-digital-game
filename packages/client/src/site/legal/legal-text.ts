/**
 * The little text the privacy and terms pages (`site/landing/privacy/`, `site/landing/terms/`) fill in by script: the
 * tab title and the footer's Play link. The policies themselves are written out in the pages' HTML, in every page
 * language, so they read without a script.
 */
import type { PageLanguage } from "../page-language.js";
import type { Catalog } from "../site-text.js";

export type LegalPage = "privacy" | "terms";

const en = {
  "meta.privacy": "Privacy policy · Marvel Champions: Digital Edition",
  "meta.terms": "Terms of use · Marvel Champions: Digital Edition",
  "foot.play": "Play in your browser",
} as const;

type LegalKey = keyof typeof en;

const es: Catalog<LegalKey> = {
  "meta.privacy": "Política de privacidad · Marvel Champions: Digital Edition",
  "meta.terms": "Condiciones de uso · Marvel Champions: Digital Edition",
  "foot.play": "Jugar en el navegador",
};

export const LEGAL_TEXT: Readonly<Record<PageLanguage, Catalog<LegalKey>>> = { en, es };
