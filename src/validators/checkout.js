const { z } = require('zod');

const checkoutSchema = z.object({
  checkoutToken: z.string().uuid(),
  name: z.string().trim().min(2, 'Enter your name.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s().-]{6,19}$/, 'Enter a valid phone number.'),
  address: z.string().trim().min(5, 'Enter your delivery address.').max(300),
  city: z.string().trim().min(2, 'Enter your city.').max(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/, 'Enter a valid postal code.'),
});

module.exports = { checkoutSchema };
