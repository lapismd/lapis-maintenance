import { githubWebhook } from "./github-webhook";
import { SyncSchedule } from "./sync-schedule";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import { Authentication, type AuthConfig } from "./auth";
import { AuthStore } from "./auth-store";
import { MaintenanceApi } from "./api";
import { HttpError, json, redirect } from "./http";
import { openStore, syncHealth } from "./store";
import { commandSchema } from "./commands";
import { BackgroundSync } from "./background-sync";
import { AutomationApi } from "./automation-api";

export { AuthStore, openStore };

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
};
export function createMaintenanceServer(options: {
  db: DatabaseSync;
  auth: AuthStore;
  config: AuthConfig;
  assets: string;
  send?: typeof fetch;
  backgroundSync?: boolean;
  webhookSecret?: string;
}) {
  const auth = new Authentication(options.auth, options.config, options.send),
    collector = new BackgroundSync(options.db, auth, options.send),
    api = new MaintenanceApi(
      options.db,
      auth,
      options.send,
      (session, repository) =>
        collector.requestRepository(session.partition, repository),
    ),
    automation = new AutomationApi(options.db, auth, options.send);
  if (options.backgroundSync !== false) collector.start();
  commandSchema(options.db);
  const schedule = new SyncSchedule(options.db);
  const assets = resolve(options.assets);
  const server = createServer(
    { requestTimeout: 30_000, headersTimeout: 15_000 },
    async (request, response) => {
      const abort = new AbortController();
      response.on("close", () => {
        if (!response.writableEnded) abort.abort();
      });
      response.setHeader("x-content-type-options", "nosniff");
      response.setHeader("referrer-policy", "same-origin");
      response.setHeader(
        "content-security-policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      try {
        const url = new URL(request.url ?? "/", options.config.origin);
        if (url.origin !== options.config.origin)
          throw new HttpError(400, "Unexpected request origin.");
        if (request.method === "POST" && url.pathname === "/hooks/github") {
          await githubWebhook(
            request,
            response,
            options.db,
            options.webhookSecret,
          );
          return;
        }
        if (request.method === "GET" && url.pathname === "/readyz") {
          json(response, 200, { ready: true });
          return;
        }
        if (request.method === "GET" && url.pathname === "/freshz") {
          const health = syncHealth(options.db);
          const accounts = collector.health();
          const fresh = health.fresh && accounts.fresh;
          json(response, fresh ? 200 : 503, {
            ...health,
            fresh,
            accounts,
            webhook: { enabled: !!options.webhookSecret, ...schedule.stats() },
          });
          return;
        }
        if (request.method === "POST" && url.pathname === "/auth/signout") {
          const session = auth.require(request);
          auth.csrf(request, session);
          await collector.endSession(session.id);
          await api.endSession(session);
        }
        if (
          (await auth.handle(request, response, url)) ||
          (await automation.handle(request, response, url, abort.signal)) ||
          (await api.handle(request, response, url, abort.signal))
        )
          return;
        if (url.pathname.startsWith("/auth/") || request.method !== "GET")
          throw new HttpError(404, "Not found.");
        const legacy = /^\/items\/([a-zA-Z0-9_.-]+)\/([1-9]\d*)$/.exec(
          url.pathname,
        );
        if (legacy) {
          redirect(
            response,
            `/#pr/${encodeURIComponent("lapismd/" + legacy[1])}/${legacy[2]}/overview`,
          );
          return;
        }
        const path = resolve(
          assets,
          "." +
            decodeURIComponent(
              url.pathname === "/" ? "/index.html" : url.pathname,
            ),
        );
        if (
          !path.startsWith(assets + sep) ||
          !types[extname(path)] ||
          !(await stat(path).catch(() => null))?.isFile()
        )
          throw new HttpError(404, "Not found.");
        const content = await readFile(path);
        response.writeHead(200, {
          "content-type": types[extname(path)]!,
          "cache-control": path.includes(sep + "assets" + sep)
            ? "public, max-age=31536000, immutable"
            : "no-cache",
          "cross-origin-opener-policy": "same-origin",
          "cross-origin-embedder-policy": "credentialless",
        });
        response.end(content);
      } catch (error) {
        if (response.headersSent || response.destroyed) return;
        const status =
          error instanceof HttpError
            ? error.status
            : error instanceof Error &&
                "status" in error &&
                typeof error.status === "number" &&
                error.status >= 400 &&
                error.status < 600
              ? error.status
              : 503;
        json(response, status, {
          error:
            error instanceof HttpError ||
            (error instanceof Error && "status" in error)
              ? (error as Error).message
              : "Maintenance is temporarily unavailable. Retry shortly.",
        });
      }
    },
  );
  return {
    server,
    close: async () => {
      await new Promise<void>((done, error) =>
        server.close((e) => (e ? error(e) : done())),
      );
      await api.close();
      await collector.close();
    },
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const required = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error(name + " is required.");
    return value;
  };
  const origin = process.env.LAPIS_ORIGIN ?? "https://autocraft.lapis.md";
  if (new URL(origin).origin !== origin || !origin.startsWith("https://"))
    throw new Error("An exact HTTPS origin is required.");
  const db = openStore(),
    auth = new AuthStore(
      process.env.LAPIS_AUTH_PATH ?? "/data/maintenance-auth.sqlite",
      required("LAPIS_SESSION_KEY"),
    );
  const app = createMaintenanceServer({
    db,
    auth,
    webhookSecret: process.env.LAPIS_GITHUB_WEBHOOK_SECRET,
    assets: process.env.LAPIS_WEB_DIST ?? "/app/dist-hosted",
    config: {
      origin,
      clientId: required("LAPIS_OAUTH_CLIENT_ID"),
      clientSecret: required("LAPIS_OAUTH_CLIENT_SECRET"),
      login: "stevejuma",
      githubId: 46745434,
    },
  });
  app.server.listen(Number(process.env.LAPIS_PORT ?? 3005), "0.0.0.0");
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void app.close().finally(() => {
        auth.close();
        db.close();
      });
    });
}
