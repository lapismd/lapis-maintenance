import type { AutomationReadiness } from "../src/maintenance/automation/types";
import {
  automationPackages,
  automationRepository,
  exactObject,
} from "../src/maintenance/automation/policy";

/** Public source readiness only; no private source bytes or caller-supplied authority. */
export function parseAutomationReadiness(
  value: unknown,
): AutomationReadiness[] {
  if (!Array.isArray(value) || value.length > 500)
    throw Error("Invalid coordinator readiness.");
  const seen = new Set<string>();
  return value.map((value) => {
    const r = exactObject(value, [
      "repository",
      "sourceSha",
      "packages",
      "supportedPackages",
      "profile",
      "qualification",
      "holds",
    ]);
    if (
      !automationRepository(r.repository) ||
      seen.has(r.repository) ||
      typeof r.sourceSha !== "string" ||
      !/^[a-f0-9]{40}$/.test(r.sourceSha) ||
      !["standard", "development", "workspace", "invalid"].includes(
        String(r.profile),
      ) ||
      !["qualified", "pending", "failed", "unknown"].includes(
        String(r.qualification),
      ) ||
      !Array.isArray(r.holds) ||
      r.holds.length > 5 ||
      r.holds.some((h) => typeof h !== "string" || h.length > 500)
    )
      throw Error("Invalid coordinator readiness.");
    const packages = automationPackages(r.packages);
    const supportedPackages = automationPackages(r.supportedPackages);
    if (supportedPackages.some((p) => !packages.includes(p)))
      throw Error("Invalid supported package scope.");
    seen.add(r.repository);
    return {
      ...r,
      packages,
      supportedPackages,
    } as unknown as AutomationReadiness;
  });
}
