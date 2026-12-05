import type {
  AutomationPort,
  AutomationSnapshot,
} from "../../src/maintenance/automation/types";
import { defaultAutomationPolicy } from "../../src/maintenance/automation/policy";
export type AutomationScenario =
  | "current"
  | "conflict"
  | "denied"
  | "unavailable"
  | "pending";
export function automationFixture(mode: AutomationScenario = "current") {
  const repositories = [
    "lapismd/example-notes",
    "lapismd/example-plugin",
    "lapismd/example-tooling",
  ];
  let snapshot: AutomationSnapshot = {
    schemaVersion: 1,
    revision: 0,
    digest: "b".repeat(64),
    document: { defaults: defaultAutomationPolicy(), overrides: {} },
    updatedAt: new Date().toISOString(),
    repositories,
    application:
      mode === "pending"
        ? null
        : {
            revision: 0,
            digest: "b".repeat(64),
            runId: "100",
            runAttempt: "1",
            sourceSha: "a".repeat(40),
            observedAt: new Date().toISOString(),
            repositories: repositories.map((repository, index) => ({
              repository,
              sourceSha: "a".repeat(40),
              packages: ["@lapis-notes/api", "@lapismd/design-core"],
              supportedPackages:
                index === 0
                  ? ["@lapismd/design-core"]
                  : ["@lapis-notes/api", "@lapismd/design-core"],
              profile: "workspace",
              qualification: index === 2 ? "pending" : "qualified",
              holds: [],
            })),
          },
  };
  const port: AutomationPort = {
    read: async () => {
      if (mode === "unavailable")
        throw Error("Settings service unavailable. Retry shortly.");
      return structuredClone(snapshot);
    },
    save: async ({ expectedRevision, repository, policy }) => {
      if (mode === "conflict" || expectedRevision !== snapshot.revision)
        throw Error(
          "Automation settings changed. Reload the current policy before saving.",
        );
      if (mode === "denied")
        throw Error(
          "Repository administration is required to change automation settings.",
        );
      snapshot = structuredClone(snapshot);
      if (repository) {
        if (policy)
          snapshot.document.overrides[repository] = structuredClone(policy);
        else delete snapshot.document.overrides[repository];
      } else if (policy) snapshot.document.defaults = structuredClone(policy);
      snapshot.revision++;
      snapshot.digest = String(snapshot.revision).padStart(64, "0");
      return structuredClone(snapshot);
    },
  };
  return { port, initial: () => structuredClone(snapshot) };
}
