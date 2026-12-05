export interface AutomationPolicy {
  enabled: boolean;
  packageMode: "all" | "selected";
  packages: string[];
  excludedPackages: string[];
  autoMerge: boolean;
  reason: string;
}
export interface AutomationDocument {
  defaults: AutomationPolicy;
  overrides: Record<string, AutomationPolicy>;
}
export interface AutomationReadiness {
  repository: string;
  sourceSha: string;
  packages: string[];
  supportedPackages: string[];
  profile: "standard" | "development" | "workspace" | "invalid";
  qualification: "qualified" | "pending" | "failed" | "unknown";
  holds: string[];
}
export interface AutomationApplication {
  revision: number;
  digest: string;
  runId: string;
  runAttempt: string;
  sourceSha: string;
  observedAt: string;
  repositories: AutomationReadiness[];
}
export interface AutomationSnapshot {
  schemaVersion: 1;
  revision: number;
  digest: string;
  document: AutomationDocument;
  updatedAt: string;
  repositories: string[];
  application: AutomationApplication | null;
}
export interface AutomationPort {
  read(signal: AbortSignal): Promise<AutomationSnapshot>;
  save(
    input: {
      expectedRevision: number;
      repository: string | null;
      policy: AutomationPolicy | null;
    },
    signal: AbortSignal,
  ): Promise<AutomationSnapshot>;
}
