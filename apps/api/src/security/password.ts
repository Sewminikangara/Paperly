import { hash, verify } from '@node-rs/argon2';

/** Argon2id with the OWASP-recommended 19 MiB / 2 iterations / 1 lane profile. */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string) => hash(password, OPTIONS);

let decoy: Promise<string> | undefined;

/** Always performs one verification, so a missing account takes as long as a wrong password. */
export async function verifyPassword(storedHash: string | undefined, password: string) {
  const target = storedHash ?? (await (decoy ??= hashPassword('decoy-password-never-matches')));
  const matches = await verify(target, password);
  return Boolean(storedHash) && matches;
}
