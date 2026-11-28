export interface SvgStyle {
  readonly fill?: string;
  readonly stroke?: string;
  readonly sw?: number;
  readonly alpha?: number;
  readonly dash?: readonly [number, number];
}
/** One drawn shape of a drawing, in the drawing's own units (`svgOpTemplate` draws it; `mc-controller-diagram` lays them out). */
export type SvgOp =
  | ({
      readonly k: "rect";
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly rx?: number;
    } & SvgStyle)
  | ({ readonly k: "circle"; readonly cx: number; readonly cy: number; readonly r: number } & SvgStyle)
  | ({
      readonly k: "line";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
    } & SvgStyle)
  | ({ readonly k: "path"; readonly d: string } & SvgStyle)
  | {
      readonly k: "text";
      readonly x: number;
      readonly y: number;
      readonly text: string;
      readonly size: number;
      readonly weight: number;
      readonly anchor: "start" | "middle" | "end";
      readonly fill: string;
      readonly alpha?: number;
      readonly spacing?: number;
      readonly font: "display" | "body";
    }
  | {
      readonly k: "image";
      readonly href: string;
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
    };
