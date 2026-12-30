import type { TableLayoutIntro } from "../table-layout.js";

export const playmatIntro: TableLayoutIntro = {
  name: { en: "Playmat", es: "Tapete" },
  about: {
    en: "Cards laid out on two mats, the villain's above and yours below, like a game at home.",
    es: "Las cartas sobre dos tapetes, el del villano arriba y el tuyo abajo, como en casa.",
  },
  pictures: {
    wide: new URL("./preview-wide.webp", import.meta.url).href,
    tall: new URL("./preview-tall.webp", import.meta.url).href,
  },
};
