import type { ENDINGS_EN } from "./campaign-endings-en.js";

/** The Spanish text of the campaign's run, issue and ending screens (`campaign-endings-en.ts`): terms from `terminology-es`. */
export const ENDINGS_ES: Readonly<Partial<Record<keyof typeof ENDINGS_EN, string>>> = {
  "campaignStatus.loading": "Cargando…",
  "campaignStatus.back": "◂ Atrás",
  "campaignStatus.retry": "Reintentar",
  "deckEdit.title": "Editar mazo",
  "deckEdit.notFound": "No se encontró esta campaña.",
  "deckEdit.noSeat": "Esta campaña no tiene el asiento núm. {number}.",
  "deckEdit.noContent": "Esta versión no puede editar un mazo de «{box}».",
  "deckEdit.failed": "No se pudo abrir este mazo. Inténtalo de nuevo.",
  "deckEdit.seatTitle": "{name} — Asiento núm. {number}: {hero}",
};
