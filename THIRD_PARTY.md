# Third-party notices

The application consumes public `@lapismd/repository-ui` components from
[LapisMD Agent UI](https://github.com/lapismd/agent-ui) under Apache-2.0.
The shared forge frame/checks adaptations from JJ Store are owned and documented
upstream; no private checks implementation is copied into this application.
The [license](licenses/repository-ui-Apache-2.0.md) and
[package notice](licenses/repository-ui-NOTICE.md) are retained for attribution.

The development-only `@resvg/resvg-js` rasterizer is MPL-2.0 and generates install
icons from the existing Lapis vector logo.

`GitHubIcon.svelte` uses GitHub's Octicons mark under the
[MIT license](licenses/octicons-MIT.md).

`src/assets/lapis-logo.svg` is the Lapis logo from
`lapis-desktop/public/lapis-logo.svg`, covered by this application's AGPL license.

## AutoCraft migration reference

The server retains Lapis-owned GitHub synchronization, SQLite mirror, fleet CI
and encrypted backup adapters from `lapismd/lapis-autocraft`, revision
`a56272150918665b67556038c81082742c31e49a`. Its upstream fork remains reference-only
in that repository; no upstream frontend, OpenCode CLI or agent runner is bundled.
OAuth/session behavior preserves the state, PKCE, encrypted-token and secure-cookie
boundaries of that deployment. Historical upstream provenance and MIT/Apache
notices remain available in its `vendor/autocraft-provenance.json` and licenses.
