const productService = require('./productService');

class CartError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'CartError';
    this.status = status;
  }
}

function createCartService(products = productService) {
  async function addItem(cart, productId, quantity) {
    const product = await products.getProductById(productId);
    if (!product) {
      throw new CartError('That product is no longer available.', 404);
    }

    const nextQuantity = (cart[productId] || 0) + quantity;
    if (nextQuantity > 10) {
      throw new CartError('You can add up to 10 of each product.', 400);
    }
    if (nextQuantity > product.stock) {
      throw new CartError(`Only ${product.stock} are currently in stock.`, 409);
    }

    return { ...cart, [productId]: nextQuantity };
  }

  async function setQuantity(cart, productId, quantity) {
    const product = await products.getProductById(productId);
    if (!product) {
      throw new CartError('That product is no longer available.', 404);
    }
    if (quantity > product.stock) {
      throw new CartError(`Only ${product.stock} are currently in stock.`, 409);
    }

    return { ...cart, [productId]: quantity };
  }

  function removeItem(cart, productId) {
    const nextCart = { ...cart };
    delete nextCart[productId];
    return nextCart;
  }

  async function getCart(cart) {
    const productsInStore = await products.listProducts();
    const productById = new Map(
      productsInStore.map((product) => [product.id, product])
    );
    const items = Object.entries(cart)
      .map(([id, quantity]) => {
        const product = productById.get(Number(id));
        if (!product) return null;
        return {
          ...product,
          quantity,
          lineTotalCents: product.price_cents * quantity,
        };
      })
      .filter(Boolean);

    return {
      items,
      totalCents: items.reduce((total, item) => total + item.lineTotalCents, 0),
      itemCount: items.reduce((count, item) => count + item.quantity, 0),
    };
  }

  return { addItem, setQuantity, removeItem, getCart };
}

module.exports = { CartError, createCartService, ...createCartService() };
