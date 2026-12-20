const EN: Record<string, string> = {
  add: "Add", search: "Search…", noData: "No records found", actions: "Actions", prev: "Previous", next: "Next",
  edit: "Edit", confirmDelete: "Delete this record? This cannot be undone.", save: "Save", cancel: "Cancel",
};
export function useT() {
  return (k: string) => EN[k] ?? k;
}
