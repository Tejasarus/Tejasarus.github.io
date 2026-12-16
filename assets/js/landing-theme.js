'use strict';

(() => {
  const root = document.documentElement;
  root.dataset.theme = Math.random() < 0.5 ? 'light' : 'dark';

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
