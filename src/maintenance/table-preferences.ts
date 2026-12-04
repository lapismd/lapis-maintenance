import type { ListSort } from "../components/maintenance-list/types";
export interface TableView {
  expanded: boolean;
  shown: string[];
  filters: Record<string, string[]>;
  sort: ListSort | null;
}
export interface TablePreferencePort {
  read(key: string): TableView | undefined;
  write(key: string, view: TableView): unknown;
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 100 &&
  value.every((item) => typeof item === "string" && item.length <= 256);
/** Validate only view choices; no row bodies, credentials or command targets. */
export function parseTableView(value: unknown): TableView | undefined {
  if (
    !record(value) ||
    typeof value.expanded !== "boolean" ||
    !strings(value.shown) ||
    !record(value.filters) ||
    Object.keys(value.filters).length > 20 ||
    !Object.entries(value.filters).every(
      ([key, values]) => key.length <= 128 && strings(values),
    )
  )
    return;
  if (
    value.sort !== null &&
    (!record(value.sort) ||
      typeof value.sort.id !== "string" ||
      value.sort.id.length > 128 ||
      !["asc", "desc"].includes(String(value.sort.direction)))
  )
    return;
  return {
    expanded: value.expanded,
    shown: [...new Set(value.shown)],
    filters: Object.fromEntries(
      Object.entries(value.filters).map(([key, values]) => [
        key,
        [...new Set(values as string[])],
      ]),
    ),
    sort:
      value.sort === null
        ? null
        : {
            id: (value.sort as ListSort).id,
            direction: (value.sort as ListSort).direction,
          },
  };
}
export function initialTableView(
  saved: TableView | undefined,
  columns: string[],
  expanded: boolean,
): TableView {
  return {
    expanded: saved?.expanded ?? expanded,
    shown: saved?.shown.filter((id) => columns.includes(id)) ?? [...columns],
    filters: Object.fromEntries(
      Object.entries(saved?.filters ?? {}).filter(([id]) =>
        columns.includes(id),
      ),
    ),
    sort: saved?.sort && columns.includes(saved.sort.id) ? saved.sort : null,
  };
}
