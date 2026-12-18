import { ensureDbReady, withTransaction } from '../src/server/db';
import { seedDatabase } from './seed-data';

async function main() {
  await ensureDbReady();
  await withTransaction(async (tx) => {
    await seedDatabase(tx);
  });
  console.log('CoalFlow synthetic seed data applied.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
