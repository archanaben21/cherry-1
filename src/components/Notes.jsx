
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  NotebookPen,
  X,
  Clock3,
  FileText
} from 'lucide-react';

import '../styles/cherry-notes.css';

function formatDate(date) {
  if (!date) return 'Recently created';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export default function Notes({
  notes = [],
  filteredNotes = [],
  search,
  setSearch,
  onAddNote,
  onEditNote,
  onDeleteNote
}) {
  return (
    <div className="cherry-notes-page">

      <section className="notes-toolbar">
        <div className="notes-results">
          <span className="notes-count">
            {notes.length}
          </span>
          <span>
            {notes.length === 1 ? 'saved note' : 'saved notes'}
          </span>
        </div>

        <div className="notes-toolbar-actions">
          <div className="notes-search">
            <Search size={18} />

            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Find a note..."
              aria-label="Search notes"
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="notes-add-button"
            onClick={onAddNote}
          >
            <Plus size={19} />
            <span>New Note</span>
          </button>
        </div>
      </section>

      {filteredNotes.length > 0 ? (
        <section className="cherry-notes-grid">
          {filteredNotes.map((note, index) => (
            <article
              className={`cherry-note-card note-colour-${index % 4}`}
              key={note.id}
            >
              <div className="cherry-note-card-top">
                <div className="note-card-icon">
                  <FileText size={17} />
                </div>

                <div className="note-card-actions">
                  <button
                    type="button"
                    onClick={() => onEditNote(note)}
                    aria-label={`Edit ${note.title}`}
                    title="Edit note"
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`Delete ${note.title}`}
                    title="Delete note"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="note-card-content"
                onClick={() => onEditNote(note)}
              >
                <h3>{note.title || 'Untitled note'}</h3>

                <p>
                  {note.content || 'An empty note. Add your thoughts here.'}
                </p>
              </button>

              <div className="note-card-footer">
                <span>
                  <Clock3 size={14} />
                  {formatDate(note.updatedAt || note.createdAt)}
                </span>

                <button
                  type="button"
                  onClick={() => onEditNote(note)}
                  className="note-open-link"
                >
                  Open note
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="notes-empty-state">
          <div className="notes-empty-icon">
            <NotebookPen size={34} strokeWidth={1.3} />
          </div>

          <h2>
            {search ? 'No notes found' : 'Your notebook is waiting.'}
          </h2>

          <p>
            {search
              ? 'Try another search term.'
              : 'Start with a thought, an idea or something you want to remember.'}
          </p>

          {search ? (
            <button
              type="button"
              className="notes-secondary-button"
              onClick={() => setSearch('')}
            >
              Clear search
            </button>
          ) : (
            <button
              type="button"
              className="notes-add-button"
              onClick={onAddNote}
            >
              <Plus size={18} />
              Write your first note
            </button>
          )}
        </section>
      )}

    </div>
  );
}
