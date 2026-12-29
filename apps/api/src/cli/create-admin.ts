import 'reflect-metadata';
import { parseArgs } from 'node:util';
import { displayNameSchema, emailSchema, newPasswordSchema } from '@paperly/shared';
import { createDataSource } from '../database/data-source.js';
import { AuditLog, User, UserProfile } from '../database/entities/index.js';
import { hashPassword } from '../security/password.js';

/**
 * Creates a verified super administrator. There are no default credentials.
 * PAPERLY_ADMIN_PASSWORD='...' npm run admin:create -- --email you@example.com --name "Your Name"
 * The password comes from the environment so that it stays out of the process list.
 */
const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } });
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const fields = {
  '--email': emailSchema.safeParse(values.email),
  '--name': displayNameSchema.safeParse(values.name),
  PAPERLY_ADMIN_PASSWORD: newPasswordSchema.safeParse(process.env.PAPERLY_ADMIN_PASSWORD),
};
for (const [name, result] of Object.entries(fields)) {
  if (!result.success) {
    console.error(`${name}: ${result.error.issues[0]?.message}`);
    process.exit(1);
  }
}

const db = createDataSource({
  DATABASE_URL: url,
  DATABASE_SSL: process.env.DATABASE_SSL === 'true',
  DATABASE_POOL_MAX: 1,
});
await db.initialize();
try {
  const email = fields['--email'].data!;
  if (await db.manager.existsBy(User, { email })) {
    console.error('A user with that email already exists. Change their role in the admin area.');
    process.exitCode = 1;
  } else {
    const passwordHash = await hashPassword(fields.PAPERLY_ADMIN_PASSWORD.data!);
    await db.transaction(async (manager) => {
      const user = await manager.save(
        User,
        manager.create(User, {
          email,
          passwordHash,
          roleKey: 'super_administrator',
          emailVerifiedAt: new Date(),
        }),
      );
      await manager.insert(UserProfile, { userId: user.id, displayName: fields['--name'].data! });
      await manager.insert(AuditLog, {
        action: 'user.super_administrator_created',
        entityType: 'user',
        entityId: user.id,
        metadata: { source: 'cli' } as never,
      });
    });
    console.log(`Created super administrator ${email}`);
  }
} finally {
  await db.destroy();
}
