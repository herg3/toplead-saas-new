import { PrismaService } from '../src/prisma/prisma.service';
import { EntitlementService } from '../src/modules/entitlement/entitlement.service';

/** 手动触发到期卡清零（定时任务入口）：npx ts-node prisma/expire-cards.ts */
async function main() {
  const prisma = new PrismaService();
  const service = new EntitlementService(prisma);
  try {
    const result = await service.expireOverdueCards();
    console.log('expire cards done:', JSON.stringify(result));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
