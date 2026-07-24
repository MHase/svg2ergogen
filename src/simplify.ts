import { Point, Polygon } from "./types.js";

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd[0] - lineStart[0];
  const dy = lineEnd[1] - lineStart[1];

  const lineLenSq = dx * dx + dy * dy;
  if (lineLenSq === 0) {
    const ex = point[0] - lineStart[0];
    const ey = point[1] - lineStart[1];
    return Math.sqrt(ex * ex + ey * ey);
  }

  const t = ((point[0] - lineStart[0]) * dx + (point[1] - lineStart[1]) * dy) / lineLenSq;
  const projX = lineStart[0] + t * dx;
  const projY = lineStart[1] + t * dy;
  const ex = point[0] - projX;
  const ey = point[1] - projY;
  return Math.sqrt(ex * ex + ey * ey);
}

function rdp(points: Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let maxIndex = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }

  if (maxDist > tolerance) {
    const left = rdp(points.slice(0, maxIndex + 1), tolerance);
    const right = rdp(points.slice(maxIndex), tolerance);
    return [...left.slice(0, -1), ...right];
  }

  return [points[0], points[points.length - 1]];
}

export function simplifyPolygons(polygons: Polygon[], tolerance: number): Polygon[] {
  const result: Polygon[] = [];

  for (const polygon of polygons) {
    const simplified = rdp(polygon, tolerance);
    if (simplified.length >= 3) {
      result.push(simplified);
    }
  }

  const totalBefore = polygons.reduce((s, p) => s + p.length, 0);
  const totalAfter = result.reduce((s, p) => s + p.length, 0);
  console.error(
    `Simplified: ${totalBefore} → ${totalAfter} points (${((1 - totalAfter / totalBefore) * 100).toFixed(0)}% reduction, tolerance: ${tolerance})`
  );

  return result;
}
