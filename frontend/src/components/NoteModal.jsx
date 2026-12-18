import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Pin,
  Eye,
  Edit3,
  Check,
  Plus,
  FileDown,
  Trash2,
  Bold,
  Italic,
  List,
  Heading1,
  Code,
  AlertCircle,
} from 'lucide-react';
import MarkdownPreview from './MarkdownPreview';

export const PASTEL_COLOURS = [
  { hex: '#FEF3C7', name: 'Butter' },
  { hex: '#DBEAFE', name: 'Sky' },
  { hex: '#FCE7F3', name: 'Blossom' },
  { hex: '#D1FAE5', name: 'Mint' },
  { hex: '#EDE9FE', name: 'Lavender' },
  { hex: '#FFEDD5', name: 'Peach' },
  { hex: '#FFFFFF', name: 'White' },
];

export default function NoteModal({
  isOpen,
  note,
  onClose,
  onSave,
  onDelete,
  onExportPDF,
  existingTags = [],
}) {
  const isEditing = Boolean(note && note.id);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [colour, setColour] = useState('#FEF3C7');
  const [pinned, setPinned] = useState(false);
  const [mode, setMode] = useState('edit'); // 'edit' | 'preview'
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const titleInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      if (note) {
        setTitle(note.title || '');
        setContent(note.content || '');
        setTags(Array.isArray(note.tags) ? note.tags : []);
        setColour(note.colour || '#FEF3C7');
        setPinned(Boolean(note.pinned));
      } else {
        setTitle('');
        setContent('');
        setTags([]);
        setColour('#FEF3C7');
        setPinned(false);
      }
      setTagInput('');
      setMode('edit');
      setError('');
      setSaving(false);

      setTimeout(() => {
        titleInputRef.current?.focus();
      }, 40);
    }
  }, [isOpen, note]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const addTag = (raw) => {
    const cleaned = raw.trim().replace(/^#/, '');
    if (cleaned && !tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput('');
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTag(tagInput);
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const removeTag = (tagToRemove) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const insertMarkdown = (prefix, suffix = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end);
    const nextContent =
      content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(nextContent);
    setTimeout(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursor, cursor);
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Note title is required and cannot be empty.');
      titleInputRef.current?.focus();
      return;
    }

    // Commit any pending tag text typed without pressing Enter
    let finalTags = [...tags];
    if (tagInput.trim()) {
      const pending = tagInput.trim().replace(/^#/, '');
      if (pending && !finalTags.includes(pending)) {
        finalTags.push(pending);
      }
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        id: note?.id,
        title: title.trim(),
        content,
        tags: finalTags,
        colour,
        pinned,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save note.');
      setSaving(false);
    }
  };

  const suggestedTags = existingTags.filter((t) => !tags.includes(t)).slice(0, 6);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-modal-title"
    >
      <div
        className="modal-panel"
        style={{ '--modal-tint': colour }}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="modal-header" style={{ backgroundColor: colour }}>
            <div className="modal-header-left">
              <span id="note-modal-title" className="modal-badge">
                {isEditing ? 'Edit Note' : 'New Note'}
              </span>
              <div className="colour-picker" role="radiogroup" aria-label="Note colour">
                {PASTEL_COLOURS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`colour-swatch ${colour === c.hex ? 'colour-swatch--active' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => setColour(c.hex)}
                    title={c.name}
                    aria-label={`${c.name} colour`}
                    aria-checked={colour === c.hex}
                    role="radio"
                  >
                    {colour === c.hex && <Check size={12} strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-header-right">
              <button
                type="button"
                className={`icon-btn icon-btn--lg ${pinned ? 'icon-btn--pinned' : ''}`}
                onClick={() => setPinned((p) => !p)}
                title={pinned ? 'Unpin note' : 'Pin note to top'}
                aria-label={pinned ? 'Unpin note' : 'Pin note'}
              >
                <Pin size={17} fill={pinned ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--lg"
                onClick={onClose}
                title="Close (Esc)"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="modal-body">
            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-field">
              <input
                ref={titleInputRef}
                type="text"
                className="modal-title-input"
                placeholder="Note title..."
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                maxLength={140}
                aria-label="Note title"
              />
            </div>

            <div className="editor-toolbar">
              <div className="mode-switch" role="tablist" aria-label="Editor mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'edit'}
                  className={`mode-tab ${mode === 'edit' ? 'mode-tab--active' : ''}`}
                  onClick={() => setMode('edit')}
                >
                  <Edit3 size={14} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'preview'}
                  className={`mode-tab ${mode === 'preview' ? 'mode-tab--active' : ''}`}
                  onClick={() => setMode('preview')}
                >
                  <Eye size={14} />
                  <span>Preview</span>
                </button>
              </div>

              {mode === 'edit' && (
                <div className="md-format-bar" aria-label="Markdown formatting helpers">
                  <button
                    type="button"
                    className="md-tool-btn"
                    onClick={() => insertMarkdown('# ')}
                    title="Heading"
                    aria-label="Insert heading"
                  >
                    <Heading1 size={14} />
                  </button>
                  <button
                    type="button"
                    className="md-tool-btn"
                    onClick={() => insertMarkdown('**', '**')}
                    title="Bold"
                    aria-label="Bold text"
                  >
                    <Bold size={14} />
                  </button>
                  <button
                    type="button"
                    className="md-tool-btn"
                    onClick={() => insertMarkdown('*', '*')}
                    title="Italic"
                    aria-label="Italic text"
                  >
                    <Italic size={14} />
                  </button>
                  <button
                    type="button"
                    className="md-tool-btn"
                    onClick={() => insertMarkdown('- ')}
                    title="Bullet list"
                    aria-label="Insert bullet list"
                  >
                    <List size={14} />
                  </button>
                  <button
                    type="button"
                    className="md-tool-btn"
                    onClick={() => insertMarkdown('`', '`')}
                    title="Inline code"
                    aria-label="Insert code"
                  >
                    <Code size={14} />
                  </button>
                </div>
              )}
            </div>

            {mode === 'edit' ? (
              <textarea
                ref={textareaRef}
                className="modal-textarea"
                placeholder={'Write your note in Markdown...\n\nExample:\n# Groceries\n- Milk\n- Bread\n- **Eggs**'}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={10}
                aria-label="Note content in Markdown"
              />
            ) : (
              <div className="modal-preview-pane">
                <MarkdownPreview content={content} />
              </div>
            )}

            <div className="tags-editor">
              <div className="tags-input-wrap">
                {tags.map((tag) => (
                  <span key={tag} className="tag-pill">
                    <span>#{tag}</span>
                    <button
                      type="button"
                      className="tag-pill-remove"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  className="tag-text-input"
                  placeholder="Add tag and press Enter..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  aria-label="Add tag"
                />
                {tagInput.trim() && (
                  <button
                    type="button"
                    className="tag-add-btn"
                    onClick={() => addTag(tagInput)}
                  >
                    <Plus size={13} /> Add
                  </button>
                )}
              </div>

              {suggestedTags.length > 0 && (
                <div className="tag-suggestions">
                  <span className="tag-suggestions-label">Quick add:</span>
                  {suggestedTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="tag-suggestion-chip"
                      onClick={() => addTag(t)}
                    >
                      + {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <div className="modal-footer-left">
              {isEditing && (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost-danger"
                    onClick={() => {
                      onDelete(note);
                      onClose();
                    }}
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() =>
                      onExportPDF({
                        ...note,
                        title: title.trim() || note.title,
                        content,
                        tags,
                        pinned,
                      })
                    }
                  >
                    <FileDown size={15} />
                    <span>PDF</span>
                  </button>
                </>
              )}
            </div>

            <div className="modal-footer-right">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Note'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
