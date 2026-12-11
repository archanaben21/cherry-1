
import {
  Search,
  Plus,
  ChevronRight,
  Pencil,
  Trash2,
  CalendarDays,
  Images,
  MapPin,
  NotebookPen,
  FolderHeart,
  ArrowUpRight,
  Heart,
  ImagePlus
} from 'lucide-react';

function getNoteText(note) {
  return note?.content || note?.body || note?.description || '';
}

function getCollectionName(collection) {
  return collection?.name || collection?.title || 'Untitled collection';
}

function getMemoryDate(memory) {
  return memory?.date || memory?.createdAt || 'A special moment';
}

export default function HomeDashboard({
  memories = [],
  filteredMemories,
  notes = [],
  collections = [],
  search = '',
  setSearch = () => {},
  onNavigate = () => {},
  onAddMemory = () => {},
  onEditMemory = () => {},
  onDeleteMemory = () => {}
}) {
  const visibleMemories = Array.isArray(filteredMemories)
    ? filteredMemories
    : memories;

  const recentMemories = visibleMemories.slice(0, 6);
  const recentNotes = [...notes].slice(0, 3);
  const featuredCollections = [...collections].slice(0, 3);

  return (
    <main className="cherry-home">

      {/* SEARCH */}
      <section className="cherry-home-search">
        <Search size={18} />

        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search memories, places, notes..."
          aria-label="Search your collection"
        />

        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </section>

      {/* MY MEMORIES */}
      <section className="cherry-home-section">
        <div className="cherry-home-section-heading">
          <div>
            <h2>My Memories</h2>
          </div>

          <button
            type="button"
            className="cherry-home-text-link"
            onClick={() => onNavigate('explore')}
          >
            View all <ArrowUpRight size={15} />
          </button>
        </div>

        {recentMemories.length > 0 ? (
          <div className="cherry-home-memory-gallery">
            {recentMemories.map((item, index) => (
              <article className="cherry-home-memory-card" key={item.id}>
                <div className="cherry-home-memory-photo">
                  {item.photo ? (
                    <img
                      src={item.photo}
                      alt={item.title || 'Memory'}
                      loading={index > 2 ? 'lazy' : 'eager'}
                    />
                  ) : (
                    <div className="cherry-home-photo-placeholder">
                      <ImagePlus size={27} />
                    </div>
                  )}

                  <span className="cherry-home-memory-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="cherry-home-memory-actions">
                    <button
                      type="button"
                      onClick={() => onEditMemory(item)}
                      aria-label={`Edit ${item.title || 'memory'}`}
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteMemory(item.id)}
                      aria-label={`Delete ${item.title || 'memory'}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="cherry-home-memory-overlay">
                    <span>{item.title || 'Untitled memory'}</span>

                    {item.location && (
                      <small>
                        <MapPin size={11} />
                        {item.location}
                      </small>
                    )}
                  </div>
                </div>

                <div className="cherry-home-memory-meta">
                  <CalendarDays size={12} />
                  <span>{getMemoryDate(item)}</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cherry-home-empty">
            <div className="cherry-home-empty-icon">
              <Images size={27} />
            </div>

            <h3>
              {search ? 'No matching memories' : 'Your memories start here'}
            </h3>

            <p>
              {search
                ? 'Try another search to find a special moment.'
                : 'Save your favourite photographs and little moments here.'}
            </p>

            {!search && (
              <button
                type="button"
                className="cherry-home-primary"
                onClick={onAddMemory}
              >
                <Plus size={16} />
                Add your first memory
              </button>
            )}
          </div>
        )}
      </section>

      {/* MY COLLECTIONS */}
      <section className="cherry-home-section">
        <div className="cherry-home-section-heading">
          <div>
            <h2>My Collections</h2>
          </div>

          <button
            type="button"
            className="cherry-home-text-link"
            onClick={() => onNavigate('explore')}
          >
            View all <ArrowUpRight size={15} />
          </button>
        </div>

        {featuredCollections.length > 0 ? (
          <div className="cherry-home-collection-grid">
            {featuredCollections.map((collection, index) => (
              <button
                type="button"
                className={`cherry-home-collection-card collection-tone-${index + 1}`}
                key={collection.id || collection.name || index}
                onClick={() => onNavigate('explore')}
              >
                <span className="cherry-home-collection-icon">
                  {index === 0 && <FolderHeart size={21} />}
                  {index === 1 && <Images size={21} />}
                  {index === 2 && <Heart size={21} />}
                </span>

                <strong>{getCollectionName(collection)}</strong>

                <small>
                  {collection.memories?.length ??
                    collection.memoryIds?.length ??
                    collection.items?.length ??
                    0} memories
                </small>

                <ChevronRight
                  className="cherry-home-collection-arrow"
                  size={16}
                />
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            className="cherry-home-create-collection"
            onClick={() => onNavigate('explore')}
          >
            <Plus size={18} />
            Create your first collection
            <ChevronRight size={17} />
          </button>
        )}
      </section>

      {/* RECENT NOTES */}
      <section className="cherry-home-section cherry-home-notes-section">
        <div className="cherry-home-section-heading">
          <div>
            <h2>Recent Notes</h2>
          </div>

          <button
            type="button"
            className="cherry-home-text-link"
            onClick={() => onNavigate('notes')}
          >
            View all <ArrowUpRight size={15} />
          </button>
        </div>

        {recentNotes.length > 0 ? (
          <div className="cherry-home-notes-list">
            {recentNotes.map((note, index) => (
              <button
                type="button"
                className="cherry-home-note-card"
                key={note.id || index}
                onClick={() => onNavigate('notes')}
              >
                <span className="cherry-home-note-icon">
                  <NotebookPen size={19} />
                </span>

                <span className="cherry-home-note-copy">
                  <strong>{note.title || 'Untitled note'}</strong>
                  <small>
                    {getNoteText(note).slice(0, 100) ||
                      'A thought worth keeping.'}
                  </small>
                </span>

                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            className="cherry-home-create-collection"
            onClick={() => onNavigate('notes')}
          >
            <NotebookPen size={18} />
            Start writing a note
            <ChevronRight size={17} />
          </button>
        )}
      </section>

    </main>
  );
}
