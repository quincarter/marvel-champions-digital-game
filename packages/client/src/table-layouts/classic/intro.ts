import type { TableLayoutIntro } from "../table-layout.js";

export const classicIntro: TableLayoutIntro = {
  name: { en: "Classic", es: "Clásica" },
  about: {
    en: "The table you know, with a fresh look: your hero, the villain and every card in clear panels.",
    es: "La mesa que ya conoces, renovada: tu héroe, el villano y cada carta en paneles claros.",
  },
  pictures: {
    wide: new URL("./preview-wide.webp", import.meta.url).href,
    tall: new URL("./preview-tall.webp", import.meta.url).href,
  },
};
