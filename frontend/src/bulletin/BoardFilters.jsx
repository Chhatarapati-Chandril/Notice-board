import { useState } from "react";
import { FiSearch, FiArrowRight, FiSliders } from "react-icons/fi";
export default function BoardFilters({
  query,
  categories,
  categoryState,
  retryCategories,
  update,
}) {
  const [draft, setDraft] = useState(query.search);
  const [open, setOpen] = useState(!!(query.category || query.date));
  const active = [query.category, query.date].filter(Boolean).length;
  return (
    <form
      className="board-filters"
      aria-label="Filter notices"
      onSubmit={(e) => {
        e.preventDefault();
        update({ q: draft.trim() });
      }}
    >
      <div className="notice-search">
        <label htmlFor="board-search">Search by title</label>
        <span className="notice-search-field">
          <FiSearch aria-hidden="true" />
          <input
            id="board-search"
            type="search"
            placeholder="Search notices"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="campus-icon" aria-label="Search notices">
            <FiArrowRight />
          </button>
        </span>
      </div>
      <button
        type="button"
        className="board-filter-toggle campus-action"
        aria-expanded={open}
        aria-controls="board-more-filters"
        onClick={() => setOpen((v) => !v)}
      >
        <FiSliders aria-hidden="true" />
        Filters{active ? " (" + active + ")" : ""}
      </button>
      <div
        className="board-more-filters"
        id="board-more-filters"
        data-open={open}
      >
        <div>
          <label htmlFor="board-category">Category</label>
          <select
            id="board-category"
            value={query.category}
            onChange={(e) => update({ category: e.target.value })}
          >
            <option value="">All categories</option>
            {query.category &&
              !categories.some((c) => String(c.id) === query.category) && (
                <option value={query.category}>Selected category</option>
              )}
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="board-date">Published on</label>
          <input
            id="board-date"
            type="date"
            value={query.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </div>
      </div>
      {categoryState === "error" && (
        <div className="board-filter-status" role="status">
          Categories couldn’t load.{" "}
          <button
            type="button"
            className="campus-text-action"
            onClick={retryCategories}
          >
            Retry categories
          </button>
        </div>
      )}
    </form>
  );
}
