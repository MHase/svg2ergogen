import { DOMParser } from "@xmldom/xmldom";
import { readFileSync } from "fs";
import { PathData } from "./types.js";

const UNSUPPORTED_ELEMENTS = ["circle", "rect", "ellipse", "polygon", "polyline", "line", "text"];

interface XmlElement {
  nodeType: number;
  tagName?: string;
  childNodes: { length: number; [index: number]: XmlElement };
  parentNode: XmlElement | null;
  getAttribute(name: string): string | null;
}

function collectTransforms(element: XmlElement): string | null {
  const transforms: string[] = [];
  let current: XmlElement | null = element;

  while (current && current.nodeType === 1) {
    const t = current.getAttribute("transform");
    if (t) transforms.unshift(t);
    current = current.parentNode;
  }

  return transforms.length > 0 ? transforms.join(" ") : null;
}

function walkElement(element: XmlElement, paths: PathData[]): void {
  const tagName = element.tagName?.toLowerCase();

  if (tagName === "path") {
    const d = element.getAttribute("d");
    if (d) {
      paths.push({ d, transform: collectTransforms(element) });
    }
    return;
  }

  if (tagName && UNSUPPORTED_ELEMENTS.includes(tagName)) {
    console.warn(`Warning: <${tagName}> element found but not supported. Convert to <path> in your SVG editor.`);
    return;
  }

  const children = element.childNodes;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child.nodeType === 1) {
      walkElement(child, paths);
    }
  }
}

export function parseSvg(filePath: string): PathData[] {
  const svgContent = readFileSync(filePath, "utf-8");
  const doc = new DOMParser().parseFromString(svgContent, "image/svg+xml");
  const svgElement = doc.documentElement as unknown as XmlElement;

  if (!svgElement) {
    throw new Error("Could not parse SVG file");
  }

  const paths: PathData[] = [];
  walkElement(svgElement, paths);

  if (paths.length === 0) {
    throw new Error("No <path> elements found in SVG file");
  }

  return paths;
}
