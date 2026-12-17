const express = require('express');
const orderService = require('../services/orderService');

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createOrdersRouter(service = orderService) {
  const router = express.Router();

  router.get('/orders/:id', async (req, res) => {
    const { id } = req.params;
    if (!uuidPattern.test(id) || !(req.session.orderIds || []).includes(id)) {
      return res.status(404).render('errors/order-404', {
        title: 'Order not found',
      });
    }

    const result = await service.getOrderById(id);
    if (!result) {
      return res.status(404).render('errors/order-404', {
        title: 'Order not found',
      });
    }

    return res.render('orders/show', {
      title: 'ShopEase | Order confirmed',
      ...result,
    });
  });

  return router;
}

module.exports = createOrdersRouter;
