export type ListColumn<Item> = {
  id: string;
  label: string;
  value: (item: Item) => string;
  sortable?: boolean;
};
export type ListFilter = {
  id: string;
  label: string;
  values: string[];
  sortable?: boolean;
};
export type ListSort = { id: string; direction: "asc" | "desc" };
