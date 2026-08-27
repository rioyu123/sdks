---
"@morpho-org/morpho-ts": patch
"@morpho-org/morpho-sdk": patch
"@morpho-org/evm-simulation": patch
---

Fix `mergeEntries` skipping the merger when an existing value is falsy or nullish. Duplicate keys now use key presence rather than the accumulated value's truthiness. Merger callbacks now receive these existing values instead of silently replacing them with the next entry.
