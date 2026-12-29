/** Prints mats off the main thread (`mats.ts` owns it), keeping the last few pictures decoded for new sizes. */

import { makePlate, printMat, type MakeCanvas, type MatPlate, type MatPrint } from "./mat-bake.js";
import type { MatColours } from "./mat-palette.js";

export interface MatRequest {
  readonly id: number;
  readonly print: MatPrint;
}

export type MatReply =
  | { readonly id: number; readonly bitmap: ImageBitmap; readonly colours: MatColours }
  /** Nothing printed (the picture would not load or decode, or the canvas failed): the page tries. */
  | { readonly id: number; readonly bitmap: null; readonly failed: true };

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: MatReply, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<MatRequest>) => void) | null;
}
const worker = self as unknown as WorkerGlobal;

const make: MakeCanvas = (width, height) => {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("no 2D context on an OffscreenCanvas");
  return { canvas, context: context as unknown as CanvasRenderingContext2D };
};

const PLATES = 3;
const plates = new Map<string, Promise<MatPlate | null>>();

function plateOf({ picture }: MatPrint): Promise<MatPlate | null> {
  if (!picture) return Promise.resolve(null);
  const key = JSON.stringify(picture);
  const held = plates.get(key);
  plates.delete(key);
  const plate =
    held ??
    fetch(picture.url).then(async (response) => {
      if (!response.ok) throw new Error(`picture ${response.status}`);
      const image = await createImageBitmap(await response.blob());
      const made = makePlate(image, picture, make);
      image.close();
      return made;
    });
  // A failed load is not kept: the next ask fetches again.
  plate.catch(() => plates.delete(key));
  plates.set(key, plate);
  if (plates.size > PLATES) plates.delete(plates.keys().next().value as string);
  return plate;
}

worker.onmessage = async ({ data: { id, print } }) => {
  try {
    const plate = await plateOf(print);
    const target = make(Math.round(print.width * print.scale), Math.round(print.height * print.scale));
    const colours = printMat(print, plate, target, make);
    const bitmap = (target.canvas as unknown as OffscreenCanvas).transferToImageBitmap();
    worker.postMessage({ id, bitmap, colours }, [bitmap]);
  } catch {
    worker.postMessage({ id, bitmap: null, failed: true });
  }
};
