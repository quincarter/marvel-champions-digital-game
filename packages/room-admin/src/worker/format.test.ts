import { textOf } from "../i18n/index.js";
import { formatOf } from "./format.js";

const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();
const NOW = at(2026, 1, 1, 0, 30);

describe("when something happened", () => {
  const english = formatOf("en", textOf("en"));
  const spanish = formatOf("es", textOf("es"));

  it("is today or yesterday by the calendar, not by hours ago", () => {
    expect(english.when(at(2026, 1, 1, 0, 5), NOW)).toMatch(/^Today, 12:05\sAM$/);
    // Half an hour ago, but the day before.
    expect(english.when(at(2025, 12, 31, 23, 59), NOW)).toMatch(/^Yesterday, 11:59\sPM$/);
    expect(spanish.when(at(2025, 12, 31, 21, 10), NOW)).toBe("Ayer, 21:10");
    expect(spanish.when(NOW, NOW)).toBe("Hoy, 0:30");
  });

  it("is the date before that, with the year once it is another", () => {
    expect(english.when(at(2025, 12, 30), NOW)).toBe("30 December 2025");
    expect(english.when(at(2026, 12, 2), at(2026, 12, 12))).toBe("2 December");
    expect(english.whenExactly(new Date(2026, 11, 2, 9).getTime(), at(2026, 12, 12))).toBe("2 December, 9:00 AM");
    expect(spanish.when(at(2026, 12, 2), at(2026, 12, 12))).toBe("2 de diciembre");
  });
});

it("says a size in the unit that suits it", () => {
  const { bytes } = formatOf("en", textOf("en"));
  const sizes = [0, 320, 2_440, 9_949, 9_950, 999_499, 999_500, 4_830_000, 999_949_999, 999_950_000];
  const said = ["0.1 kB", "0.3 kB", "2.4 kB", "9.9 kB", "10 kB", "999 kB", "1 MB", "4.8 MB", "999.9 MB", "1 GB"];
  expect(sizes.map(bytes)).toEqual(said);
  expect(formatOf("es", textOf("es")).bytes(4_830_000)).toBe("4,8 MB");
});
