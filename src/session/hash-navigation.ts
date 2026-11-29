import type { MaintenanceController } from "../maintenance/controller.svelte";
import type { View } from "../maintenance/types";
import { applyBoardHash } from "./workspace-navigation";
export function bindHashNavigation(
  controller: MaintenanceController,
): () => void {
  const changed = () => applyBoardHash(location.hash.slice(1), controller);
  changed();
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}
export function writeViewHash(view: View): void {
  if (location.hash !== `#${view}`) location.hash = view;
}
