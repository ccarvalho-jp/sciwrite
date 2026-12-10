import 'server-only';

import { Prisma } from '@prisma/client';
import { compare, hash } from 'bcryptjs';

import { normalizeEmail } from '@/lib/validation/auth';
import { prisma } from '@/server/db';

function resolveBcryptCost(): number {
  const parsed = Number.parseInt(process.env.BCRYPT_COST ?? '', 10);
  const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
  const minimum = isTest ? 4 : 10;
  return Number.isInteger(parsed) && parsed >= minimum && parsed <= 15 ? parsed : 12;
}

const BCRYPT_COST = resolveBcryptCost();

let dummyHashPromise: Promise<string> | undefined;

function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hash('dummy-password-for-timing', BCRYPT_COST);
  return dummyHashPromise;
}

export type PublicUser = {
  id: string;
  name: string;
  email: string;
};

export type RegisterResult =
  | { ok: true; user: PublicUser }
  | { ok: false; code: 'EMAIL_IN_USE' };

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<RegisterResult> {
  const email = normalizeEmail(input.email);
  const passwordHash = await hash(input.password, BCRYPT_COST);

  try {
    const user = await prisma.user.create({
      data: { name: input.name.trim(), email, passwordHash },
      select: { id: true, name: true, email: true },
    });
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, code: 'EMAIL_IN_USE' };
    }
    throw error;
  }
}

export async function verifyCredentials(
  email: string,
  password: string,
): Promise<PublicUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true, name: true, email: true, passwordHash: true },
  });

  // Executa o compare mesmo sem usuário para não vazar existência de conta pelo tempo.
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const valid = await compare(password, passwordHash);

  if (!user || !valid) {
    return null;
  }

  return { id: user.id, name: user.name, email: user.email };
}
