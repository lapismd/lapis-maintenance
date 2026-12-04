import {
  parseTableView,
  type TablePreferencePort,
  type TableView,
} from "../maintenance/table-preferences";
export const tablePreferenceKey = (key: string) =>
  `lapis-maintenance:table-view:v1:${encodeURIComponent(key)}`;
export class BrowserTablePreferenceStore implements TablePreferencePort {
  constructor(
    private readonly storage?: Pick<Storage, "getItem" | "setItem">,
  ) {}
  read(key: string): TableView | undefined {
    try {
      const raw = (this.storage ?? localStorage).getItem(
        tablePreferenceKey(key),
      );
      if (!raw || raw.length > 32768) return;
      return parseTableView(JSON.parse(raw));
    } catch {
      return;
    }
  }
  write(key: string, view: TableView): boolean {
    try {
      const parsed = parseTableView(view);
      if (!parsed) return false;
      const raw = JSON.stringify(parsed);
      if (raw.length > 32768) return false;
      (this.storage ?? localStorage).setItem(tablePreferenceKey(key), raw);
      return true;
    } catch {
      return false;
    }
  }
}
