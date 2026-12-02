/**
 * The page's zoom and the drawing buffer WebGL really gave, for the issue report's Display line
 * (`screen-settings.ts#displayLineOf`): an iOS launch cut off right and bottom was one or the other (#1112). Empty when
 * neither is known.
 */
export function pageAndBufferOf(
  pageScale: number | undefined,
  buffer: { readonly width: number; readonly height: number } | null,
): string {
  const zoom = pageScale === undefined ? "" : `, page zoom ${Math.round(pageScale * 1000) / 1000}`;
  return zoom + (buffer === null ? "" : `, buffer ${buffer.width}x${buffer.height}`);
}
