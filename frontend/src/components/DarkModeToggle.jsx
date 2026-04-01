import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function DarkModeToggle() {
  const { darkMode, toggleDarkMode, theme } = useTheme();

  return (
    <button
      onClick={toggleDarkMode}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 20px',
        background: darkMode ? '#4a5568' : '#667eea',
        color: 'white',
        border: 'none',
        borderRadius: '8px',
        cursor: 'pointer',
        fontWeight: '500',
        transition: 'all 0.3s ease'
      }}
      onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
      onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
    >
      {darkMode ? <Sun size={18} /> : <Moon size={18} />}
      {darkMode ? 'Hell' : 'Dunkel'}
    </button>
  );
}