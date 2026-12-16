import { PrismaClient } from '@prisma/client';
import { backfillStores } from '../src/prisma/store-backfill';

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await backfillStores(prisma);
    console.log('store backfill done:', JSON.stringify(result));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
