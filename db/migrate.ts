import { ensureDbReady } from '../src/server/db';

async function main() {
  await ensureDbReady();
  console.log('CoalFlow database migration complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
