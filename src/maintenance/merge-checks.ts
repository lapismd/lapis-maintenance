/** Shared conservative check policy for display and fresh command authority. */
export function mergeChecksReason(
  checks: { state: string; sha?: string }[] | undefined,
  complete: boolean,
  sha?: string,
): string | undefined {
  if (checks?.some((check) => check.state === "failed"))
    return "Merge is blocked by failing checks on this revision.";
  if (!complete || checks?.some((check) => check.sha && check.sha !== sha))
    return "Merge requires complete checks for the current PR revision. Refresh checks to verify them.";
  if (!checks?.length)
    return "Merge requires reported checks for the current PR revision.";
  if (
    checks.some(
      (check) => check.state === "running" || check.state === "queued",
    )
  )
    return "Wait for the current revision's checks to finish before merging.";
  if (checks.some((check) => check.state !== "passed"))
    return "Merge requires passing checks; cancelled or unknown results do not qualify.";
}
