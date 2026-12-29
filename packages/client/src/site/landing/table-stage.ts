/**
 * "Three tables, one game" on the landing page (#1802): the same moment of one game on each of the game's table
 * layouts (`src/table-layouts/index.ts`), swapped by a comic wipe. When it first comes into view it goes through the
 * tables once by itself, then the visitor picks. A short clip of each table is fetched only when someone presses for
 * it, and reduced motion gets plain swaps with nothing moving by itself.
 *
 * The pictures and clips are `site/landing/tables/<id>-<wide|tall>-<en|es>.webp` and `.mp4`; an upright screen gets the
 * tall ones, which are the game on a phone.
 */
import type { PageLanguage } from "../page-language.js";
import { element, type Translate } from "../site-dom.js";
import { reducedMotion } from "./scroll-motion.js";

/** The release that brings the new tables: the section waits until GitHub has published it (`published.ts`). */
export const TABLES_SINCE = "v1.12.0";

/** The game's layouts in its own order, by the landing text that names each (`table-stage.test.ts` holds them to it). */
export const SHOWN_TABLES = [
  { id: "classic", text: "tables.classic" },
  { id: "playmat", text: "tables.playmat" },
  { id: "face-off", text: "tables.faceOff" },
] as const;
type TableId = (typeof SHOWN_TABLES)[number]["id"];

const FILES = import.meta.glob<string>("../../../site/landing/tables/*.{webp,mp4}", {
  eager: true,
  query: "?url",
  import: "default",
});
const fileOf = (id: TableId, shape: "wide" | "tall", language: PageLanguage, kind: "webp" | "mp4") =>
  FILES[`../../../site/landing/tables/${id}-${shape}-${language}.${kind}`];

const UPRIGHT = "(max-width: 700px) and (orientation: portrait)";
/** How long each table stays up while the section goes through them by itself. */
const TOUR_MS = 1900;

export interface TableStage {
  /** Draws the section again, in the page's language, on the table picked. */
  draw(t: Translate, language: PageLanguage): void;
}

export function tableStage(picks: HTMLElement, stage: HTMLElement, play: HTMLButtonElement): TableStage {
  let t: Translate = (key) => key;
  let language: PageLanguage = "en";
  let shown: TableId = SHOWN_TABLES[0].id;
  let tour: ReturnType<typeof setTimeout> | undefined;
  let toured = false;
  const upright = matchMedia(UPRIGHT);

  const nameOf = (id: TableId) => t(SHOWN_TABLES.find((table) => table.id === id)!.text);

  function picture(id: TableId): HTMLElement {
    const image = element("img", {
      src: fileOf(id, "wide", language, "webp") ?? "",
      alt: t("tables.alt", { name: nameOf(id) }),
      width: "1440",
      height: "900",
      loading: "lazy",
      decoding: "async",
    });
    const tall = fileOf(id, "tall", language, "webp") ?? "";
    return element("picture", {}, element("source", { media: UPRIGHT, srcset: tall }), image);
  }

  /** The picked table's clip over its picture, until it ends or another table is picked. */
  function playClip(): void {
    const src = fileOf(shown, upright.matches ? "tall" : "wide", language, "mp4");
    if (!src) return;
    const video = element("video", {
      src,
      controls: "",
      playsinline: "",
      "aria-label": t("tables.clip", { name: nameOf(shown) }),
    });
    video.muted = true;
    const done = () => {
      const focused = document.activeElement === video;
      video.remove();
      play.hidden = false;
      if (focused) play.focus();
    };
    video.addEventListener("ended", done, { once: true });
    video.addEventListener("error", done, { once: true });
    stage.append(video);
    play.hidden = true;
    video.focus();
    void video.play().catch(() => {
      // Refused (a data saver, say): the clip's own controls are there to start it.
    });
  }

  /** Puts a table on the stage: at once, or wiped in over the one before it. */
  function show(id: TableId, wipe: boolean): void {
    shown = id;
    // A clip that was playing goes with the table it was of.
    play.hidden = false;
    for (const button of picks.querySelectorAll("button"))
      button.setAttribute("aria-pressed", String(button.dataset.table === id));
    const next = element("div", { class: "table-layer" }, picture(id));
    // A swap pressed during another starts over from the table that was arriving.
    const before = [...stage.children].filter((child) => child.classList.contains("table-layer")).at(-1);
    if (!wipe || !before || reducedMotion()) {
      stage.replaceChildren(next);
      return;
    }
    const image = next.querySelector("img")!;
    image.loading = "eager";
    stage.replaceChildren(before, next);
    next.classList.add("waiting");
    const start = () => {
      if (!next.isConnected) return;
      next.classList.replace("waiting", "wiping");
      const band = element("i", { class: "table-band", "aria-hidden": "true" });
      stage.append(band);
      next.addEventListener(
        "animationend",
        () => {
          next.classList.remove("wiping");
          before.remove();
          band.remove();
        },
        { once: true },
      );
    };
    // The wipe waits for the picture, so it never uncovers an empty stage.
    image.decode().then(start, start);
  }

  function stopTour(): void {
    toured = true;
    clearTimeout(tour);
  }

  function startTour(): void {
    if (toured || reducedMotion()) return;
    toured = true;
    const rest = SHOWN_TABLES.slice(1).map((table) => table.id);
    const step = () => {
      const id = rest.shift();
      if (!id) return;
      show(id, true);
      tour = setTimeout(step, TOUR_MS);
    };
    tour = setTimeout(step, TOUR_MS);
  }

  if (typeof IntersectionObserver !== "undefined") {
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        startTour();
      },
      { threshold: 0.5 },
    );
    seen.observe(stage);
  }

  play.addEventListener("click", () => {
    stopTour();
    playClip();
  });

  return {
    draw(translate, pageLanguage) {
      t = translate;
      language = pageLanguage;
      picks.setAttribute("aria-label", t("tables.pick"));
      picks.replaceChildren(
        ...SHOWN_TABLES.map(({ id, text }) => {
          const button = element(
            "button",
            { type: "button", "data-table": id },
            element("b", {}, t(text)),
            element("span", {}, t(`${text}.about`)),
          );
          button.addEventListener("click", () => {
            stopTour();
            if (id !== shown) show(id, true);
          });
          return button;
        }),
      );
      show(shown, false);
    },
  };
}
