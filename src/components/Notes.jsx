
import { useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  NotebookPen,
  X,
  Clock3,
  FileText,
  LockKeyhole
} from 'lucide-react';

import '../styles/cherry-notes.css';

function formatDate(date) {
  if (!date) return 'Recently created';

  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function isSealed(note) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  return Boolean(
    note.availableAt &&
    new Date(`${note.availableAt}T00:00:00`).getTime() > todayStart.getTime()
  );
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
  const [activeCategory, setActiveCategory] = useState('All');
  const categories = ['All', 'Thoughts', 'Ideas', 'Diary'];
  const visibleNotes = filteredNotes.filter(note =>
    activeCategory === 'All' || (note.category || 'Thoughts') === activeCategory
  );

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

      <nav className="notes-category-tabs" aria-label="Note categories">
        {categories.map(category => (
          <button
            key={category}
            type="button"
            className={activeCategory === category ? 'active' : ''}
            aria-pressed={activeCategory === category}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </nav>

      {visibleNotes.length > 0 ? (
        <section className="cherry-notes-grid">
          {visibleNotes.map((note, index) => {
            const sealed = isSealed(note);

            return (
            <article
              className={`cherry-note-card note-colour-${index % 4}${sealed ? ' future-note' : ''}`}
              key={note.id}
            >
              <div className="cherry-note-card-top">
                <div className="note-card-icon">
                  {sealed ? <LockKeyhole size={17} /> : <FileText size={17} />}
                </div>

                <div className="note-card-actions">
                  <button
                    type="button"
                    onClick={() => onEditNote(note)}
                    aria-label={`Edit ${note.title}`}
                    title="Edit note"
                    disabled={sealed}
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
                disabled={sealed}
              >
                <h3>{note.title || 'Untitled note'}</h3>

                <p>
                  {sealed
                    ? `Sealed until ${formatDate(note.availableAt)}`
                    : note.content || 'An empty note. Add your thoughts here.'}
                </p>
              </button>

              <div className="note-card-footer">
                <span>
                  <Clock3 size={14} />
                  {formatDate(note.updatedAt || note.createdAt)}
                </span>

                {sealed ? (
                  <span className="note-open-link">Sealed letter</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEditNote(note)}
                    className="note-open-link"
                  >
                    Open note
                  </button>
                )}
              </div>
            </article>
            );
          })}
        </section>
      ) : (
        <section className="notes-empty-state">
          <div className="notes-empty-icon">
            <NotebookPen size={34} strokeWidth={1.3} />
          </div>

          <h2>
          {search ? 'No notes found' : activeCategory === 'All' ? 'Your notebook is waiting.' : `No ${activeCategory.toLowerCase()} yet`}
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
