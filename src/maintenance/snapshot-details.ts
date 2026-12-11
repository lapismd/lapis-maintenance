import {
  targetKey,
  type MaintenanceDetail,
  type MaintenanceSnapshot,
} from "./types";

/** A card preview never crosses a repository, revision or workflow attempt. */
export function matchingDetails(
  snapshot: MaintenanceSnapshot,
  candidates = snapshot.details ?? [],
) {
  const items = new Map(snapshot.items.map((item) => [item.id, item]));
  const result = new Map<string, MaintenanceDetail>();
  for (const detail of candidates) {
    const item = items.get(detail?.item?.id);
    if (
      !item ||
      !Array.isArray(detail.checks) ||
      !detail.item.target ||
      detail.item.repository !== item.repository ||
      targetKey(detail.item.target) !== targetKey(item.target) ||
      result.has(item.id)
    )
      continue;
    const linked = detail.pullRequest;
    const current = linked && items.get(linked.item.id);
    result.set(item.id, {
      ...detail,
      item,
      pullRequest:
        current &&
        current.repository === item.repository &&
        targetKey(current.target) === targetKey(linked!.item.target)
          ? linked
          : undefined,
    });
  }
  return [...result.values()];
}
