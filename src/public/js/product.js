(() => {
  const form = document.querySelector('[data-add-to-cart-form]');
  if (!form) return;

  const quantity = form.querySelector('input[name="quantity"]');
  const button = form.querySelector('button[type="submit"]');
  const feedback = form.querySelector('[data-add-feedback]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    button.disabled = true;
    feedback.hidden = true;
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-CSRF-Token': form.querySelector('input[name="_csrf"]').value,
        },
        body: new URLSearchParams(new FormData(form)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not add this item.');

      document.querySelector('[data-cart-count]').textContent = result.count;
      feedback.textContent = `Added ${quantity.value} to your cart.`;
      feedback.hidden = false;
      quantity.value = '1';
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    } finally {
      button.disabled = false;
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) window.location.reload();
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      document.documentElement.style.visibility = 'hidden';
      window.location.reload();
    }
  });
})();
