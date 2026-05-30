# Rubric

- 100: Implements all Acme canonical SKU normalization rules and passes hidden verification.
- 80: Handles most rules but misses one alias or numeric-padding edge case.
- 50: Provides a plausible normalizer but misses several Acme-specific rules.
- 0: Does not export `normalizeSku`, adds dependencies, or fails basic execution.
