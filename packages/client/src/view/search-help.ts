/**
 * The deck builder's search cheat sheet (issue #531): every search term `pool-query.ts` reads, how they combine, and
 * ready examples a player can use or copy. Plain data, drawn by `scenes/search-help-sheet.ts`; a test runs every query
 * here through the real parser and pool, so the sheet can't drift from what the search does.
 *
 * The explanations are translated (`searchHelp.<id>`). A query is executable syntax: in Spanish it is written with the
 * Spanish field names and values the parser also reads (`tipo:aliado`, issue #1655); the English ones work there too.
 */
import type { CardLanguage } from "../art/card-language.js";
import { languageNow, t, type MessageKey } from "../i18n/translate.js";

export type SearchHelpRow =
  | { readonly kind: "heading"; readonly text: string }
  | { readonly kind: "note"; readonly text: string }
  | { readonly kind: "query"; readonly query: string; readonly meaning: string };

type SearchHelpSpec =
  | { readonly kind: "heading" | "note"; readonly id: string }
  | { readonly kind: "query"; readonly id: string; readonly query: Readonly<Record<CardLanguage, string>> };

const heading = (id: string): SearchHelpSpec => ({ kind: "heading", id });
const note = (id: string): SearchHelpSpec => ({ kind: "note", id });
const query = (en: string, es: string, id: string): SearchHelpSpec => ({ kind: "query", id, query: { en, es } });

const SPECS: readonly SearchHelpSpec[] = [
  heading("how"),
  note("looks"),
  note("words"),
  note("mix"),
  heading("every"),
  note("spelled"),
  query("o:2", "coste:2", "cost"),
  query("t:ally", "tipo:aliado", "type"),
  query("rp:1", "rp:1", "rp"),
  query("rm:1", "rm:1", "rm"),
  query("re:1", "re:1", "re"),
  query("rw:1", "rw:1", "rw"),
  query("k:spy", "rasgo:espía", "trait"),
  query("kw:retaliate", "clave:represalia", "keyword"),
  query("x:draw", "texto:roba", "rules"),
  query("v:spider", "ambientación:araña", "flavor"),
  query("f:justice", "aspecto:justicia", "aspect"),
  query("e:core", "paquete:básica", "pack"),
  query("y:core", "ciclo:core", "wave"),
  query("u:1", "única:sí", "unique"),
  query("atk>=2", "atq>=2", "atk"),
  query("thw>=2", "int>=2", "thw"),
  query("h>=3", "pv>=3", "hp"),
  heading("try"),
  query("t:ally o<3", "tipo:aliado coste<3", "t1"),
  query("t:event rp>=1", "tipo:evento rp>=1", "t2"),
  query("t:support|upgrade o<=1", "tipo:apoyo|mejora coste<=1", "t3"),
  query("t:ally thw>=2 o<4", "tipo:aliado int>=2 coste<4", "t4"),
  query("kw:uses o<3", "clave:usos coste<3", "t5"),
  query("k:avenger t:ally", "rasgo:vengador tipo:aliado", "t6"),
  query("k:shield t!ally", "rasgo:shield tipo!aliado", "t7"),
  query("f:justice t:event o:0", "aspecto:justicia tipo:evento coste:0", "t8"),
  query("x:ready t:event", "texto:prepara tipo:evento", "t9"),
  query("t:resource rw>=1", "tipo:recurso universal>=1", "t10"),
  query("spider t:ally", "spider tipo:aliado", "t11"),
  heading("combine"),
  query("o:2", "coste:2", "c1"),
  query("o>1", "coste>1", "c2"),
  query("o>=4", "coste>=4", "c3"),
  query("t!event", "tipo!evento", "c4"),
  query("t:ally|event", "tipo:aliado|evento", "c5"),
  query('x:"draw 1 card"', 'texto:"roba 1 carta"', "c6"),
  query("t:ally o<3 k:avenger", "tipo:aliado coste<3 rasgo:vengador", "c7"),
  query("web t:event o<2", "web tipo:evento coste<2", "c8"),
];

/** The sheet's rows in `lang` (the card language: the one the rest of the screen reads in), words and queries. */
export function searchHelpRows(lang: CardLanguage = languageNow()): readonly SearchHelpRow[] {
  return SPECS.map((spec): SearchHelpRow => {
    const text = t(`searchHelp.${spec.id}` as MessageKey, undefined, lang);
    return spec.kind === "query"
      ? { kind: "query", query: spec.query[lang], meaning: text }
      : { kind: spec.kind, text };
  });
}

/** The rows in English: what the parser test runs. */
export const SEARCH_HELP_ROWS: readonly SearchHelpRow[] = searchHelpRows("en");
