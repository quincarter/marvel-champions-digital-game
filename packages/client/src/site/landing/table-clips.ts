/**
 * "Three tables, one game" on the landing page (#1802): each of the game's table layouts
 * (`src/table-layouts/index.ts`) with a short clip of real play that loops while it is on screen. A clip is fetched
 * only as it comes into view and stops as it leaves, so one the visitor never reaches costs nothing. Reduced motion
 * and a data saver get the picture, and the clip only when they press for it.
 *
 * What a layout brings here is in its own folder: its name and what it is like (`intro.ts`), and in `landing/` the words
 * for its picture and `<wide|tall>-<en|es>.webp` and `.mp4`, recorded by `scripts/record-landing-tables.mjs`. An
 * upright screen gets the tall ones, which are the game on a phone.
 */
import type { LayoutWords, TableLayoutIntro } from "../../table-layouts/table-layout.js";
import type { PageLanguage } from "../page-language.js";
import { element, type Translate } from "../site-dom.js";
import { reducedMotion } from "./scroll-motion.js";

/** The release that brings the new tables: the section waits until GitHub has published it (`published.ts`). */
export const TABLES_SINCE = "v1.12.0";

const LAYOUTS = "../../table-layouts/";
const INTROS = import.meta.glob<Record<string, TableLayoutIntro>>("../../table-layouts/*/intro.ts", { eager: true });
/** Where a table stands in the row, which is where it is in the game's list, and the words for its two pictures. */
interface Landing {
  readonly order: number;
  readonly alt: Readonly<Record<"wide" | "tall", LayoutWords>>;
}
const LANDINGS = import.meta.glob<Landing>("../../table-layouts/*/landing/landing.json", {
  eager: true,
  import: "default",
});
const FILES = import.meta.glob<string>("../../table-layouts/*/landing/*.{webp,mp4}", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The game's layouts, found by their folders: a new one is here as soon as it has its `landing/`. */
export const SHOWN_TABLES = Object.entries(LANDINGS)
  .sort(([, a], [, b]) => a.order - b.order)
  .map(([path, { alt }]) => {
    const id = path.slice(LAYOUTS.length).split("/")[0]!;
    const { name, about } = Object.values(INTROS[`${LAYOUTS}${id}/intro.ts`]!)[0]!;
    return { id, name, about, alt };
  });
type ShownTable = (typeof SHOWN_TABLES)[number];

/** The address of a table's picture or clip. */
export const fileOf = (id: string, shape: "wide" | "tall", language: PageLanguage, kind: "webp" | "mp4") =>
  FILES[`${LAYOUTS}${id}/landing/${shape}-${language}.${kind}`];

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
  /** Lets go of the clip, as another takes its place. */
  drop(): void;
}

/** Draws the section, and again when the language or the way up of the screen changes. */
export function tableClips(root: HTMLElement): (t: Translate, language: PageLanguage) => void {
  /** The clips that wait for a press: stopped by the visitor, or never started for them. */
  const stopped = new Set<string>(reducedMotion() || savesData() ? SHOWN_TABLES.map(({ id }) => id) : []);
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

  function clipOf({ id, name, alt }: ShownTable, t: Translate, language: PageLanguage): Clip {
    const shape = upright.matches ? "tall" : "wide";
    const picture = element("img", {
      // Before the address: Safari starts on a picture as soon as it has one.
      loading: "lazy",
      src: fileOf(id, shape, language, "webp")!,
      alt: alt[shape][language],
      decoding: "async",
    });
    // The picture says what is shown; the clip over it is the same table moving.
    const video = element("video", {
      playsinline: "",
      muted: "",
      loop: "",
      preload: "none",
      "aria-hidden": "true",
      tabindex: "-1",
    });
    video.muted = true;
    const button = element("button", { type: "button", class: "table-toggle" });
    let inView = false;
    /** The whole clip, once it is asked for: Safari plays no video from a host that can't send it in parts. */
    let clip: Promise<void> | null = null;
    const dropped = new AbortController();
    const load = async (): Promise<void> => {
      const answer = await fetch(fileOf(id, shape, language, "mp4")!, { signal: dropped.signal });
      if (!answer.ok) throw new Error(`${answer.status}`);
      video.src = URL.createObjectURL(await answer.blob());
    };

    function update(): void {
      const waits = stopped.has(id);
      // The selector keeps an iPhone from drawing the triangle as an emoji.
      button.textContent = waits ? "▶\uFE0E" : "❚❚";
      button.setAttribute("aria-label", t(waits ? "tables.play" : "tables.pause", { name: name[language] }));
      if (waits || !inView) {
        video.pause();
        return;
      }
      clip ??= load();
      clip.then(
        () => {
          // Stopped or scrolled past while it was on its way.
          if (stopped.has(id) || !inView) return;
          video.play().catch((error: unknown) => {
            // A pause that came before the clip had started; anything else is the browser refusing it (a phone's low
            // power mode, say), and the button starts it.
            if (!(error instanceof DOMException && error.name === "AbortError")) wait();
          });
        },
        () => {
          if (dropped.signal.aborted) return;
          // Not to be had now: the next press asks for it again.
          clip = null;
          wait();
        },
      );
    }
    function wait(): void {
      stopped.add(id);
      update();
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
      drop() {
        dropped.abort();
        this.setInView(false);
        URL.revokeObjectURL(video.src);
      },
    };
  }

  return (t, language) => {
    redraw = () => {
      watch.disconnect();
      for (const clip of clips.values()) clip.drop();
      clips = new Map();
      root.replaceChildren(
        ...SHOWN_TABLES.map((table) => {
          const clip = clipOf(table, t, language);
          clips.set(clip.frame, clip);
          return element(
            "article",
            { class: "table-row" },
            clip.frame,
            element("div", {}, element("h3", {}, table.name[language]), element("p", {}, table.about[language])),
          );
        }),
      );
      for (const frame of clips.keys()) watch.observe(frame);
    };
    redraw();
  };
}
