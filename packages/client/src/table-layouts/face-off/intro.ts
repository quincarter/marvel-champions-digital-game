import type { TableLayoutIntro } from "../table-layout.js";

export const faceOffIntro: TableLayoutIntro = {
  name: { en: "Face-off", es: "Cara a cara" },
  about: {
    en: "Your hero and the villain squaring off in big portraits, with the cards between them.",
    es: "Tu héroe y el villano frente a frente en grandes retratos, con las cartas entre los dos.",
  },
  pictures: {
    wide: new URL("./preview-wide.webp", import.meta.url).href,
    tall: new URL("./preview-tall.webp", import.meta.url).href,
  },
};
