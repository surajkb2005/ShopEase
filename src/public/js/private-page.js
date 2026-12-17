(() => {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      document.documentElement.style.visibility = 'hidden';
      window.location.reload();
    }
  });
})();
