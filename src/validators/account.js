const { z } = require('zod');

const email = z.string().trim().email('Enter a valid email address.').max(254).transform(
  (value) => value.toLowerCase()
);
const password = z.string().min(12, 'Use at least 12 characters.').max(128);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9\s().-]{6,19}$/, 'Enter a valid phone number.');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your name.').max(100),
    email,
    password,
    confirmPassword: z.string().max(128),
    phone,
    address: z.string().trim().min(5, 'Enter your delivery address.').max(300),
    city: z.string().trim().min(2, 'Enter your city.').max(100),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/, 'Enter a valid postal code.'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

module.exports = { loginSchema, registerSchema };
