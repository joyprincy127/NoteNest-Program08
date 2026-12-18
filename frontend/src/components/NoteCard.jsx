import React from 'react';
import {
  Pin,
  Pencil,
  Trash2,
  FileDown,
  Clock,
} from 'lucide-react';
import MarkdownPreview from './MarkdownPreview';

function formatDate(isoString) {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function NoteCard({
  note,
  onEdit,
  onDelete,
  onTogglePin,
  onExportPDF,
  onTagClick,
}) {
  return (
    <article
      className={`note-card ${note.pinned ? 'note-card--pinned' : ''}`}
      style={{ backgroundColor: note.colour || '#FEF3C7' }}
      onClick={() => onEdit(note)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) {
          onEdit(note);
        }
      }}
      aria-label={`Note: ${note.title}`}
    >
      <div className="note-card-header">
        <h3 className="note-card-title">{note.title}</h3>
        <div
          className="note-card-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={`icon-btn ${note.pinned ? 'icon-btn--pinned' : ''}`}
            onClick={() => onTogglePin(note)}
            title={note.pinned ? 'Unpin note' : 'Pin note to top'}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          >
            <Pin size={15} fill={note.pinned ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(note)}
            title="Edit note"
            aria-label="Edit note"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => onExportPDF(note)}
            title="Export as PDF"
            aria-label="Export note as PDF"
          >
            <FileDown size={15} />
          </button>

          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={() => onDelete(note)}
            title="Delete note"
            aria-label="Delete note"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="note-card-body">
        <MarkdownPreview content={note.content} compact />
      </div>

      <div className="note-card-footer">
        <div
          className="note-card-tags"
          onClick={(e) => e.stopPropagation()}
        >
          {Array.isArray(note.tags) &&
            note.tags.slice(0, 4).map((tag) => (
              <button
                key={tag}
                type="button"
                className="note-tag"
                onClick={() => onTagClick(tag)}
                title={`Filter by #${tag}`}
              >
                #{tag}
              </button>
            ))}
          {Array.isArray(note.tags) && note.tags.length > 4 && (
            <span className="note-tag-more">+{note.tags.length - 4}</span>
          )}
        </div>

        <span className="note-card-date" title={new Date(note.createdAt).toLocaleString()}>
          <Clock size={12} />
          <span>{formatDate(note.createdAt)}</span>
        </span>
      </div>
    </article>
  );
}
