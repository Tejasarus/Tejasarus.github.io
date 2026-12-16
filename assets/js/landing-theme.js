'use strict';

(() => {
  const root = document.documentElement;
  const key = 'portfolio-theme';

  function restoreTheme() {
    try {
      let theme = sessionStorage.getItem(key);
      if (theme !== 'light' && theme !== 'dark') {
        theme = Math.random() < 0.5 ? 'light' : 'dark';
        sessionStorage.setItem(key, theme);
      }
      root.dataset.theme = theme;
    } catch {
      root.dataset.theme ||= 'dark';
    }
  }
  restoreTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.landing-theme-toggle');
    function updateLabel() {
      const nextTheme = root.dataset.theme === 'light' ? 'dark' : 'light';
      const label = 'Switch to ' + nextTheme + ' mode';
      button.setAttribute('aria-label', label);
      button.title = label;
    }

    updateLabel();
    // Back/forward navigation can restore a page with an older theme.
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      restoreTheme();
      updateLabel();
    });

    function toggleTheme() {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try {
        sessionStorage.setItem(key, root.dataset.theme);
      } catch {
        // The toggle still works on this page when storage is blocked.
      }
      updateLabel();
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
