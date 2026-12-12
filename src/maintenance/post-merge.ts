import type { MaintenanceItem } from "./types";
/** One classification for Inbox and repository Overview, from synchronized facts only. */
export const isPostMergeFailure = (item: MaintenanceItem) =>
  item.kind === "workflow" && item.status === "failed" && !!item.postMerge;
