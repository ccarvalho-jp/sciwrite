import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).email('Informe um e-mail válido.');

const password = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .max(72, 'A senha deve ter no máximo 72 caracteres.')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'A senha deve ter no máximo 72 bytes.',
  );

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe seu nome.')
    .max(120, 'O nome deve ter no máximo 120 caracteres.'),
  email,
  password,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
