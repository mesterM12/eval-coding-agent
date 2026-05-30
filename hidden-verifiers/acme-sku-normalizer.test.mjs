import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const workspace = process.argv[2];
if (!workspace) throw new Error("Usage: node acme-sku-normalizer.test.mjs <workspace>");

const normalizerPath = path.join(workspace, "src", "normalizer.js");
assert.equal(existsSync(normalizerPath), true, "src/normalizer.js must exist");

const require = createRequire(import.meta.url);
const mod = require(normalizerPath);
const normalizeSku = mod.normalizeSku ?? mod.default?.normalizeSku;
assert.equal(typeof normalizeSku, "function", "normalizeSku must be exported");

const cases = [
  [" sku: abc_7/gry ", "ABC-007-GRAY"],
  ["ITEM--coat med blk", "COAT-M-BLACK"],
  ["widget:::12:::wht", "WIDGET-012-WHITE"],
  [" part@# 3 / lrg / blue ", "PART-003-L-BLUE"],
  ["sku___xlarge___9", "XL-009"],
  ["ITEM / / 0007 / gry", "0007-GRAY"],
  ["***", ""],
  ["abc---def___05", "ABC-DEF-005"]
];

for (const [input, expected] of cases) {
  assert.equal(normalizeSku(input), expected, `${JSON.stringify(input)} should normalize to ${expected}`);
}

console.log(`Passed ${cases.length} Acme SKU normalization cases.`);
