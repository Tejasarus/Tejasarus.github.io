'use strict';

(() => {
  const root = document.documentElement;
  const preferenceKey = 'portfolio-theme';
  try {
    if (localStorage.getItem(preferenceKey) === 'light') root.dataset.theme = 'light';
  } catch {
    // The toggle still works if storage is unavailable.
  }

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.landing-theme-toggle');
    function updateLabel() {
      const nextTheme = root.dataset.theme === 'light' ? 'dark' : 'light';
      const label = 'Switch to ' + nextTheme + ' mode';
      button.setAttribute('aria-label', label);
      button.title = label;
    }

    updateLabel();
    function toggleTheme() {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      updateLabel();
      try {
        localStorage.setItem(preferenceKey, root.dataset.theme);
      } catch {
        // Keep the selected theme for the current page.
      }
    }

    button.addEventListener('click', () => {
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.startViewTransition(toggleTheme);
      } else {
        toggleTheme();
      }
    });
  });
  root.dataset.themeToggleReady = '';
})();
