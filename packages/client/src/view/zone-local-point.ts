/**
 * Where a screen point falls in a zone's own space, the way Phaser hands it to a zone's `hitAreaCallback`: measured
 * from the zone's top-left, in unscaled zone pixels. `rect` is the zone's hit area on screen (`ui/tap.ts#hitRect`,
 * which already starts at the hit area's own offset), so that offset is added back. Null for a zero-size rect.
 */
export function zoneLocalPoint(
  rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  area: Partial<Record<"x" | "y" | "width" | "height", number>> | undefined,
  zone: { readonly width: number; readonly height: number },
  x: number,
  y: number,
): { x: number; y: number } | null {
  if (!rect.width || !rect.height) return null;
  const width = area?.width ?? zone.width;
  const height = area?.height ?? zone.height;
  return {
    x: (area?.x ?? 0) + ((x - rect.x) * width) / rect.width,
    y: (area?.y ?? 0) + ((y - rect.y) * height) / rect.height,
  };
}

/** A world transform as Phaser holds it (`getWorldTransformMatrix`). */
export interface ZoneMatrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly tx: number;
  readonly ty: number;
}

/**
 * `zoneLocalPoint` for a zone that is turned (a card in a fanned hand), where no box on screen is its shape: the point
 * is taken back through the zone's own transform. Null for a transform with no inverse.
 */
export function turnedZonePoint(
  matrix: ZoneMatrix,
  zone: { readonly width: number; readonly height: number; readonly originX: number; readonly originY: number },
  x: number,
  y: number,
): { x: number; y: number } | null {
  const { a, b, c, d, tx, ty } = matrix;
  const determinant = a * d - b * c;
  if (!determinant) return null;
  const dx = x - tx;
  const dy = y - ty;
  return {
    x: (d * dx - c * dy) / determinant + zone.originX * zone.width,
    y: (a * dy - b * dx) / determinant + zone.originY * zone.height,
  };
}
