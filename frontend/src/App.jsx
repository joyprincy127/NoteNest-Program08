import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { Pin, Sparkles, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import Header from './components/Header';
import TagFilter from './components/TagFilter';
import NoteCard from './components/NoteCard';
import NoteModal from './components/NoteModal';
import { exportNoteToPDF, exportAllNotesToMarkdown } from './utils/exportUtils';

const API_BASE = import.meta.env.VITE_API_URL || '';

function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [isConnected, setIsConnected] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const editingNoteRef = useRef(null);

  useEffect(() => {
    editingNoteRef.current = modalOpen ? editingNote : null;
  }, [modalOpen, editingNote]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchNotes = useCallback(async () => {
    try {
      setFetchError('');
      const res = await fetch(`${API_BASE}/notes`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Failed to load notes (${res.status})`);
      }
      const data = await res.json();
      setNotes(sortNotes(Array.isArray(data) ? data : []));
    } catch (err) {
      setFetchError(err.message || 'Unable to connect to the NoteNest server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // Real-time Socket.IO synchronization
  useEffect(() => {
    const socket = io(API_BASE || undefined, {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      setIsConnected(true);
      fetchNotes();
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('note:created', (newNote) => {
      setNotes((prev) => {
        if (prev.some((n) => n.id === newNote.id)) {
          return sortNotes(prev.map((n) => (n.id === newNote.id ? newNote : n)));
        }
        return sortNotes([newNote, ...prev]);
      });
    });

    socket.on('note:updated', (updatedNote) => {
      setNotes((prev) => {
        const exists = prev.some((n) => n.id === updatedNote.id);
        const next = exists
          ? prev.map((n) => (n.id === updatedNote.id ? updatedNote : n))
          : [updatedNote, ...prev];
        return sortNotes(next);
      });
    });

    socket.on('note:deleted', ({ id }) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      setDeleteTarget((prev) => (prev && prev.id === id ? null : prev));
      if (editingNoteRef.current && editingNoteRef.current.id === id) {
        setModalOpen(false);
        setEditingNote(null);
        showToast('The note you were editing was deleted in another tab.', 'error');
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [fetchNotes, showToast]);

  // Compute unique tags with counts
  const tagStats = useMemo(() => {
    const counts = new Map();
    for (const note of notes) {
      if (Array.isArray(note.tags)) {
        for (const tag of note.tags) {
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [notes]);

  // Reset selected tag if that tag no longer exists
  useEffect(() => {
    if (
      selectedTag !== 'ALL' &&
      !tagStats.some((t) => t.name === selectedTag)
    ) {
      setSelectedTag('ALL');
    }
  }, [tagStats, selectedTag]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const matchesTag =
        selectedTag === 'ALL' ||
        (Array.isArray(note.tags) && note.tags.includes(selectedTag));
      if (!matchesTag) return false;

      if (!q) return true;
      const inTitle = note.title?.toLowerCase().includes(q);
      const inContent = note.content?.toLowerCase().includes(q);
      const inTags =
        Array.isArray(note.tags) &&
        note.tags.some((t) => t.toLowerCase().includes(q));
      return inTitle || inContent || inTags;
    });
  }, [notes, searchQuery, selectedTag]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => n.pinned),
    [filteredNotes]
  );
  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !n.pinned),
    [filteredNotes]
  );

  const handleOpenCreate = () => {
    setEditingNote(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (note) => {
    setEditingNote(note);
    setModalOpen(true);
  };

  const handleSaveNote = async (payload) => {
    const isUpdate = Boolean(payload.id);
    const url = isUpdate
      ? `${API_BASE}/notes/${payload.id}`
      : `${API_BASE}/notes`;
    const method = isUpdate ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        content: payload.content,
        tags: payload.tags,
        colour: payload.colour,
        pinned: payload.pinned,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save note.');
    }

    setNotes((prev) => {
      const exists = prev.some((n) => n.id === data.id);
      const next = exists
        ? prev.map((n) => (n.id === data.id ? data : n))
        : [data, ...prev];
      return sortNotes(next);
    });

    showToast(isUpdate ? 'Note updated' : 'Note created');
  };

  const handleTogglePin = async (note) => {
    try {
      const res = await fetch(`${API_BASE}/notes/${note.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: !note.pinned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update pin status.');
      }
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === data.id ? data : n)))
      );
      showToast(data.pinned ? 'Note pinned to top' : 'Note unpinned');
    } catch (err) {
      showToast(err.message || 'Could not update note.', 'error');
    }
  };

  const confirmDeleteNote = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    try {
      const res = await fetch(`${API_BASE}/notes/${target.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete note.');
      }
      setNotes((prev) => prev.filter((n) => n.id !== target.id));
      showToast('Note deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete note.', 'error');
    }
  };

  const handleExportPDF = (note) => {
    try {
      exportNoteToPDF(note);
      showToast(`Exported "${note.title}" as PDF`);
    } catch (err) {
      showToast('Failed to export PDF.', 'error');
    }
  };

  const handleExportAllMarkdown = () => {
    if (notes.length === 0) return;
    try {
      exportAllNotesToMarkdown(notes);
      showToast(`Downloaded ${notes.length} note${notes.length === 1 ? '' : 's'} as Markdown`);
    } catch (err) {
      showToast('Failed to export Markdown file.', 'error');
    }
  };

  return (
    <div className="app-shell">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onCreateNote={handleOpenCreate}
        onExportAll={handleExportAllMarkdown}
        notesCount={notes.length}
        isConnected={isConnected}
      />

      <main className="main-content">
        <TagFilter
          tags={tagStats}
          selectedTag={selectedTag}
          onSelectTag={setSelectedTag}
          totalCount={notes.length}
          filteredCount={filteredNotes.length}
          pinnedCount={notes.filter((n) => n.pinned).length}
        />

        {fetchError && (
          <div className="banner-error" role="alert">
            <AlertTriangle size={18} />
            <span>{fetchError}</span>
            <button type="button" className="btn btn-secondary" onClick={fetchNotes}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="notes-grid" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="note-skeleton" />
            ))}
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Sparkles size={28} />
            </div>
            <h2>
              {notes.length === 0
                ? 'Your NoteNest workspace is empty'
                : 'No matching notes found'}
            </h2>
            <p>
              {notes.length === 0
                ? 'Create your first Markdown note to start organizing ideas in real time.'
                : 'Try adjusting your search query or clearing the active tag filter.'}
            </p>
            {notes.length === 0 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenCreate}
              >
                Create First Note
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedTag('ALL');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="notes-sections">
            {pinnedNotes.length > 0 && (
              <section aria-label="Pinned notes">
                <div className="section-label">
                  <Pin size={13} />
                  <span>Pinned</span>
                </div>
                <div className="notes-grid">
                  {pinnedNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onEdit={handleOpenEdit}
                      onDelete={setDeleteTarget}
                      onTogglePin={handleTogglePin}
                      onExportPDF={handleExportPDF}
                      onTagClick={setSelectedTag}
                    />
                  ))}
                </div>
              </section>
            )}

            {regularNotes.length > 0 && (
              <section aria-label="All notes">
                {pinnedNotes.length > 0 && (
                  <div className="section-label">
                    <span>Other Notes</span>
                  </div>
                )}
                <div className="notes-grid">
                  {regularNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onEdit={handleOpenEdit}
                      onDelete={setDeleteTarget}
                      onTogglePin={handleTogglePin}
                      onExportPDF={handleExportPDF}
                      onTagClick={setSelectedTag}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <NoteModal
        isOpen={modalOpen}
        note={editingNote}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveNote}
        onDelete={setDeleteTarget}
        onExportPDF={handleExportPDF}
        existingTags={tagStats.map((t) => t.name)}
      />

      {deleteTarget && (
        <div
          className="modal-backdrop"
          onClick={() => setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 id="delete-confirm-title">Delete note?</h3>
            <p>
              Are you sure you want to delete{' '}
              <strong>&ldquo;{deleteTarget.title}&rdquo;</strong>? This action
              syncs immediately across all open tabs and cannot be undone.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDeleteNote}
              >
                Delete Note
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`toast toast--${toast.type}`}
          role="status"
          aria-live="polite"
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={16} />
          ) : (
            <CheckCircle2 size={16} />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
