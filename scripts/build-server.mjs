import { build } from "esbuild";
await build({
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
  },
  entryPoints: {
    app: "server/app.ts",
    poller: "server/sync/poller.ts",
    backup: "server/sync/backup-loop.mjs",
  },
  outdir: "dist-server",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: false,
  legalComments: "eof",
});
