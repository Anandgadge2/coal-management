import { ensureDbReady, withTransaction } from '../src/server/db';
import { seedDatabase } from './seed-data';

async function main() {
  await ensureDbReady();
  await withTransaction(async (tx) => {
    await seedDatabase(tx);
  });
  console.log('CoalFlow synthetic seed data applied.');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
