import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  automationRepository,
  defaultAutomationPolicy,
  parseAutomationDocument,
  parseAutomationPolicy,
} from "../src/maintenance/automation/policy";
import type {
  AutomationApplication,
  AutomationPolicy,
} from "../src/maintenance/automation/types";
import { HttpError } from "./http";

/** Shared operator policy is independent of account sessions and cached resources. */
export class AutomationStore {
  constructor(
    private db: DatabaseSync,
    private now = Date.now,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS maintenance_automation_policy (
      id TEXT PRIMARY KEY, revision INTEGER NOT NULL, document TEXT NOT NULL,
      actor INTEGER NOT NULL, updated INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS maintenance_automation_audit (
      revision INTEGER PRIMARY KEY, repository TEXT, actor INTEGER NOT NULL,
      before_value TEXT NOT NULL, after_value TEXT NOT NULL, updated INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS maintenance_automation_application (
      id TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    db.prepare(
      "INSERT OR IGNORE INTO maintenance_automation_policy VALUES ('lapismd',0,?,0,?)",
    ).run(
      JSON.stringify({ defaults: defaultAutomationPolicy(), overrides: {} }),
      now(),
    );
  }
  policy() {
    const row = this.db
      .prepare("SELECT * FROM maintenance_automation_policy WHERE id='lapismd'")
      .get()!;
    const revision = Number(row.revision);
    if (!Number.isSafeInteger(revision) || revision < 0)
      throw new HttpError(503, "Stored automation policy is invalid.");
    const document = parseAutomationDocument(JSON.parse(String(row.document)));
    const value = { schemaVersion: 1 as const, revision, document };
    return {
      ...value,
      digest: createHash("sha256").update(JSON.stringify(value)).digest("hex"),
      updatedAt: new Date(Number(row.updated)).toISOString(),
    };
  }
  application(): AutomationApplication | null {
    const row = this.db
      .prepare(
        "SELECT value FROM maintenance_automation_application WHERE id='coordinator'",
      )
      .get();
    return row ? JSON.parse(String(row.value)) : null;
  }
  save(input: {
    expectedRevision: number;
    repository: string | null;
    policy: AutomationPolicy | null;
    actor: number;
  }) {
    if (
      !Number.isSafeInteger(input.expectedRevision) ||
      input.expectedRevision < 0 ||
      !Number.isSafeInteger(input.actor) ||
      input.actor < 1 ||
      (input.repository !== null && !automationRepository(input.repository)) ||
      (input.repository === null && input.policy === null)
    )
      throw new HttpError(400, "Invalid automation settings request.");
    const policy =
      input.policy === null ? null : parseAutomationPolicy(input.policy);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const previous = this.policy();
      if (previous.revision !== input.expectedRevision)
        throw new HttpError(
          409,
          "Automation settings changed. Reload the current policy before saving.",
        );
      const document = structuredClone(previous.document);
      const before = input.repository
        ? (document.overrides[input.repository] ?? null)
        : document.defaults;
      if (JSON.stringify(before) === JSON.stringify(policy)) {
        this.db.exec("COMMIT");
        return previous;
      }
      if (input.repository) {
        if (policy) document.overrides[input.repository] = policy;
        else delete document.overrides[input.repository];
      } else document.defaults = policy!;
      const normalized = parseAutomationDocument(document);
      if (Buffer.byteLength(JSON.stringify(normalized)) > 262_144)
        throw new HttpError(
          400,
          "Automation policy exceeds its storage budget.",
        );
      const revision = previous.revision + 1;
      this.db
        .prepare(
          "UPDATE maintenance_automation_policy SET revision=?,document=?,actor=?,updated=? WHERE id='lapismd'",
        )
        .run(revision, JSON.stringify(normalized), input.actor, this.now());
      this.db
        .prepare(
          "INSERT INTO maintenance_automation_audit VALUES (?,?,?,?,?,?)",
        )
        .run(
          revision,
          input.repository,
          input.actor,
          JSON.stringify(before),
          JSON.stringify(policy),
          this.now(),
        );
      this.db.exec("COMMIT");
      return this.policy();
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  observe(application: AutomationApplication) {
    const current = this.policy();
    if (
      application.revision !== current.revision ||
      application.digest !== current.digest
    )
      throw new HttpError(
        409,
        "Automation policy changed; re-plan before reporting application.",
      );
    const previous = this.application();
    if (
      previous &&
      (BigInt(previous.runId) > BigInt(application.runId) ||
        (previous.runId === application.runId &&
          Number(previous.runAttempt) > Number(application.runAttempt)))
    )
      throw new HttpError(409, "A newer coordinator run has already reported.");
    this.db
      .prepare(
        "INSERT INTO maintenance_automation_application VALUES ('coordinator',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value",
      )
      .run(JSON.stringify(application));
  }
}
