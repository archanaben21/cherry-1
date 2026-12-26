import { useState } from 'react';
import { ArrowUpRight, Search, Sparkles } from 'lucide-react';
import { searchLocalMemories } from '../services/memoryDiscoveryService';

const suggestions = [
  'University memories',
  'Trips by the lake',
  'Memories from 2024'
];

function describeMatches(fields) {
  const labels = {
    title: 'title',
    description: 'story',
    location: 'place',
    date: 'date',
    collections: 'chapter'
  };
  return fields.map(field => labels[field]).filter(Boolean).join(', ');
}

export default function MemoryAssistant({ memories, collections, onOpenMemory }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searched, setSearched] = useState(false);

  function runSearch(value = query) {
    const nextQuery = value.trim();
    setQuery(nextQuery);
    setSearched(Boolean(nextQuery));
    setResults(nextQuery
      ? searchLocalMemories({ query: nextQuery, memories, collections })
      : null);
  }

  return (
    <section className="memory-assistant" aria-label="Memory discovery">
      <div className="memory-assistant-heading">
        <div className="memory-assistant-mark"><Sparkles size={18} /></div>
        <div>
          <h2>Rediscover a moment</h2>
          <p>Search your unlocked memories on this device.</p>
        </div>
      </div>

      <form className="memory-assistant-form" onSubmit={event => {
        event.preventDefault();
        runSearch();
      }}>
        <Search size={18} aria-hidden="true" />
        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Try a place, person, year, or feeling…"
          aria-label="Search your memories"
        />
        <button type="submit" disabled={!query.trim()} aria-label="Search memories">
          <ArrowUpRight size={18} />
        </button>
      </form>

      {!searched && (
        <div className="memory-assistant-suggestions" aria-label="Search suggestions">
          {suggestions.map(suggestion => (
            <button type="button" key={suggestion} onClick={() => runSearch(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {searched && results?.length > 0 && (
        <div className="memory-assistant-results" aria-live="polite">
          <p className="memory-assistant-result-count">
            {results.length} {results.length === 1 ? 'memory' : 'memories'} found on this device
          </p>
          {results.map(({ memory, matchedFields }) => (
            <button
              type="button"
              className="memory-assistant-result"
              key={memory.id}
              onClick={() => onOpenMemory(memory)}
            >
              <span className="memory-assistant-result-image">
                {memory.photo
                  ? <img src={memory.photo} alt="" loading="lazy" />
                  : <Sparkles size={17} />}
              </span>
              <span className="memory-assistant-result-copy">
                <strong>{memory.title || 'Untitled memory'}</strong>
                <small>{[memory.location, memory.date].filter(Boolean).join(' · ') || 'Saved memory'}</small>
                <small className="memory-assistant-match">Matched {describeMatches(matchedFields)}</small>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {searched && !results?.length && (
        <p className="memory-assistant-no-results" aria-live="polite">
          No matching memories found. Try a place, title, year, or a word from the story.
        </p>
      )}

      <p className="memory-assistant-privacy">Private search · Nothing is sent to an AI service.</p>
    </section>
  );
}
