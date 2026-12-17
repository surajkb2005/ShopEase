const { z } = require('zod');

function positiveInteger(max = Number.MAX_SAFE_INTEGER) {
  return z.preprocess(
    (value) => {
      if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) {
        return Number(value);
      }
      return value;
    },
    z.number().int().min(1).max(max).safe()
  );
}

const addItemSchema = z
  .object({
    productId: positiveInteger(),
    quantity: positiveInteger(10).optional(),
  })
  .transform(({ quantity = 1, ...item }) => ({ ...item, quantity }));

const updateItemSchema = z.object({
  id: positiveInteger(),
  quantity: positiveInteger(10),
});

module.exports = { addItemSchema, updateItemSchema };
