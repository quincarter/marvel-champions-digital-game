/** The words of this layout's options, in every language the app has: they live with the layout, so they leave with it. */

import type { CardLanguage } from "../../art/card-language.js";
import type { OwnPictureError } from "./own-picture.js";

const EN = {
  heading: "Playmats",
  matchDetail: "Your mat follows the hero you play.",
  matchVillainAbout: "Whoever you face",
  yourMat: "Your mat",
  villainMat: "The villain's mat",
  locked: "Locked",
  strength: "Picture strength",
  strengthDetail: "How strongly the picture prints on a mat.",
  rollOut: "Roll out at the start of a game",
  rollOutDetail: "The mats unroll as a game begins.",
  schemes: "Main and side schemes",
  schemesDetail: "Which side of the villain's mat they lie on.",
  left: "Left",
  right: "Right",
  on: "On",
  off: "Off",
  less: "Less",
  more: "More",
  choose: "Choose a photo",
  replace: "Replace",
  remove: "Remove",
  use: "Use this picture",
  inUse: "In use",
  place: "Move your picture",
  placeHint:
    "Drag to place it (on a touch screen, tap it first). With keys or a controller: press, move with the arrows, press again.",
  pressToChoose: "A controller cannot open the file window. Press Enter on the button, or click or tap it.",
  moving: "Moving: drag it or use the arrows. Press it again when done.",
  zoom: "Zoom",
  darken: "Darken",
  private: "It stays on this device. Other players do not see it.",
  inks: "The table prints it in two inks.",
  busy: "Getting your picture ready…",
};

export type MatWords = Readonly<typeof EN>;

const ES: MatWords = {
  heading: "Tapetes",
  matchDetail: "Tu tapete sigue al héroe que juegas.",
  matchVillainAbout: "El que te toque",
  yourMat: "Tu tapete",
  villainMat: "El tapete del villano",
  locked: "Bloqueado",
  strength: "Intensidad de la imagen",
  strengthDetail: "Cuánto se marca la imagen en un tapete.",
  rollOut: "Desplegar al empezar la partida",
  rollOutDetail: "Los tapetes se desenrollan al comenzar.",
  schemes: "Planes principales y secundarios",
  schemesDetail: "A qué lado del tapete del villano van.",
  left: "Izquierda",
  right: "Derecha",
  on: "Sí",
  off: "No",
  less: "Menos",
  more: "Más",
  choose: "Elegir una foto",
  replace: "Cambiar",
  remove: "Quitar",
  use: "Usar esta imagen",
  inUse: "En uso",
  place: "Mover tu imagen",
  placeHint:
    "Arrástrala para colocarla (en pantalla táctil, tócala antes). Con teclado o mando: pulsa, muévela con las flechas y vuelve a pulsar.",
  pressToChoose: "Un mando no puede abrir la ventana de archivos. Pulsa Intro sobre el botón, o haz clic o tócalo.",
  moving: "Moviendo: arrástrala o usa las flechas. Vuelve a pulsarla al terminar.",
  zoom: "Ampliar",
  darken: "Oscurecer",
  private: "Se queda en este dispositivo. Los demás jugadores no la ven.",
  inks: "En la mesa se imprime en dos tintas.",
  busy: "Preparando tu imagen…",
};

export const MAT_WORDS: Readonly<Record<CardLanguage, MatWords>> = { en: EN, es: ES };

export const OWN_PICTURE_FAILURES: Readonly<Record<CardLanguage, Readonly<Record<OwnPictureError, string>>>> = {
  en: {
    "not-a-picture": "That file is not a picture this device can open. Try a JPG or a PNG.",
    "too-large": "That picture is too large to open here. Try a smaller copy.",
    "storage-full": "There is no room left on this device to keep it.",
    unavailable: "This device cannot keep the picture here (private browsing, for one). Nothing was changed.",
  },
  es: {
    "not-a-picture": "Ese archivo no es una imagen que este dispositivo pueda abrir. Prueba con un JPG o un PNG.",
    "too-large": "Esa imagen es demasiado grande para abrirla aquí. Prueba con una copia más pequeña.",
    "storage-full": "No queda sitio en este dispositivo para guardarla.",
    unavailable: "Este dispositivo no puede guardar la imagen (por ejemplo, en navegación privada). No se cambió nada.",
  },
};
