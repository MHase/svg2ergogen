import { Config, Polygon } from "./types.js";

function formatPoints(polygons: Polygon[]): string {
  const lines = polygons.map((polygon) => {
    const pointStrs = polygon.map(([x, y]) => `    [${x}, ${y}]`);
    return `  [\n${pointStrs.join(",\n")},\n  ]`;
  });
  return `[\n${lines.join(",\n")},\n]`;
}

function generateLayerBlock(layer: string, precision: number, strokeWidth: number, fill: "solid" | "none"): string {
  const bt = "`";
  const dl = "$";

  return [
    `      ${dl}{points`,
    `      .map(`,
    `        (group) => ${bt}(fp_poly`,
    `            (pts`,
    `              ${dl}{group`,
    `            .map(([x, y]) => {`,
    `              return ${bt}(xy ${dl}{(x * p.scale).toFixed(${precision})} ${dl}{(y * p.scale).toFixed(${precision})})${bt};`,
    `            })`,
    `            .join(" ")}`,
    `            )`,
    `            (stroke`,
    `              (width ${strokeWidth})`,
    `              (type solid)`,
    `            )`,
    `            (fill ${fill})`,
    `            (layer "${layer}")`,
    `          )`,
    `        ${bt},`,
    `      )`,
    `      .join("\\n")}`,
  ].join("\n");
}

export function generateFootprint(polygons: Polygon[], config: Config): string {
  const footprintName = config.name.toLowerCase();
  const pointsLiteral = formatPoints(polygons);
  const bt = "`";
  const dl = "$";

  const layerBlocks = config.layers
    .map((layer) => generateLayerBlock(layer, config.precision, config.strokeWidth, config.fill))
    .join("\n\n");

  const lines = [
    `const points = ${pointsLiteral};`,
    ``,
    `module.exports = {`,
    `  params: {`,
    `    designator: "${config.name}",`,
    `    side: "${config.side}",`,
    `    scale: 1,`,
    `  },`,
    ``,
    `  body: (p) => ${bt}`,
    `    (footprint "${footprintName}"`,
    `      (layer "${dl}{p.side}.Cu")`,
    `      ${dl}{p.at}`,
    `      (attr board_only exclude_from_pos_files exclude_from_bom)`,
    ``,
    layerBlocks,
    `    )`,
    `  ${bt},`,
    `};`,
    ``,
  ];

  return lines.join("\n");
}
