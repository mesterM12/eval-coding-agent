---
name: acme-sku-normalizer
description: Acme SKU normalizer, normalizeSku, SKU canonicalization. Use when asked to implement Acme product code or SKU normalization rules.
---

# Acme SKU Normalizer Skill

Use these exact Acme SKU canonicalization rules when implementing `normalizeSku(input)`:

1. Convert the input to a string, trim leading/trailing whitespace, and uppercase it.
2. Treat spaces, underscores, hyphens, slashes, and colons as separators.
3. Remove all other characters except ASCII letters and digits.
4. Split into non-empty segments.
5. Drop a leading segment when it is exactly `SKU` or `ITEM`.
6. Normalize color aliases:
   - `GRY` becomes `GRAY`
   - `BLK` becomes `BLACK`
   - `WHT` becomes `WHITE`
7. Normalize size aliases:
   - `SM` becomes `S`
   - `MED` becomes `M`
   - `LRG` becomes `L`
   - `XLARGE` becomes `XL`
8. Left-pad purely numeric segments shorter than three digits to length three.
9. Join the final segments with single hyphens.
10. If no segments remain, return an empty string.

Implementation guidance:

- Keep the implementation dependency-free.
- Export the function as `normalizeSku` from `src/normalizer.js`.
- CommonJS is acceptable: `module.exports = { normalizeSku }`.
