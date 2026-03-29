import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(() => {
    // Lade gespeicherte Präferenz oder verwende System-Präferenz
    const saved = localStorage.getItem('darkMode');
    if (saved !== null) {
      return JSON.parse(saved);
    }
    // System-Präferenz prüfen
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
    // Body-Klasse für globale Styles
    document.body.classList.toggle('dark-mode', darkMode);
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode(!darkMode);

  const theme = {
    // Hintergründe
    bg: {
      primary: darkMode ? '#1a202c' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      secondary: darkMode ? '#2d3748' : 'rgba(255,255,255,0.95)',
      tertiary: darkMode ? '#4a5568' : '#f7fafc',
      card: darkMode ? '#2d3748' : 'white',
    },
    // Text
    text: {
      primary: darkMode ? '#f7fafc' : '#1a202c',
      secondary: darkMode ? '#cbd5e0' : '#718096',
      tertiary: darkMode ? '#a0aec0' : '#4a5568',
      inverse: darkMode ? '#1a202c' : '#ffffff',
    },
    // Borders
    border: {
      primary: darkMode ? '#4a5568' : '#e2e8f0',
      secondary: darkMode ? '#2d3748' : '#f7fafc',
    },
    // Shadows
    shadow: darkMode ? '0 4px 20px rgba(0,0,0,0.5)' : '0 4px 20px rgba(0,0,0,0.1)',
    // Charts
    chart: {
      grid: darkMode ? '#4a5568' : '#e2e8f0',
      text: darkMode ? '#a0aec0' : '#718096',
    }
  };

  return (
    <ThemeContext.Provider value={{ darkMode, toggleDarkMode, theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme muss innerhalb von ThemeProvider verwendet werden');
  }
  return context;
}