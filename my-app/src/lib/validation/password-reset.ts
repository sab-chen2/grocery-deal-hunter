import { z } from 'zod';
import { registerSchema } from './register.ts';

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: registerSchema.shape.password,
  confirmPassword: registerSchema.shape.password,
}).refine(input => input.password === input.confirmPassword, { message: 'Your passwords do not match.', path: ['confirmPassword'] });
