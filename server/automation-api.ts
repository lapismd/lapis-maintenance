import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import type { Authentication } from "./auth";
import { AutomationStore } from "./automation-store";
import { AutomationOidc } from "./automation-oidc";
import { SyncedResources } from "./synced-resources";
import { body, HttpError, json } from "./http";
import { providerFetch } from "./provider-fetch";
import {
  automationRepository,
  exactObject,
  parseAutomationPolicy,
} from "../src/maintenance/automation/policy";
import { parseAutomationReadiness } from "./automation-observation";
import { activeRepository } from "../src/maintenance/retired-repositories";

export class AutomationApi {
  readonly store: AutomationStore;
  readonly oidc: AutomationOidc;
  private resources: SyncedResources;
  constructor(
    private db: DatabaseSync,
    private auth: Authentication,
    private send: typeof fetch = fetch,
  ) {
    this.store = new AutomationStore(db);
    this.resources = new SyncedResources(db);
    this.oidc = new AutomationOidc(
      `${auth.config.origin}/api/automation/policy`,
      send,
    );
  }
  async handle(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    signal: AbortSignal,
  ) {
    if (!url.pathname.startsWith("/api/automation")) return false;
    if (
      url.pathname === "/api/automation/policy" ||
      url.pathname === "/api/automation/applied"
    ) {
      const identity = await this.oidc.identity(request);
      if (url.pathname.endsWith("/policy") && request.method === "GET") {
        json(response, 200, {
          ...this.store.policy(),
          issuedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        });
        return true;
      }
      if (url.pathname.endsWith("/applied") && request.method === "POST") {
        let input;
        try {
          input = exactObject(await body(request), [
            "revision",
            "digest",
            "repositories",
          ]);
        } catch {
          throw new HttpError(400, "Invalid coordinator observation.");
        }
        if (
          !Number.isSafeInteger(input.revision) ||
          typeof input.digest !== "string" ||
          !/^[a-f0-9]{64}$/.test(input.digest)
        )
          throw new HttpError(400, "Invalid applied policy revision.");
        let repositories;
        try {
          repositories = parseAutomationReadiness(input.repositories);
        } catch {
          throw new HttpError(400, "Invalid coordinator source readiness.");
        }
        this.store.observe({
          revision: input.revision as number,
          digest: input.digest,
          repositories,
          ...identity,
          observedAt: new Date().toISOString(),
        });
        json(response, 200, { recorded: true });
        return true;
      }
      throw new HttpError(405, "Unsupported policy operation.");
    }
    const session = this.auth.require(request);
    const repositories = [...this.resources.allowed(session.partition)]
      .filter(activeRepository)
      .sort();
    const snapshot = () => {
      const application = this.store.application();
      const policy = this.store.policy();
      return {
        ...policy,
        document: {
          ...policy.document,
          overrides: Object.fromEntries(
            Object.entries(policy.document.overrides).filter(([repo]) =>
              repositories.includes(repo),
            ),
          ),
        },
        repositories,
        application: application
          ? {
              ...application,
              repositories: application.repositories.filter((r) =>
                repositories.includes(r.repository),
              ),
            }
          : null,
      };
    };
    if (url.pathname === "/api/automation" && request.method === "GET") {
      json(response, 200, snapshot());
      return true;
    }
    if (url.pathname !== "/api/automation" || request.method !== "POST")
      throw new HttpError(404, "Not found.");
    this.auth.csrf(request, session);
    if (!this.store.application())
      throw new HttpError(
        503,
        "Coordinator setup is pending. Settings can be saved after its first verified policy application.",
      );
    let input;
    try {
      input = exactObject(await body(request), [
        "expectedRevision",
        "repository",
        "policy",
      ]);
      if (
        !Number.isSafeInteger(input.expectedRevision) ||
        Number(input.expectedRevision) < 0 ||
        (input.repository !== null &&
          (!automationRepository(input.repository) ||
            !repositories.includes(input.repository))) ||
        (input.repository === null && input.policy === null)
      )
        throw Error();
      if (input.policy !== null)
        input.policy = parseAutomationPolicy(input.policy);
    } catch {
      throw new HttpError(
        400,
        "Invalid automation settings. Select a monitored repository and valid policy.",
      );
    }
    if (this.store.policy().revision !== input.expectedRevision)
      throw new HttpError(
        409,
        "Automation settings changed. Reload before saving.",
      );
    await this.auth.identity(session, signal);
    const repository = input.repository ?? "lapismd/dependency-automation";
    const send = providerFetch(
      this.db,
      session.token,
      "settings-command",
      this.send,
    );
    const permission = await send(
      `https://api.github.com/repos/${repository}`,
      {
        headers: {
          authorization: `Bearer ${session.token}`,
          accept: "application/vnd.github+json",
        },
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
      },
    );
    if (!permission.ok)
      throw new HttpError(
        403,
        "GitHub could not verify repository administration. Settings were not changed.",
      );
    const repo = await permission.json();
    if (
      repo.full_name?.toLowerCase() !== String(repository).toLowerCase() ||
      repo.archived ||
      repo.permissions?.admin !== true
    )
      throw new HttpError(
        403,
        "Repository administration is required to change automation settings.",
      );
    signal.throwIfAborted();
    this.auth.require(request);
    this.store.save({ ...input, actor: session.user.id } as Parameters<
      AutomationStore["save"]
    >[0]);
    json(response, 200, snapshot());
    return true;
  }
}
