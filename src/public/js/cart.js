(() => {
  const cartItems = document.querySelector('[data-cart-items]');
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      document.documentElement.style.visibility = 'hidden';
      window.location.reload();
    }
  });
  if (!cartItems) return;

  const feedback = document.querySelector('[data-cart-feedback]');
  const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const states = new WeakMap();
  const queuedForms = new Set();
  let processingQueue = false;

  function getState(form) {
    let state = states.get(form);
    if (!state) {
      const input = form.querySelector('[data-cart-quantity]');
      state = {
        timer: null,
        version: 0,
        savedQuantity: input.dataset.previousValue || input.value,
      };
      states.set(form, state);
    }
    return state;
  }

  function updateVisibleTotals() {
    let totalCents = 0;
    let itemCount = 0;
    const updates = [];

    for (const row of cartItems.querySelectorAll('[data-cart-item]')) {
      const input = row.querySelector('[data-cart-quantity]');
      if (!input.checkValidity()) return;

      const quantity = Number(input.value);
      const lineTotalCents = Number(row.dataset.unitPriceCents) * quantity;
      totalCents += lineTotalCents;
      itemCount += quantity;
      updates.push({ row, lineTotalCents });
    }

    for (const { row, lineTotalCents } of updates) {
      row.querySelector('[data-line-total]').textContent = currency.format(
        lineTotalCents / 100
      );
    }
    document.querySelector('[data-cart-total]').textContent = currency.format(
      totalCents / 100
    );
    document.querySelector('[data-cart-item-count]').textContent = itemCount;
    document.querySelector('[data-cart-count]').textContent = itemCount;
  }

  function queueUpdate(form) {
    queuedForms.add(form);
    if (!processingQueue) void processQueue();
  }

  async function saveQuantity(form) {
    const input = form.querySelector('[data-cart-quantity]');
    const button = form.querySelector('button[type="submit"]');
    const state = getState(form);
    const version = state.version;
    const quantity = input.value;
    const csrfToken = form.querySelector('input[name="_csrf"]').value;
    button.disabled = true;
    feedback.hidden = true;

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-CSRF-Token': csrfToken,
        },
        body: new URLSearchParams({ quantity }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Cart update failed.');

      const item = result.items.find(
        (entry) => entry.id === Number(form.closest('[data-product-id]').dataset.productId)
      );
      if (!item) throw new Error('The updated cart item could not be found.');

      state.savedQuantity = String(item.quantity);
      input.dataset.previousValue = item.quantity;
      if (state.version === version) input.value = item.quantity;
      updateVisibleTotals();
    } catch (error) {
      if (state.version === version) {
        input.value = state.savedQuantity;
        input.dataset.previousValue = state.savedQuantity;
        updateVisibleTotals();
        feedback.textContent = error.message;
        feedback.hidden = false;
      }
    } finally {
      button.disabled = false;
      if (
        state.version !== version &&
        input.checkValidity() &&
        input.value !== state.savedQuantity
      ) {
        queuedForms.add(form);
      }
    }
  }

  async function processQueue() {
    if (processingQueue) return;
    processingQueue = true;
    try {
      while (queuedForms.size > 0) {
        const [form] = queuedForms;
        queuedForms.delete(form);
        const input = form.querySelector('[data-cart-quantity]');
        if (input.checkValidity()) await saveQuantity(form);
      }
    } finally {
      processingQueue = false;
      if (queuedForms.size > 0) void processQueue();
    }
  }

  function updateQuantity(form, force = false) {
    const input = form.querySelector('[data-cart-quantity]');
    const state = getState(form);
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }

    if (!input.checkValidity()) {
      if (force) {
        input.value = state.savedQuantity;
        updateVisibleTotals();
        feedback.textContent = 'Enter a quantity from 1 to 10.';
        feedback.hidden = false;
      }
      return;
    }

    queueUpdate(form);
  }

  for (const form of cartItems.querySelectorAll('[data-cart-update-form]')) {
    const input = form.querySelector('[data-cart-quantity]');
    const state = getState(form);

    input.addEventListener('input', () => {
      state.version += 1;
      updateVisibleTotals();
      if (state.timer) clearTimeout(state.timer);
      state.timer = setTimeout(() => updateQuantity(form), 250);
    });
    input.addEventListener('change', () => updateQuantity(form, true));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      updateQuantity(form, true);
    });
  }

})();
