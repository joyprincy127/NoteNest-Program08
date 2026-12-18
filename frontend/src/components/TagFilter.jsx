import React from 'react';
import { Tag } from 'lucide-react';

export default function TagFilter({
  tags,
  selectedTag,
  onSelectTag,
  totalCount,
  filteredCount,
  pinnedCount,
}) {
  return (
    <section className="filter-bar" aria-label="Filter notes by tag">
      <div className="tag-chips-scroll">
        <button
          type="button"
          className={`tag-chip ${selectedTag === 'ALL' ? 'tag-chip--active' : ''}`}
          onClick={() => onSelectTag('ALL')}
        >
          <span>All Notes</span>
          <span className="tag-chip-count">{totalCount}</span>
        </button>

        {tags.map(({ name, count }) => (
          <button
            key={name}
            type="button"
            className={`tag-chip ${selectedTag === name ? 'tag-chip--active' : ''}`}
            onClick={() => onSelectTag(selectedTag === name ? 'ALL' : name)}
          >
            <Tag size={12} />
            <span>{name}</span>
            <span className="tag-chip-count">{count}</span>
          </button>
        ))}
      </div>

      <div className="stats-summary">
        <span>
          Showing <strong>{filteredCount}</strong> of {totalCount}
        </span>
        {pinnedCount > 0 && (
          <span className="stats-dot">• {pinnedCount} pinned</span>
        )}
      </div>
    </section>
  );
}
