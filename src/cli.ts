#!/usr/bin/env node

import { Command } from "commander";
import { writeFileSync } from "fs";
import { basename } from "path";
import { parseSvg } from "./svg-parser.js";
import { extractAllPoints } from "./path-to-points.js";
import { normalize } from "./normalize.js";
import { simplifyPolygons } from "./simplify.js";
import { generateFootprint } from "./footprint-generator.js";
import { Config } from "./types.js";

const program = new Command();

program
  .name("svg2ergogen")
  .description("Convert SVG files to Ergogen keyboard footprint files")
  .version("1.0.0")
  .argument("<input>", "Input SVG file path")
  .option("-o, --output <path>", "Output .js file path (default: stdout)")
  .option("-w, --width <mm>", "Target width in mm", "30")
  .option("-p, --precision <digits>", "Decimal places for coordinates", "3")
  .option("-l, --layer <layers...>", "KiCad layer(s)", ["F.SilkS"])
  .option("-s, --side <side>", 'Footprint side: "F" or "B"', "F")
  .option("-n, --name <name>", "Footprint designator")
  .option("--samples <number>", "Points per curve segment", "20")
  .option("--simplify <tolerance>", "Simplify polygons (Ramer-Douglas-Peucker tolerance in mm)", "0")
  .option("--stroke <width>", "Stroke width in mm (use with --outline for unfilled shapes)", "0")
  .option("--outline", "Outline mode: stroke only, no fill (for detailed artwork like flowers)")
  .action((input: string, opts) => {
    const isOutline = opts.outline === true;

    const config: Config = {
      width: parseFloat(opts.width),
      precision: parseInt(opts.precision, 10),
      layers: opts.layer,
      side: opts.side as "F" | "B",
      name: opts.name || basename(input, ".svg").toUpperCase(),
      samples: parseInt(opts.samples, 10),
      simplify: parseFloat(opts.simplify),
      strokeWidth: parseFloat(opts.stroke) || (isOutline ? 0.15 : 0),
      fill: isOutline ? "none" : "solid",
    };

    const paths = parseSvg(input);
    console.error(`Found ${paths.length} path(s) in SVG`);

    let polygons = extractAllPoints(paths, config.samples);
    console.error(`Extracted ${polygons.length} polygon(s), ${polygons.reduce((s, p) => s + p.length, 0)} total points`);

    const normalized = normalize(polygons, config.width, config.precision);

    let final = normalized;
    if (config.simplify > 0) {
      final = simplifyPolygons(normalized, config.simplify);
    }

    const output = generateFootprint(final, config);

    if (opts.output) {
      writeFileSync(opts.output, output);
      console.error(`Written to ${opts.output}`);
    } else {
      process.stdout.write(output);
    }
  });

program.parse();
