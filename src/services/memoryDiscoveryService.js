const normalize = value => String(value || '').toLocaleLowerCase();

const tokenize = value =>
  normalize(value)
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/[\s-]+/)
    .filter(word => word.length > 1);

/**
 * Read-only, on-device retrieval over records that CHERRY has already
 * decrypted for the signed-in owner. No database writes or network calls.
 */
export function searchLocalMemories({ query, memories = [], collections = [], limit = 12 }) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  const words = [...new Set(tokenize(cleanQuery))];
  const phrase = normalize(cleanQuery);
  const collectionNames = new Map(
    collections.map(collection => [collection.id, collection.name || ''])
  );

  return memories
    .map(memory => {
      const relatedCollections = collections.filter(collection =>
        (collection.memoryIds || []).includes(memory.id)
      );
      const fields = {
        title: normalize(memory.title),
        description: normalize(memory.description),
        location: normalize(memory.location),
        date: normalize(`${memory.date || ''} ${memory.createdAt || ''}`),
        collections: normalize(
          relatedCollections
            .map(collection => collectionNames.get(collection.id))
            .join(' ')
        )
      };
      const weights = {
        title: 5,
        location: 4,
        collections: 4,
        description: 2,
        date: 2
      };
      let score = 0;
      const matchedFields = new Set();

      if (phrase.length > 2) {
        for (const [field, value] of Object.entries(fields)) {
          if (value.includes(phrase)) {
            score += weights[field] * 2;
            matchedFields.add(field);
          }
        }
      }

      for (const word of words) {
        for (const [field, value] of Object.entries(fields)) {
          if (value.includes(word)) {
            score += weights[field];
            matchedFields.add(field);
          }
        }
      }

      return {
        memory,
        score,
        matchedFields: [...matchedFields]
      };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(b.memory.date || b.memory.createdAt || '')
        .localeCompare(String(a.memory.date || a.memory.createdAt || ''));
    })
    .slice(0, Math.max(1, Math.min(Number(limit) || 12, 50)));
}

export function getLocalMemoryDetails(memoryId, memories = []) {
  const memory = memories.find(item => String(item.id) === String(memoryId));
  if (!memory) return null;

  // Keep the retrieval boundary explicit: return only the selected source
  // record's readable fields, never ownership or encryption metadata.
  return {
    id: memory.id,
    title: memory.title || '',
    description: memory.description || '',
    date: memory.date || memory.createdAt || '',
    location: memory.location || ''
  };
}
