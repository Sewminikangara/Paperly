import 'reflect-metadata';
import { createDataSource } from '../database/data-source.js';
import { schemaDrift } from '../database/schema-drift.js';

/** Usage: db <up|down|status|check|diff>. Needs only DATABASE_URL. */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const db = createDataSource({
  DATABASE_URL: url,
  DATABASE_SSL: process.env.DATABASE_SSL === 'true',
  DATABASE_POOL_MAX: 2,
});

const command = process.argv[2];
await db.initialize();
try {
  switch (command) {
    case 'up': {
      // An advisory lock keeps two deploying instances from migrating at the same time.
      const lock = db.createQueryRunner();
      await lock.query(`SELECT pg_advisory_lock(hashtext('paperly.migrations'))`);
      try {
        const applied = await db.runMigrations({ transaction: 'each' });
        console.log(
          applied.length ? applied.map((m) => `applied ${m.name}`).join('\n') : 'up to date',
        );
      } finally {
        await lock.query(`SELECT pg_advisory_unlock(hashtext('paperly.migrations'))`);
        await lock.release();
      }
      break;
    }
    case 'down':
      if (
        process.env.NODE_ENV === 'production' &&
        process.env.ALLOW_DESTRUCTIVE_ROLLBACK !== 'true'
      )
        throw new Error('Rolling back drops data. Set ALLOW_DESTRUCTIVE_ROLLBACK=true to confirm.');
      await db.undoLastMigration({ transaction: 'each' });
      console.log('reverted the latest migration');
      break;
    case 'status':
      console.log((await db.showMigrations()) ? 'migrations are pending' : 'up to date');
      break;
    case 'check': {
      const drift = await schemaDrift(db);
      if ((await db.showMigrations()) || drift.length) {
        console.error(['Schema does not match the entities:', ...drift].join('\n'));
        process.exitCode = 1;
      } else console.log('schema matches the entities');
      break;
    }
    case 'diff':
      console.log((await schemaDrift(db)).join(';\n'));
      break;
    default:
      throw new Error('Usage: db <up|down|status|check|diff>');
  }
} finally {
  await db.destroy();
}
