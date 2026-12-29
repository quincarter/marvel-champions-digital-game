/** The short side a tablet's screen has at least, in CSS px: Android's own line between phones and tablets. */
const TABLET_SHORT_SIDE = 600;

export interface ScreenFacts {
  readonly width: number;
  readonly height: number;
  /** A finger is what mostly points at it: a small screen with a mouse is a computer with everything drawn larger. */
  readonly finger: boolean;
}

const screenNow = (): ScreenFacts => ({
  width: globalThis.screen?.width ?? 0,
  height: globalThis.screen?.height ?? 0,
  finger: typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(pointer: coarse)").matches,
});

/** Whether this device is a phone, however it is held. Its screen counts, not the window. */
export function onPhone({ width, height, finger }: ScreenFacts = screenNow()): boolean {
  return finger && Math.min(width, height) < TABLET_SHORT_SIDE;
}
