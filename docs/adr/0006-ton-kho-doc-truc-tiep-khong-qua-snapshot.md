# Availability is read directly from stock, not from the published snapshot

Customers read product content only from the published version (`product_version.snapshot`), but availability is the exception: the public API reads `product_variant.on_hand` directly, only for variants present in the published snapshot, and returns only in stock or out of stock, never a quantity. We do not put stock into the snapshot because every stock receipt, adjustment or sale would create a new product version, making the version history meaningless and forcing every stock change through the publishing flow. Stock is operational state, not content the business approves and then publishes.

## Consequences

- Product and category pages are cached with `swr: 60`, so the availability customers see may lag by up to about 60 seconds; the exact stock check must happen at checkout (M3).
- Sorting "in stock first" in search must join `product_variant`, not only `product_search` and `product_version`.
