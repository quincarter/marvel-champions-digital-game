/**
 * "Three tables, one game" on the landing page (#1802): each of the game's table layouts
 * (`src/table-layouts/index.ts`) with a short clip of real play that loops while it is on screen. A clip is fetched
 * only as it comes into view and stops as it leaves, so one the visitor never reaches costs nothing. Reduced motion
 * and a data saver get the picture, and the clip only when they press for it.
 *
 * The pictures and clips are `site/landing/tables/<id>-<wide|tall>-<en|es>.webp` and `.mp4`; an upright screen gets the
 * tall ones, which are the game on a phone.
 */
import type { PageLanguage } from "../page-language.js";
import { element, type Translate } from "../site-dom.js";
import { reducedMotion } from "./scroll-motion.js";

/** The release that brings the new tables: the section waits until GitHub has published it (`published.ts`). */
export const TABLES_SINCE = "v1.12.0";

/** The game's layouts in its own order, by the landing text that names each (`table-clips.test.ts` holds them to it). */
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
  FILES[`../../../site/landing/tables/${id}-${shape}-${language}.${kind}`] ?? "";

const UPRIGHT = "(max-width: 700px) and (orientation: portrait)";
/** How much of a clip is on screen before it runs. */
const IN_VIEW = 0.4;

const savesData = (): boolean =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** One table's clip over its picture. */
interface Clip {
  readonly frame: HTMLElement;
  /** Told as the clip comes on screen and goes off it. */
  setInView(inView: boolean): void;
}

/** Draws the section, and again when the language or the way up of the screen changes. */
export function tableClips(root: HTMLElement): (t: Translate, language: PageLanguage) => void {
  /** The clips that wait for a press: stopped by the visitor, or never started for them. */
  const stopped = new Set<TableId>(reducedMotion() || savesData() ? SHOWN_TABLES.map(({ id }) => id) : []);
  const upright = matchMedia(UPRIGHT);
  let clips = new Map<Element, Clip>();
  let redraw = () => {};

  const watch = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) clips.get(entry.target)?.setInView(entry.isIntersecting);
    },
    { threshold: IN_VIEW },
  );
  upright.addEventListener("change", () => redraw());

  function clipOf(id: TableId, name: string, t: Translate, language: PageLanguage): Clip {
    const shape = upright.matches ? "tall" : "wide";
    const picture = element("img", {
      src: fileOf(id, shape, language, "webp"),
      alt: t("tables.alt", { name }),
      loading: "lazy",
      decoding: "async",
    });
    // The picture says what is shown; the clip over it is the same table moving.
    const video = element("video", {
      playsinline: "",
      loop: "",
      preload: "none",
      "aria-hidden": "true",
      tabindex: "-1",
    });
    video.muted = true;
    const button = element("button", { type: "button", class: "table-toggle" });
    let inView = false;

    function update(): void {
      const waits = stopped.has(id);
      button.textContent = waits ? "▶" : "❚❚";
      button.setAttribute("aria-label", t(waits ? "tables.play" : "tables.pause", { name }));
      if (waits || !inView) {
        video.pause();
        return;
      }
      if (!video.src) video.src = fileOf(id, shape, language, "mp4");
      video.play().catch((error: unknown) => {
        // Refused by the browser (a phone's low power mode, say): the button starts it. Any other failure is a pause
        // that came before the clip had started.
        if (!(error instanceof DOMException && error.name === "NotAllowedError")) return;
        stopped.add(id);
        update();
      });
    }
    video.addEventListener("playing", () => video.classList.add("on"), { once: true });
    button.addEventListener("click", () => {
      if (!stopped.delete(id)) stopped.add(id);
      update();
    });
    update();
    return {
      frame: element("div", { class: "table-clip" }, picture, video, button),
      setInView(now) {
        inView = now;
        update();
      },
    };
  }

  return (t, language) => {
    redraw = () => {
      watch.disconnect();
      for (const clip of clips.values()) clip.setInView(false);
      clips = new Map();
      root.replaceChildren(
        ...SHOWN_TABLES.map(({ id, text }) => {
          const clip = clipOf(id, t(text), t, language);
          clips.set(clip.frame, clip);
          return element(
            "article",
            { class: "table-row" },
            clip.frame,
            element("div", {}, element("h3", {}, t(text)), element("p", {}, t(`${text}.about`))),
          );
        }),
      );
      for (const frame of clips.keys()) watch.observe(frame);
    };
    redraw();
  };
}
