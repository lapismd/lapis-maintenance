import type {
  AutomationPolicy,
  AutomationReadiness,
  AutomationSnapshot,
} from "./types";
import { automationAllows } from "./policy";

export function effectivePolicy(
  snapshot: AutomationSnapshot,
  repository: string,
): AutomationPolicy {
  return snapshot.document.overrides[repository] ?? snapshot.document.defaults;
}
export function automationReadiness(
  snapshot: AutomationSnapshot,
  repository: string,
  now = Date.now(),
) {
  const policy = effectivePolicy(snapshot, repository);
  const observation = snapshot.application?.repositories.find(
    (r) => r.repository === repository,
  );
  const missing = (observation?.packages ?? []).filter(
    (name) =>
      automationAllows(policy, name) &&
      !observation?.supportedPackages.includes(name),
  );
  const result = (state: string, detail: string) => ({
    repository,
    policy,
    observation,
    missing,
    state,
    detail,
  });
  if (!policy.enabled) return result("Paused", policy.reason);
  if (!observation)
    return result(
      "Unknown",
      "The coordinator has not reported source readiness for this repository.",
    );
  if (!observation.packages.length)
    return result(
      "Not applicable",
      "No active first-party npm dependencies were found.",
    );
  if (missing.length || observation.profile === "invalid")
    return result(
      "Needs source setup",
      missing.length
        ? `Source preparation does not cover ${missing.join(", ")}.`
        : "The source preparation profile is invalid.",
    );
  if (
    snapshot.application!.revision !== snapshot.revision ||
    snapshot.application!.digest !== snapshot.digest
  )
    return result(
      "Pending application",
      `Policy revision ${snapshot.revision} is saved; the coordinator last applied revision ${snapshot.application!.revision}.`,
    );
  if (now - Date.parse(snapshot.application!.observedAt) > 7_200_000)
    return result(
      "Unknown",
      "The last coordinator readiness observation is more than two hours old.",
    );
  if (observation.qualification === "failed")
    return result(
      "Failed",
      "Current source qualification failed; open the repository's checks.",
    );
  if (observation.qualification !== "qualified")
    return result(
      "Waiting for CI",
      "Current source qualification is incomplete.",
    );
  if (observation.holds.length)
    return result("Blocked", observation.holds.join("; "));
  if (!observation.packages.some((name) => automationAllows(policy, name)))
    return result(
      "No selected packages",
      "The current package policy excludes every applicable dependency.",
    );
  return result(
    "Ready",
    "The applied policy and source preparation cover the selected packages. Candidate checks still apply to each update.",
  );
}
export function policyPackageChoices(
  snapshot: AutomationSnapshot,
  observation?: AutomationReadiness,
) {
  return [
    ...new Set([
      ...(observation
        ? observation.packages
        : (snapshot.application?.repositories.flatMap((r) => r.packages) ??
          [])),
      ...snapshot.document.defaults.packages,
      ...snapshot.document.defaults.excludedPackages,
      ...Object.values(snapshot.document.overrides).flatMap((p) => [
        ...p.packages,
        ...p.excludedPackages,
      ]),
    ]),
  ].sort();
}
