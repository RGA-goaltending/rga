import { createHash, randomBytes, timingSafeEqual } from 'crypto';

// The guest gets the token by email. The database only keeps its hash.
export const createPaymentToken = () => randomBytes(32).toString('hex');

export const hashPaymentToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export function isValidPaymentToken(token: string, storedHash: unknown) {
  if (!token || typeof storedHash !== 'string') return false;
  const given = Buffer.from(hashPaymentToken(token));
  const stored = Buffer.from(storedHash);
  return given.length === stored.length && timingSafeEqual(given, stored);
}
