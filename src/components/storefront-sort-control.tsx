import { ArrowDownUp } from "lucide-react";

export type StorefrontSort = "newest" | "price-asc" | "price-desc" | "name-asc";

const sortOptions: Array<{ value: StorefrontSort; label: string }> = [
  { value: "newest", label: "Recently added" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name-asc", label: "Name: A to Z" },
];

export function StorefrontSortControl({
  action,
  value,
  searchTerm,
}: {
  action: string;
  value: StorefrontSort;
  searchTerm?: string;
}) {
  return (
    <form action={action} method="get" className="storefront-sort-control">
      {searchTerm ? <input type="hidden" name="q" value={searchTerm} /> : null}
      <label htmlFor="storefront-sort"><ArrowDownUp size={14} strokeWidth={1.5} /><span>SORT BY</span></label>
      <select id="storefront-sort" name="sort" defaultValue={value}>
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      <button type="submit">Apply</button>
    </form>
  );
}
