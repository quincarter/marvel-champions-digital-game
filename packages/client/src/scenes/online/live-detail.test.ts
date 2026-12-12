import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { liveRowsOf } from "../../view/online-model.js";
import { liveDetailOf } from "./live-detail.js";

const detail = (seatsTaken: number, seatsTotal: number, started = false): string =>
  liveDetailOf(
    liveRowsOf(
      [],
      [{ code: "ABC234", host: "Ann", mode: "strict", seatsTaken, seatsTotal, started, updatedAt: 1 }],
    )[0]!,
  );

describe("a Live now room's second line", () => {
  afterEach(() => useEnglish());

  it("says whether a room that has not started still needs people", () => {
    expect(detail(1, 4)).toBe("Ann · 1/4 seats · Looking for 3 more");
    expect(detail(3, 4)).toBe("Ann · 3/4 seats · Looking for 1 more");
    expect(detail(4, 4)).toBe("Ann · 4/4 seats · Full");
    expect(detail(2, 4, true)).toBe("Ann · 2/4 seats · In play");
    expect(detail(0, 0)).toBe("Ann · 0/0 seats");
  });

  it("says it in Spanish", () => {
    useSpanish();
    expect(detail(3, 4)).toBe("Ann · 3/4 asientos · Falta 1 persona");
    expect(detail(1, 4)).toBe("Ann · 1/4 asientos · Faltan 3 personas");
  });
});
