/**
 * Whether the canvas is hidden under a routed Lit page (`mc-app`'s `data-canvas="hidden"`, `router/canvas-overlays.ts`).
 * Nothing Phaser draws can be seen then, and a hole cut in a DOM overlay shows the page behind it instead (#1149), so an
 * overlay over the page shows its card popover in the DOM (the shell's overlay hover, `services/install-services.ts`).
 */
export function canvasHidden(doc: Pick<Document, "querySelector"> | undefined = globalThis.document): boolean {
  return doc?.querySelector("mc-app")?.getAttribute("data-canvas") === "hidden";
}
