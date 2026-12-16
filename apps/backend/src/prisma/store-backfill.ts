import { PrismaClient } from '@prisma/client';

export interface StoreBackfillResult {
  storesCreated: number;
  tenantUsersUpdated: number;
  coachesUpdated: number;
  schedulesUpdated: number;
  bookingsUpdated: number;
  memberCardsUpdated: number;
}

/**
 * 手术 B 数据迁移：为每个现有租户生成一家默认门店（inviteCode 平移），
 * 并把该租户下 storeId 为空的存量记录挂到默认门店上。
 * 幂等：已存在门店的租户不会重复创建；storeId 已填的记录不会被覆盖。
 */
export async function backfillStores(prisma: PrismaClient): Promise<StoreBackfillResult> {
  const result: StoreBackfillResult = {
    storesCreated: 0,
    tenantUsersUpdated: 0,
    coachesUpdated: 0,
    schedulesUpdated: 0,
    bookingsUpdated: 0,
    memberCardsUpdated: 0,
  };

  const tenants = await prisma.tenant.findMany({ orderBy: { id: 'asc' } });

  for (const tenant of tenants) {
    let store = await prisma.store.findFirst({
      where: { tenantId: tenant.id },
      orderBy: { id: 'asc' },
    });

    if (!store) {
      store = await prisma.store.create({
        data: {
          tenantId: tenant.id,
          name: tenant.name,
          code: 'S001',
          address: tenant.address,
          phone: tenant.phone,
          businessHours: tenant.businessHours,
          inviteCode: tenant.inviteCode,
          status: 1,
        },
      });
      result.storesCreated += 1;
    }

    const where = { tenantId: tenant.id, storeId: null };
    const [tenantUsers, coaches, schedules, bookings, memberCards] = await Promise.all([
      prisma.tenantUser.updateMany({ where, data: { storeId: store.id } }),
      prisma.coach.updateMany({ where, data: { storeId: store.id } }),
      prisma.courseSchedule.updateMany({ where, data: { storeId: store.id } }),
      prisma.booking.updateMany({ where, data: { storeId: store.id } }),
      prisma.memberCard.updateMany({ where, data: { storeId: store.id } }),
    ]);

    result.tenantUsersUpdated += tenantUsers.count;
    result.coachesUpdated += coaches.count;
    result.schedulesUpdated += schedules.count;
    result.bookingsUpdated += bookings.count;
    result.memberCardsUpdated += memberCards.count;
  }

  return result;
}
