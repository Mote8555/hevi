import Link from "next/link";
import type { EquipmentCategory } from "@/lib/catalogue";

export function SearchForm({
  query = "",
  category = "",
  county = "",
  categories,
}: {
  categories: EquipmentCategory[];
  query?: string;
  category?: string;
  county?: string;
}) {
  return (
    <form action="/equipment" className="search-form" method="get" role="search">
      <div className="field">
        <label htmlFor="equipment-query">Equipment</label>
        <input
          autoComplete="off"
          defaultValue={query}
          id="equipment-query"
          name="q"
          placeholder="Try excavator or generator"
          type="search"
        />
      </div>
      <div className="field">
        <label htmlFor="equipment-category">Category</label>
        <select defaultValue={category} id="equipment-category" name="category">
          <option value="">All categories</option>
          {categories.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="equipment-location">Town or county</label>
        <input
          autoComplete="address-level2"
          defaultValue={county}
          id="equipment-location"
          name="county"
          placeholder="e.g. Nairobi"
          type="search"
        />
      </div>
      <button className="button" type="submit">Search equipment</button>
      {(query || category || county) && <Link className="clear-filter" href="/equipment">Clear</Link>}
    </form>
  );
}
