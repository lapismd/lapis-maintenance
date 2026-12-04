import { getContext, setContext } from "svelte";
import type { TablePreferencePort } from "../../maintenance/table-preferences";
const key = Symbol("maintenance-table-preferences");
export function provideTablePreferences(port: TablePreferencePort) {
  setContext(key, port);
}
export function tablePreferences() {
  return getContext<TablePreferencePort | undefined>(key);
}
