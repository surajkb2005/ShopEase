(() => {
  const cartCount = document.querySelector('[data-cart-count]');

  document.querySelectorAll('[data-add-to-cart-form]').forEach((form) => {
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

        if (cartCount) cartCount.textContent = result.count;
        feedback.textContent = `Added ${quantity.value} to your cart.`;
        feedback.hidden = false;
        if (quantity.type === 'number') quantity.value = '1';
      } catch (error) {
        feedback.textContent = error.message;
        feedback.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  });

  const filters = document.querySelectorAll('[data-category-filter]');
  const search = document.querySelector('[data-product-search]');
  const cards = document.querySelectorAll('[data-product-card]');
  const count = document.querySelector('[data-product-count]');
  const emptyState = document.querySelector('[data-empty-filter]');
  let activeCategory = 'all';

  function filterProducts() {
    const query = search.value.trim().toLocaleLowerCase();
    let visibleCount = 0;

    cards.forEach((card) => {
      const matchesCategory =
        activeCategory === 'all' || card.dataset.category === activeCategory;
      const matchesSearch = card.textContent.toLocaleLowerCase().includes(query);
      const visible = matchesCategory && matchesSearch;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    count.textContent = `${visibleCount} ${visibleCount === 1 ? 'item' : 'items'}`;
    emptyState.hidden = visibleCount > 0;
  }

  filters.forEach((filter) => {
    filter.addEventListener('click', () => {
      activeCategory = filter.dataset.categoryFilter;
      filters.forEach((item) => {
        const active = item === filter;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      filterProducts();
    });
  });

  if (search) search.addEventListener('input', filterProducts);

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      document.documentElement.style.visibility = 'hidden';
      window.location.reload();
    }
  });
})();
