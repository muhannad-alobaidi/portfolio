/* The editor's colours, by name; the colours themselves are in index.css. */
export const THEMES = [
  { id: 'midnight', label: 'Midnight', dot: '#4be8ff' },
  { id: 'claude', label: 'Claude', dot: '#d97757' },
  { id: 'contrast', label: 'High contrast', dot: '#ffffff' },
];

const KEY = 'muha-code-theme';

export const savedTheme = () => {
  try {
    const id = localStorage.getItem(KEY);
    if (THEMES.some(t => t.id === id)) return id;
  } catch {
    // storage is blocked: the default will do
  }
  return THEMES[0].id;
};

export const saveTheme = id => {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // it lasts until the page is closed
  }
};
