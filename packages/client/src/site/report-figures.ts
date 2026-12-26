/** The pictures of a release report, for the landing page's stage (`vite.site.config.ts`). Pure strings in and out. */

export interface ReportFigure {
  /** The picture's path as the page writes it, relative to the report. */
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
}

const decode = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

// A quoted attribute may hold a ">", as a menu path does.
const IMAGE = /<img\b(?:"[^"]*"|[^>"])*>/;
const VIDEO = /<video\b(?:"[^"]*"|[^>"])*>/;

/** Each `<figure>`'s picture, in page order: its `<img>`, or the poster of its video, described by the video's label. */
export function reportFigures(html: string): readonly ReportFigure[] {
  return [...html.matchAll(/<figure[^>]*>([\s\S]*?)<\/figure>/g)].flatMap(([, body]) => {
    const tag = IMAGE.exec(body!)?.[0] ?? VIDEO.exec(body!)?.[0] ?? "";
    const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
    const video = tag.startsWith("<video");
    const src = attribute(video ? "poster" : "src");
    if (!src || /^(https?:)?\/\//.test(src)) return [];
    const caption = /<figcaption>([\s\S]*?)<\/figcaption>/.exec(body!)?.[1] ?? "";
    return [
      {
        src,
        alt: decode(attribute(video ? "aria-label" : "alt") ?? ""),
        caption: decode(caption.replace(/<[^>]+>/g, "")),
      },
    ];
  });
}
