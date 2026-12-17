import { Prisma, PrismaClient } from '@prisma/client';

/**
 * 权益对账脚本（docs\05 §8 对账）：逐卡比较「卡缓存次数/余额」与「权益流水累计」。
 * 用法：DATABASE_URL="mysql://root@127.0.0.1:3307/fitness_saas" npx ts-node prisma/reconcile-entitlement.ts
 */
async function main() {
  const prisma = new PrismaClient();
  try {
    const cards = await prisma.memberCard.findMany();
    const mismatches: Array<Record<string, unknown>> = [];

    for (const card of cards) {
      const agg = await prisma.entitlementLedger.aggregate({
        where: { memberCardId: card.id, tenantId: card.tenantId },
        _sum: { deltaQty: true, deltaBalance: true },
      });
      const ledgerQty = agg._sum.deltaQty ?? 0;
      const ledgerBalance = agg._sum.deltaBalance ?? new Prisma.Decimal(0);
      const cacheBalance = card.remainingBalance ?? new Prisma.Decimal(0);

      const qtyMismatch = card.remainingTimes !== null && card.remainingTimes !== ledgerQty;
      const balanceMismatch =
        card.remainingBalance !== null && !cacheBalance.eq(ledgerBalance);

      if (qtyMismatch || balanceMismatch) {
        mismatches.push({
          cardId: card.id,
          cacheQty: card.remainingTimes,
          ledgerQty,
          cacheBalance: cacheBalance.toString(),
          ledgerBalance: ledgerBalance.toString(),
        });
      }
    }

    console.log(
      JSON.stringify({ checked: cards.length, mismatched: mismatches.length, mismatches }, null, 2),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
