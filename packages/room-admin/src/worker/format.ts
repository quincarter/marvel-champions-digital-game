/** Times and counts in the page's language. Pure. */
import type { Language, Text } from "../i18n/index.js";

const MINUTE = 60_000;

export interface Format {
  readonly language: Language;
  readonly text: Text;
  /** "1 h 12 min", "4 d 6 h", or "< 1 min" under a minute. */
  duration(ms: number): string;
  /** The weekday and time within a week, the date and time before that. */
  moment(at: number, now: number): string;
  /**
   * When something happened, as the admin log says it: "Today, 7:05 PM", "Yesterday, 9:10 PM", "2 December" before
   * that, with the year once it is another one. By the page's own calendar days.
   */
  when(at: number, now: number): string;
  /** `when`, with the time on every day, for what may happen more than once in one: "2 December, 9:00 AM". */
  whenExactly(at: number, now: number): string;
  /** "4 February", the day first in English too. */
  day(at: number): string;
  /** "9:00 AM", as the page's own clock shows it. */
  time(at: number): string;
  /** "2.4 kB", "340 kB", "4.8 MB". */
  bytes(n: number): string;
  /** A count, grouped the page's way ("1,000", "1.000"). */
  number(n: number): string;
  /** "Mara, Jonas and Noor". */
  list(names: readonly string[]): string;
}

export function formatOf(language: Language, text: Text): Format {
  const time: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const recent = new Intl.DateTimeFormat(language, { weekday: "long", ...time });
  const older = new Intl.DateTimeFormat(language, { day: "numeric", month: "long", ...time });
  const days = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, { day: "numeric", month: "long" });
  const clock = new Intl.DateTimeFormat(language, time);
  const years = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const names = new Intl.ListFormat(language);
  const numbers = new Intl.NumberFormat(language);
  const sizeIn = (unit: string, digits: number) =>
    new Intl.NumberFormat(language, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: digits });
  const sizes = [sizeIn("kilobyte", 1), sizeIn("kilobyte", 0), sizeIn("megabyte", 1), sizeIn("gigabyte", 1)] as const;
  const when = (at: number, now: number, withTime = false): string => {
    const then = new Date(at).toDateString();
    const day = new Date(now);
    if (then === day.toDateString()) return text.today(clock.format(at));
    day.setDate(day.getDate() - 1);
    if (then === day.toDateString()) return text.yesterday(clock.format(at));
    const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
    const date = (sameYear ? days : years).format(at);
    return withTime ? `${date}, ${clock.format(at)}` : date;
  };
  return {
    language,
    text,
    duration: (ms) => {
      const minutes = Math.max(0, Math.floor(ms / MINUTE));
      return text.duration(Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60);
    },
    moment: (at, now) => (now - at < 6 * 1440 * MINUTE ? recent : older).format(at),
    when: (at, now) => when(at, now),
    whenExactly: (at, now) => when(at, now, true),
    day: (at) => days.format(at),
    time: (at) => clock.format(at),
    // From 999.5 kB on it would say "1,000 kB".
    bytes: (n) =>
      n < 9_950
        ? sizes[0].format(Math.max(0.1, n / 1e3))
        : n < 999_500
          ? sizes[1].format(n / 1e3)
          : n < 999_950_000
            ? sizes[2].format(n / 1e6)
            : sizes[3].format(n / 1e9),
    list: (all) => names.format(all),
    number: (n) => numbers.format(n),
  };
}
