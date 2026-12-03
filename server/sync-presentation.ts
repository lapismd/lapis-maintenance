export function staleResource(value: any): any {
  if (Array.isArray(value)) return value.map(staleResource);
  if (!value || typeof value !== "object") return value;
  const result: Record<string, any> = Object.fromEntries(
    Object.entries(value).map(([key, row]) => [key, staleResource(row)]),
  );
  if (Array.isArray(result.actions))
    result.actions = result.actions.map((action: object) => ({
      ...action,
      available: false,
      reason: "Waiting for background synchronization.",
    }));
  if ("canReview" in result) {
    result.canReview = false;
    result.actionReason = "Waiting for background synchronization.";
  }
  if ("canMerge" in result) {
    result.canMerge = false;
    result.mergeReason = "Waiting for background synchronization.";
  }
  if (
    "permission" in result &&
    ["workflow", "environment"].includes(result.kind)
  ) {
    result.state = "checking";
    result.reason = "Waiting for background synchronization.";
  }
  if (Array.isArray(result.coverage))
    result.coverage.push(
      "Background synchronization is stale or unavailable; showing the last observation.",
    );
  return result;
}
