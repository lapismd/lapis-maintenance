# Remove seven repositories from Maintenance

The user explicitly selected removal of all seven existing coordinator exclusions:
Community, Nostr Auth, Nostr Relay, Terminal Host, AI Host, AI Controller and Agent
Redaction. Some roots retain maintained non-Deno work; this is an explicit
monitoring scope decision, not a claim that their source was deleted or archived.

The shared presentation/discovery policy omits them from server scope hydration,
new collection, token discovery, explicit saved additions, settings, cached
snapshot rows and coordinator filtering. Historical observations remain stored.
Lapis AI and Lapis Terminal remain visible and eligible.

Two exact regressions failed before the fix, then passed. Read-only comparison
confirmed the same seven names in app policy and coordinator exclusions. All
48 browser tests and 232 Storybook interaction/accessibility tests passed, along
with unit/native sync checks, zero-warning check, both builds, static Storybook,
7 Pages PWA tests, 4 hosted PWA tests and the specification gate. No baselines or
stored audit history were removed. Hosted CI/image and deployment remain gates.
