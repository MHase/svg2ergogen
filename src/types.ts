export type Point = [number, number];
export type Polygon = Point[];

export interface Config {
  width: number;
  precision: number;
  layers: string[];
  side: "F" | "B";
  name: string;
  samples: number;
  simplify: number;
  strokeWidth: number;
  fill: "solid" | "none";
}

export interface PathData {
  d: string;
  transform: string | null;
}
