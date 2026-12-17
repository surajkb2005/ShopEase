(() => {
  const cartItems = document.querySelector('[data-cart-items]');
  if (!cartItems) return;

  const feedback = document.querySelector('[data-cart-feedback]');
  const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  });

  async function updateQuantity(form) {
    if (form.dataset.pending === 'true') return;

    const input = form.querySelector('[data-cart-quantity]');
    const submitButton = form.querySelector('button[type="submit"]');
    const csrfToken = form.querySelector('input[name="_csrf"]').value;
    const previousValue = input.dataset.previousValue;
    form.dataset.pending = 'true';
    submitButton.disabled = true;
    feedback.hidden = true;

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-CSRF-Token': csrfToken,
        },
        body: new URLSearchParams({ quantity: input.value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Cart update failed.');

      for (const item of result.items) {
        const row = cartItems.querySelector(
          `[data-cart-item][data-product-id="${item.id}"]`
        );
        if (!row) continue;
        const quantity = row.querySelector('[data-cart-quantity]');
        quantity.value = item.quantity;
        quantity.dataset.previousValue = item.quantity;
        row.querySelector('[data-line-total]').textContent = currency.format(
          item.lineTotalCents / 100
        );
      }

      document.querySelector('[data-cart-total]').textContent =
        currency.format(result.totalCents / 100);
      document.querySelector('[data-cart-item-count]').textContent = result.count;
      document.querySelector('[data-cart-count]').textContent = result.count;
    } catch (error) {
      input.value = previousValue;
      feedback.textContent = error.message;
      feedback.hidden = false;
    } finally {
      form.dataset.pending = 'false';
      submitButton.disabled = false;
    }
  }

  for (const form of cartItems.querySelectorAll('[data-cart-update-form]')) {
    const input = form.querySelector('[data-cart-quantity]');
    input.addEventListener('change', () => updateQuantity(form));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      updateQuantity(form);
    });
  }
})();
