import { PrismaService } from '../../prisma/prisma.service';

/**
 * 手术 B：取租户的默认门店（现存最早一家），用于新写入记录的门店归属。
 * 租户下没有门店时返回 null（storeId 列可空）。
 */
export async function resolveTenantStoreId(
  prisma: PrismaService,
  tenantId: number,
): Promise<number | null> {
  const store = await prisma.store.findFirst({
    where: { tenantId },
    orderBy: { id: 'asc' },
  });
  return store?.id ?? null;
}
