
import { useEffect, useState } from 'react';
import { Heart, Waves } from 'lucide-react';

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem('cherry-theme') || 'cherry'
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('cherry-theme', theme);
  }, [theme]);

  return (
    <div className="theme-switcher">
      <button
        className={theme === 'cherry' ? 'selected' : ''}
        onClick={() => setTheme('cherry')}
      >
        <Heart size={18} />
        Cherry
      </button>

      <button
        className={theme === 'aqua' ? 'selected' : ''}
        onClick={() => setTheme('aqua')}
      >
        <Waves size={18} />
        Aqua
      </button>
    </div>
  );
}
