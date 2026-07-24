import { Point, Polygon } from "./types.js";

export function normalize(
  polygons: Polygon[],
  targetWidth: number,
  precision: number
): Polygon[] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const polygon of polygons) {
    for (const [x, y] of polygon) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;

  if (width === 0) {
    throw new Error("SVG has zero width — cannot normalize");
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const scale = targetWidth / width;

  const resultHeight = height * scale;

  console.error(
    `Normalized: ${width.toFixed(1)} x ${height.toFixed(1)} SVG units → ${targetWidth}mm x ${resultHeight.toFixed(1)}mm (scale: ${scale.toFixed(4)})`
  );

  return polygons.map((polygon) =>
    polygon.map(([x, y]): Point => [
      parseFloat(((x - cx) * scale).toFixed(precision)),
      parseFloat(((y - cy) * scale).toFixed(precision)),
    ])
  );
}
