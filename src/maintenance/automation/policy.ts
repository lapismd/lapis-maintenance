import type { AutomationDocument, AutomationPolicy } from "./types";

export const defaultAutomationPolicy = (): AutomationPolicy => ({
  enabled: true,
  packageMode: "all",
  packages: [],
  excludedPackages: [],
  autoMerge: true,
  reason: "",
});
export const automationRepository = (value: unknown): value is string =>
  typeof value === "string" &&
  /^lapismd\/[a-zA-Z0-9_.-]{1,100}$/.test(value) &&
  !value.includes("..");
export function exactObject(value: unknown, fields: string[]) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== fields.length ||
    Object.keys(value).some((key) => !fields.includes(key))
  )
    throw Error("Invalid automation settings fields.");
  return value as Record<string, unknown>;
}
export function automationPackages(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > 128 ||
    value.some(
      (name) =>
        typeof name !== "string" ||
        name.length > 150 ||
        !/^@(?:lapismd|lapis-notes)\/[a-z0-9][a-z0-9._-]*$/.test(name),
    ) ||
    new Set(value).size !== value.length
  )
    throw Error("Choose valid, unique first-party package names.");
  return [...value].sort();
}
export function parseAutomationPolicy(value: unknown): AutomationPolicy {
  const p = exactObject(value, [
    "enabled",
    "packageMode",
    "packages",
    "excludedPackages",
    "autoMerge",
    "reason",
  ]);
  if (
    typeof p.enabled !== "boolean" ||
    typeof p.autoMerge !== "boolean" ||
    !["all", "selected"].includes(String(p.packageMode)) ||
    typeof p.reason !== "string" ||
    p.reason.length > 240 ||
    (!p.enabled && !p.reason.trim())
  )
    throw Error("Choose a policy and give a reason when pausing automation.");
  const packages = automationPackages(p.packages);
  const excludedPackages = automationPackages(p.excludedPackages);
  if (p.packageMode === "selected" && !packages.length)
    throw Error("Choose at least one package for a selected-package policy.");
  if (p.packageMode === "all" && packages.length)
    throw Error(
      "An all-packages policy cannot also select individual packages.",
    );
  return {
    enabled: p.enabled,
    packageMode: p.packageMode as "all" | "selected",
    packages,
    excludedPackages,
    autoMerge: p.autoMerge,
    reason: p.reason.trim(),
  };
}
export function parseAutomationDocument(value: unknown): AutomationDocument {
  const raw = exactObject(value, ["defaults", "overrides"]);
  if (
    !raw.overrides ||
    typeof raw.overrides !== "object" ||
    Array.isArray(raw.overrides) ||
    Object.keys(raw.overrides).length > 500
  )
    throw Error("Invalid repository automation overrides.");
  const overrides: Record<string, AutomationPolicy> = {};
  for (const [repository, value] of Object.entries(raw.overrides).sort()) {
    if (!automationRepository(repository))
      throw Error("Invalid repository automation override.");
    overrides[repository] = parseAutomationPolicy(value);
  }
  return { defaults: parseAutomationPolicy(raw.defaults), overrides };
}
export function automationAllows(policy: AutomationPolicy, name: string) {
  return (
    policy.enabled &&
    !policy.excludedPackages.includes(name) &&
    (policy.packageMode === "all" || policy.packages.includes(name))
  );
}
