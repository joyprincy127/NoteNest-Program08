import React from 'react';
import {
  Plus,
  Search,
  Download,
  X,
  StickyNote,
  Wifi,
  WifiOff,
} from 'lucide-react';

export default function Header({
  searchQuery,
  onSearchChange,
  onCreateNote,
  onExportAll,
  notesCount,
  isConnected,
}) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-logo" aria-hidden="true">
            <StickyNote size={22} strokeWidth={2.3} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1 className="brand-title">NoteNest</h1>
              <span
                className={`sync-pill ${isConnected ? 'sync-pill--online' : 'sync-pill--offline'}`}
                title={
                  isConnected
                    ? 'Real-time Socket.IO sync active'
                    : 'Reconnecting to sync server...'
                }
              >
                {isConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span>{isConnected ? 'Live Sync' : 'Offline'}</span>
              </span>
            </div>
            <p className="brand-subtitle">AI-Assisted Markdown Workspace</p>
          </div>
        </div>

        <div className="search-wrapper">
          <Search size={17} className="search-icon" aria-hidden="true" />
          <input
            type="text"
            className="search-input"
            placeholder="Search notes by title, content, or tag..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search notes"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              title="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onExportAll}
            disabled={notesCount === 0}
            title="Download all notes as a single Markdown (.md) file"
          >
            <Download size={16} />
            <span className="btn-label-desktop">Export All (.md)</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onCreateNote}
          >
            <Plus size={18} strokeWidth={2.4} />
            <span>New Note</span>
          </button>
        </div>
      </div>
    </header>
  );
}
