import SVGPathCommander from "svg-path-commander";
import { PathData, Point, Polygon } from "./types.js";

function parseTransformToMatrix(transform: string): [number, number, number, number, number, number] {
  let matrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];

  const ops = transform.match(/(translate|rotate|scale|matrix|skewX|skewY)\s*\([^)]+\)/g);
  if (!ops) return matrix;

  for (const op of ops) {
    const [, fn, args] = op.match(/(\w+)\s*\(([^)]+)\)/) || [];
    if (!fn || !args) continue;
    const nums = args.split(/[\s,]+/).map(Number);

    let m: [number, number, number, number, number, number];
    switch (fn) {
      case "matrix":
        m = nums as [number, number, number, number, number, number];
        break;
      case "translate":
        m = [1, 0, 0, 1, nums[0], nums[1] || 0];
        break;
      case "scale": {
        const sx = nums[0];
        const sy = nums[1] ?? sx;
        m = [sx, 0, 0, sy, 0, 0];
        break;
      }
      case "rotate": {
        const angle = (nums[0] * Math.PI) / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        if (nums.length === 3) {
          const cx = nums[1], cy = nums[2];
          m = [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
        } else {
          m = [cos, sin, -sin, cos, 0, 0];
        }
        break;
      }
      case "skewX": {
        const angle = (nums[0] * Math.PI) / 180;
        m = [1, 0, Math.tan(angle), 1, 0, 0];
        break;
      }
      case "skewY": {
        const angle = (nums[0] * Math.PI) / 180;
        m = [1, Math.tan(angle), 0, 1, 0, 0];
        break;
      }
      default:
        continue;
    }

    matrix = multiplyMatrices(matrix, m);
  }

  return matrix;
}

function multiplyMatrices(
  a: [number, number, number, number, number, number],
  b: [number, number, number, number, number, number]
): [number, number, number, number, number, number] {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyMatrix(point: Point, matrix: [number, number, number, number, number, number]): Point {
  const [x, y] = point;
  return [
    matrix[0] * x + matrix[2] * y + matrix[4],
    matrix[1] * x + matrix[3] * y + matrix[5],
  ];
}

export function pathToPoints(pathData: PathData, samples: number): Polygon[] {
  const path = new SVGPathCommander(pathData.d);
  const normalized = path.normalize();
  const segments = normalized.segments;

  const polygons: Polygon[] = [];
  let currentPolygon: Point[] = [];
  let currentPoint: Point = [0, 0];
  let subpathStart: Point = [0, 0];

  for (const seg of segments) {
    const command = seg[0];

    switch (command) {
      case "M": {
        if (currentPolygon.length >= 3) {
          polygons.push(currentPolygon);
        }
        currentPolygon = [];
        currentPoint = [seg[1] as number, seg[2] as number];
        subpathStart = currentPoint;
        currentPolygon.push(currentPoint);
        break;
      }

      case "L": {
        currentPoint = [seg[1] as number, seg[2] as number];
        currentPolygon.push(currentPoint);
        break;
      }

      case "C": {
        const [, cx1, cy1, cx2, cy2, x, y] = seg as [string, number, number, number, number, number, number];
        const points = flattenCubicBezier(
          currentPoint,
          [cx1, cy1],
          [cx2, cy2],
          [x, y],
          samples
        );
        currentPolygon.push(...points);
        currentPoint = [x, y];
        break;
      }

      case "Q": {
        const [, qx1, qy1, qx, qy] = seg as [string, number, number, number, number];
        const points = flattenQuadraticBezier(
          currentPoint,
          [qx1, qy1],
          [qx, qy],
          samples
        );
        currentPolygon.push(...points);
        currentPoint = [qx, qy];
        break;
      }

      case "Z": {
        if (currentPolygon.length >= 3) {
          polygons.push(currentPolygon);
        }
        currentPolygon = [];
        currentPoint = subpathStart;
        break;
      }
    }
  }

  if (currentPolygon.length >= 3) {
    polygons.push(currentPolygon);
  }

  if (pathData.transform) {
    const matrix = parseTransformToMatrix(pathData.transform);
    return polygons.map((polygon) => polygon.map((point) => applyMatrix(point, matrix)));
  }

  return polygons;
}

function flattenCubicBezier(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  segments: number
): Point[] {
  const points: Point[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0];
    const y =
      mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1];
    points.push([x, y]);
  }
  return points;
}

function flattenQuadraticBezier(
  p0: Point,
  p1: Point,
  p2: Point,
  segments: number
): Point[] {
  const points: Point[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
    const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
    points.push([x, y]);
  }
  return points;
}

export function extractAllPoints(paths: PathData[], samples: number): Polygon[] {
  const allPolygons: Polygon[] = [];
  for (const pathData of paths) {
    const polygons = pathToPoints(pathData, samples);
    allPolygons.push(...polygons);
  }
  return allPolygons;
}
