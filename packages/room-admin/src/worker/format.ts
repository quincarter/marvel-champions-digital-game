/** Times and counts in the page's language. Pure. */
import type { Language, Text } from "../i18n/index.js";

const MINUTE = 60_000;

export interface Format {
  readonly text: Text;
  /** "1 h 12 min", "4 d 6 h", or "< 1 min" under a minute. */
  duration(ms: number): string;
  /** "Monday, 13:40" within a week, "2 December, 13:40" before that. */
  moment(at: number, now: number): string;
}

export function formatOf(language: Language, text: Text): Format {
  const time: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const recent = new Intl.DateTimeFormat(language, { weekday: "long", ...time });
  const older = new Intl.DateTimeFormat(language, { day: "numeric", month: "long", ...time });
  return {
    text,
    duration: (ms) => {
      const minutes = Math.max(0, Math.floor(ms / MINUTE));
      return text.duration(Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60);
    },
    moment: (at, now) => (now - at < 6 * 1440 * MINUTE ? recent : older).format(at),
  };
}
