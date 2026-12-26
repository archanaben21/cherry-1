import { CalendarDays, LockKeyhole, MailOpen, Plus } from 'lucide-react';

function letterIsSealed(letter) {
  if (!letter.availableAt) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${letter.availableAt}T00:00:00`).getTime() > today.getTime();
}

function formatUnlockDate(value) {
  if (!value) return 'Available now';
  const date = new Date(`${value}T12:00:00`);
  return `Available on ${date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })}`;
}

export default function FutureLetters({ notes = [], onAdd, onEdit }) {
  const letters = notes
    .filter(note => Boolean(note.availableAt))
    .sort((a, b) => String(a.availableAt).localeCompare(String(b.availableAt)));

  return (
    <main className="future-letters-page">
      <section className="future-letters-intro">
        <div className="future-letters-intro-icon"><MailOpen size={23} /></div>
        <div>
          <span className="future-letters-eyebrow">A NOTE FOR ANOTHER DAY</span>
          <h2>Future Letters</h2>
          <p>Write to the person you are becoming. Your letter opens on the date you choose.</p>
        </div>
        <button type="button" className="future-letters-add" onClick={onAdd}>
          <Plus size={17} />
          <span>Write a letter</span>
        </button>
      </section>

      {letters.length ? (
        <section className="future-letters-list" aria-label="Your future letters">
          {letters.map(letter => {
            const sealed = letterIsSealed(letter);

            return (
              <article className="future-letter-card" key={letter.id}>
                <div className="future-letter-symbol">
                  {sealed ? <LockKeyhole size={19} /> : <MailOpen size={19} />}
                </div>
                <div className="future-letter-copy">
                  <h3>{letter.title || 'A letter to my future self'}</h3>
                  <span><CalendarDays size={14} />{formatUnlockDate(letter.availableAt)}</span>
                  {!sealed && <p>{letter.content || 'This letter is ready to open.'}</p>}
                </div>
                <span className={`future-letter-status ${sealed ? 'sealed' : 'available'}`}>
                  {sealed ? 'Sealed' : 'Available'}
                </span>
                {!sealed && (
                  <button type="button" className="future-letter-open" onClick={() => onEdit(letter)}>
                    Open
                  </button>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        <section className="future-letters-empty">
          <div className="future-letters-empty-icon"><LockKeyhole size={25} /></div>
          <h3>Your future letters will live here</h3>
          <p>Write something for a future day and choose when you want to open it.</p>
          <button type="button" className="future-letters-add" onClick={onAdd}>
            <Plus size={17} />
            Write your first letter
          </button>
        </section>
      )}
    </main>
  );
}
