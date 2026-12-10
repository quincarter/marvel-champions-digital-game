/**
 * The privacy policy and terms of use pages (`/privacy/` and `/terms/` on the landing site). Each page carries its whole
 * text in every page language (one `<article class="legal-doc" lang>` each), and `legal.css` shows the one matching
 * `<html lang>`. This script only sets that language from the reader's pick, fills the tab title and the shared
 * footer, and draws the backdrop and the bar's Steam button, as the stats page does.
 */
import { WALLPAPERS } from "virtual:site-wallpapers";
import { browserLanguage, type PageLanguage } from "../page-language.js";
import { mountSteamButton } from "../site-bar.js";
import { applyText, element, mountLanguageToggle, translator, type Translate } from "../site-dom.js";
import { SHARED_TEXT } from "../site-text.js";
import { GAME_URL, ISSUES_URL, REPO_URL } from "../site-urls.js";
import { LEGAL_TEXT, type LegalPage } from "./legal-text.js";

const ADDRESSES: Readonly<Record<string, string>> = { game: GAME_URL, repo: REPO_URL, issues: ISSUES_URL };

const page: LegalPage = location.pathname.startsWith("/terms") ? "terms" : "privacy";
let language: PageLanguage = browserLanguage();

const textFor = (next: PageLanguage): Translate => translator(LEGAL_TEXT[next], SHARED_TEXT[next]);

function draw(): void {
  const t = textFor(language);
  document.documentElement.lang = language;
  document.title = t(`meta.${page}`);
  applyText(document, t);
  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-href]")) {
    link.href = ADDRESSES[link.dataset.href!] ?? "#";
  }
}

const language$ = document.getElementById("language");
if (language$) {
  const label = mountLanguageToggle(language$, language, (next) => {
    language = next;
    draw();
    label(textFor(next)("lang.label"));
  });
  label(textFor(language)("lang.label"));
}

const backdrop = document.getElementById("site-backdrop");
const art = WALLPAPERS.bands[0] ?? WALLPAPERS.wide;
if (backdrop && art) backdrop.replaceChildren(element("img", { src: art, alt: "", fetchpriority: "high" }));

draw();
mountSteamButton();
