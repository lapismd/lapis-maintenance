import { expect, it } from "vitest";
import {
  BrowserTablePreferenceStore,
  tablePreferenceKey,
} from "./table-preferences";
import type { TableView } from "../maintenance/table-preferences";
const view: TableView = {
  expanded: false,
  shown: ["status"],
  filters: { status: ["Failed"] },
  sort: { id: "status", direction: "desc" },
};
function storage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
it("round-trips only view choices under distinct repository/table keys", () => {
  const target = storage();
  target.values.set("unrelated", "keep");
  const store = new BrowserTablePreferenceStore(target);
  store.write("repository:example/one:pull-request", {
    ...view,
    token: "never persist",
    rows: ["private body"],
  } as TableView);
  store.write("repository:example/two:pull-request", {
    ...view,
    expanded: true,
  });
  expect(store.read("repository:example/one:pull-request")).toEqual(view);
  expect(store.read("repository:example/two:pull-request")?.expanded).toBe(
    true,
  );
  expect(store.read("repository:example/one:workflow")).toBeUndefined();
  const raw = target.values.get(
    tablePreferenceKey("repository:example/one:pull-request"),
  )!;
  expect(raw).not.toContain("token");
  expect(raw).not.toContain("private body");
  expect(target.values.get("unrelated")).toBe("keep");
});
it("rejects corrupt, oversized and invalid stored preferences", () => {
  const target = storage();
  const store = new BrowserTablePreferenceStore(target);
  for (const value of [
    "{",
    "x".repeat(32769),
    JSON.stringify({ ...view, expanded: "yes" }),
    JSON.stringify({ ...view, sort: { id: "status", direction: "execute" } }),
    JSON.stringify({ ...view, filters: { status: [42] } }),
  ]) {
    target.values.set(tablePreferenceKey("fixture"), value);
    expect(store.read("fixture")).toBeUndefined();
  }
});
it("continues without persistence when browser storage is denied or full", () => {
  const store = new BrowserTablePreferenceStore({
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("full");
    },
  });
  expect(store.read("fixture")).toBeUndefined();
  expect(store.write("fixture", view)).toBe(false);
});
