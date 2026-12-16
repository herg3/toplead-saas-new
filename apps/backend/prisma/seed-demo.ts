/**
 * 真机验收用演示数据（幂等）：教练 / 课程 / 卡种 / 未来两节排课。
 * 依赖 seed-acceptance.ts 先建好「示例健身房」+ 默认门店。
 *
 * 跑法：DATABASE_URL="mysql://root@127.0.0.1:3307/fitness_saas" npx ts-node prisma/seed-demo.ts
 */
import { Prisma, PrismaClient, UserRole, CourseType, CardType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const tenant = await prisma.tenant.findFirst({ where: { name: '示例健身房' } });
  if (!tenant) {
    throw new Error('先运行 seed-acceptance.ts 创建「示例健身房」');
  }
  const store = await prisma.store.findFirst({
    where: { tenantId: tenant.id },
    orderBy: { id: 'asc' },
  });
  const storeId = store?.id ?? null;

  // 1) 教练：13800000011 / 123456
  const password = await bcrypt.hash('123456', 10);
  const coachUser = await prisma.user.upsert({
    where: { phone: '13800000011' },
    update: { password, role: UserRole.COACH, status: 1, nickname: '王教练' },
    create: { phone: '13800000011', nickname: '王教练', password, role: UserRole.COACH, status: 1 },
  });

  let coach = await prisma.coach.findFirst({
    where: { tenantId: tenant.id, userId: coachUser.id },
  });
  if (!coach) {
    coach = await prisma.coach.create({
      data: {
        tenantId: tenant.id,
        userId: coachUser.id,
        name: '王教练',
        phone: '13800000011',
        specialty: '瑜伽,普拉提',
        introduction: '10 年教学经验',
        commissionRate: 0.3,
        status: 1,
        storeId,
      },
    });
  }
  await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: coachUser.id } },
    update: { role: UserRole.COACH, storeId },
    create: { tenantId: tenant.id, userId: coachUser.id, role: UserRole.COACH, storeId },
  });

  // 2) 课程
  let groupCourse = await prisma.course.findFirst({
    where: { tenantId: tenant.id, name: '瑜伽团课' },
  });
  if (!groupCourse) {
    groupCourse = await prisma.course.create({
      data: {
        tenantId: tenant.id,
        coachId: coach.id,
        name: '瑜伽团课',
        description: '哈他瑜伽入门',
        duration: 60,
        maxStudents: 10,
        price: new Prisma.Decimal(99),
        type: CourseType.GROUP,
        difficulty: 1,
        status: 1,
      },
    });
  }

  let privateCourse = await prisma.course.findFirst({
    where: { tenantId: tenant.id, name: '私教课' },
  });
  if (!privateCourse) {
    privateCourse = await prisma.course.create({
      data: {
        tenantId: tenant.id,
        coachId: coach.id,
        name: '私教课',
        description: '一对一私教',
        duration: 60,
        maxStudents: 1,
        price: new Prisma.Decimal(299),
        type: CourseType.PRIVATE,
        difficulty: 2,
        status: 1,
      },
    });
  }

  // 3) 卡种
  let timesCard = await prisma.cardTemplate.findFirst({
    where: { tenantId: tenant.id, name: '10次次卡' },
  });
  if (!timesCard) {
    timesCard = await prisma.cardTemplate.create({
      data: {
        tenantId: tenant.id,
        name: '10次次卡',
        type: CardType.TIMES,
        price: new Prisma.Decimal(999),
        times: 10,
        description: '团课 10 次',
        status: 1,
      },
    });
  }

  let periodCard = await prisma.cardTemplate.findFirst({
    where: { tenantId: tenant.id, name: '月卡' },
  });
  if (!periodCard) {
    periodCard = await prisma.cardTemplate.create({
      data: {
        tenantId: tenant.id,
        name: '月卡',
        type: CardType.DURATION,
        price: new Prisma.Decimal(199),
        days: 30,
        description: '30 天无限次',
        status: 1,
      },
    });
  }

  // 4) 未来两节排课（明天 19:00 团课 / 后天 10:00 私教）
  const now = new Date();
  const groupStart = new Date(now);
  groupStart.setDate(groupStart.getDate() + 1);
  groupStart.setHours(19, 0, 0, 0);
  const groupEnd = new Date(groupStart);
  groupEnd.setHours(20, 0, 0, 0);

  let groupSchedule = await prisma.courseSchedule.findFirst({
    where: { tenantId: tenant.id, courseId: groupCourse.id, startTime: groupStart },
  });
  if (!groupSchedule) {
    groupSchedule = await prisma.courseSchedule.create({
      data: {
        tenantId: tenant.id,
        courseId: groupCourse.id,
        coachId: coach.id,
        storeId,
        startTime: groupStart,
        endTime: groupEnd,
        location: 'A 教室',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
    });
  }

  const privateStart = new Date(now);
  privateStart.setDate(privateStart.getDate() + 2);
  privateStart.setHours(10, 0, 0, 0);
  const privateEnd = new Date(privateStart);
  privateEnd.setHours(11, 0, 0, 0);

  let privateSchedule = await prisma.courseSchedule.findFirst({
    where: { tenantId: tenant.id, courseId: privateCourse.id, startTime: privateStart },
  });
  if (!privateSchedule) {
    privateSchedule = await prisma.courseSchedule.create({
      data: {
        tenantId: tenant.id,
        courseId: privateCourse.id,
        coachId: coach.id,
        storeId,
        startTime: privateStart,
        endTime: privateEnd,
        location: '私教区',
        maxStudents: 1,
        status: 'SCHEDULED',
      },
    });
  }

  // 5) 会员：13900000001 / 13900000002（USER 角色即可被会员列表搜到）
  for (const [phone, nickname] of [
    ['13900000001', '小明'],
    ['13900000002', '小红'],
  ] as const) {
    const memberUser = await prisma.user.upsert({
      where: { phone },
      update: { password, role: UserRole.USER, status: 1, nickname },
      create: { phone, nickname, password, role: UserRole.USER, status: 1 },
    });
    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant.id, userId: memberUser.id } },
      update: { role: UserRole.USER, storeId },
      create: { tenantId: tenant.id, userId: memberUser.id, role: UserRole.USER, storeId },
    });
  }

  console.log(
    JSON.stringify({
      tenantId: tenant.id,
      storeId,
      coachId: coach.id,
      groupCourseId: groupCourse.id,
      privateCourseId: privateCourse.id,
      timesCardTemplateId: timesCard.id,
      periodCardTemplateId: periodCard.id,
      groupScheduleId: groupSchedule.id,
      privateScheduleId: privateSchedule.id,
    }),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
