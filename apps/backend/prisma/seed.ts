/**
 * 文件路径: prisma/seed.ts
 * 功能: 数据库种子数据 - 双商家完整测试数据
 * 运行: npx prisma db seed
 */

import { PrismaClient, UserRole, CourseType, CardType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始填充种子数据...');

  const hashedPassword = await bcrypt.hash('888888', 10);
  const hashedPassword2 = await bcrypt.hash('123456', 10);

  // ==================== 商家1: 跃顶TOPLEAD健身 ====================
  console.log('\n📦 创建商家1...');
  
  const tenant1 = await prisma.tenant.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: '跃顶TOPLEAD健身',
      logo: '',
      phone: '400-888-8888',
      address: '北京市朝阳区建国路88号',
      description: '专业健身品牌，提供瑜伽、普拉提、力量训练等多种课程',
      businessHours: '09:00-21:00',
      status: 1,
    },
  });
  console.log('✅ 商家1创建完成:', tenant1.name);

  // 商家1老板
  const owner1 = await prisma.user.upsert({
    where: { phone: '13800000001' },
    update: { password: hashedPassword },
    create: {
      phone: '13800000001',
      nickname: '张老板',
      password: hashedPassword,
      role: UserRole.OWNER,
      status: 1,
    },
  });

  await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId: tenant1.id, userId: owner1.id } },
    update: {},
    create: { tenantId: tenant1.id, userId: owner1.id, role: UserRole.OWNER },
  });
  console.log('✅ 商家1老板: 13800000001 / 888888');

  // 商家1教练
  const coaches1Data = [
    { phone: '13800000011', name: '王教练', specialty: '瑜伽,普拉提', introduction: '10年瑜伽教学经验，RYT-500认证' },
    { phone: '13800000012', name: '李教练', specialty: '力量训练,减脂', introduction: '专业健身教练，擅长制定个性化训练计划' },
    { phone: '13800000013', name: '赵教练', specialty: '舞蹈,有氧', introduction: '舞蹈专业毕业，5年健身房工作经验' },
  ];

  const coaches1: any[] = [];
  for (const coachData of coaches1Data) {
    const user = await prisma.user.upsert({
      where: { phone: coachData.phone },
      update: { password: hashedPassword },
      create: {
        phone: coachData.phone,
        nickname: coachData.name,
        password: hashedPassword,
        role: UserRole.COACH,
        status: 1,
      },
    });

    const coach = await prisma.coach.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        tenantId: tenant1.id,
        userId: user.id,
        name: coachData.name,
        phone: coachData.phone,
        specialty: coachData.specialty,
        introduction: coachData.introduction,
        commissionRate: 0.3,
        status: 1,
      },
    });
    coaches1.push(coach);

    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant1.id, userId: user.id } },
      update: {},
      create: { tenantId: tenant1.id, userId: user.id, role: UserRole.COACH },
    });
  }
  console.log('✅ 商家1教练: 3人');

  // 商家1会员
  const members1Data = [
    { phone: '13900000001', nickname: '小明' },
    { phone: '13900000002', nickname: '小红' },
    { phone: '13900000003', nickname: '小华' },
  ];

  for (const memberData of members1Data) {
    const user = await prisma.user.upsert({
      where: { phone: memberData.phone },
      update: { password: hashedPassword },
      create: {
        phone: memberData.phone,
        nickname: memberData.nickname,
        password: hashedPassword,
        role: UserRole.USER,
        status: 1,
      },
    });

    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant1.id, userId: user.id } },
      update: {},
      create: { tenantId: tenant1.id, userId: user.id, role: UserRole.USER },
    });
  }
  console.log('✅ 商家1会员: 3人');

  // 商家1会员卡模板
  const cardTemplates1 = [
    { name: '体验卡', type: CardType.TIMES, price: 99, times: 3, days: null, description: '新人体验，3次课程' },
    { name: '月卡', type: CardType.DURATION, price: 299, times: null, days: 30, description: '30天不限次数' },
    { name: '季卡', type: CardType.DURATION, price: 799, times: null, days: 90, description: '90天不限次数' },
  ];

  for (let i = 0; i < cardTemplates1.length; i++) {
    const template = cardTemplates1[i];
    await prisma.cardTemplate.upsert({
      where: { id: i + 1 },
      update: {},
      create: {
        tenantId: tenant1.id,
        ...template,
        originalPrice: Math.round(template.price * 1.2),
        status: 1,
      },
    });
  }
  console.log('✅ 商家1会员卡模板: 3种');

  // 商家1课程
  const courses1Data = [
    { name: '基础瑜伽', type: CourseType.GROUP, duration: 60, maxStudents: 15, price: 49, difficulty: 1 },
    { name: '流瑜伽进阶', type: CourseType.GROUP, duration: 75, maxStudents: 12, price: 69, difficulty: 2 },
    { name: '普拉提塑形', type: CourseType.GROUP, duration: 60, maxStudents: 10, price: 59, difficulty: 2 },
  ];

  const courses1: any[] = [];
  for (let i = 0; i < courses1Data.length; i++) {
    const courseData = courses1Data[i];
    const course = await prisma.course.upsert({
      where: { id: i + 1 },
      update: {},
      create: {
        tenantId: tenant1.id,
        coachId: coaches1[i % coaches1.length].id,
        ...courseData,
        description: `${courseData.name}课程，适合${courseData.difficulty === 1 ? '初学者' : '有基础学员'}`,
        status: 1,
      },
    });
    courses1.push(course);
  }
  console.log('✅ 商家1课程: 3门');

  // 商家1主题配置
  await prisma.tenantTheme.upsert({
    where: { tenantId: tenant1.id },
    update: {},
    create: {
      tenantId: tenant1.id,
      primaryColor: '#9A8B5A',
      secondaryColor: '#C4A35A',
      logoUrl: '',
      bannerUrl: '',
      storeName: '跃顶TOPLEAD',
    },
  });
  console.log('✅ 商家1主题配置完成');

  // 商家1排课（未来7天）
  const today = new Date();
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date = new Date(today);
    date.setDate(date.getDate() + dayOffset);

    for (let i = 0; i < 3; i++) {
      const course = courses1[i % courses1.length];
      const coach = coaches1[i % coaches1.length];
      const hour = 9 + i * 2;

      const startTime = new Date(date);
      startTime.setHours(hour, 0, 0, 0);

      const endTime = new Date(startTime);
      endTime.setMinutes(endTime.getMinutes() + course.duration);

      await prisma.courseSchedule.create({
        data: {
          tenantId: tenant1.id,
          courseId: course.id,
          coachId: coach.id,
          startTime,
          endTime,
          location: '1号训练室',
          maxStudents: course.maxStudents,
          status: 'SCHEDULED',
        },
      });
    }
  }
  console.log('✅ 商家1排课: 未来7天');

  // ==================== 商家2: 健身会馆二店 ====================
  console.log('\n📦 创建商家2...');
  
  const tenant2 = await prisma.tenant.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      name: '健身会馆二店',
      logo: '',
      phone: '400-666-8888',
      address: '上海市浦东新区陆家嘴金融中心B1层',
      description: '高端健身会所，提供私教、团课、游泳等全方位服务',
      businessHours: '06:00-23:00',
      status: 1,
    },
  });
  console.log('✅ 商家2创建完成:', tenant2.name);

  // 商家2老板 (13800000002 / 123456)
  const owner2 = await prisma.user.upsert({
    where: { phone: '13800000002' },
    update: { password: hashedPassword2 },
    create: {
      phone: '13800000002',
      nickname: '李老板',
      password: hashedPassword2,
      role: UserRole.OWNER,
      status: 1,
    },
  });

  await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId: tenant2.id, userId: owner2.id } },
    update: {},
    create: { tenantId: tenant2.id, userId: owner2.id, role: UserRole.OWNER },
  });
  console.log('✅ 商家2老板: 13800000002 / 123456');

  // 商家2教练
  const coaches2Data = [
    { phone: '13800000021', name: '陈教练', specialty: '游泳,健身', introduction: '前国家队运动员，专业游泳教练' },
    { phone: '13800000022', name: '周教练', specialty: '拳击,格斗', introduction: '职业拳击手，10年教学经验' },
  ];

  const coaches2: any[] = [];
  for (const coachData of coaches2Data) {
    const user = await prisma.user.upsert({
      where: { phone: coachData.phone },
      update: { password: hashedPassword2 },
      create: {
        phone: coachData.phone,
        nickname: coachData.name,
        password: hashedPassword2,
        role: UserRole.COACH,
        status: 1,
      },
    });

    const coach = await prisma.coach.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        tenantId: tenant2.id,
        userId: user.id,
        name: coachData.name,
        phone: coachData.phone,
        specialty: coachData.specialty,
        introduction: coachData.introduction,
        commissionRate: 0.35,
        status: 1,
      },
    });
    coaches2.push(coach);

    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant2.id, userId: user.id } },
      update: {},
      create: { tenantId: tenant2.id, userId: user.id, role: UserRole.COACH },
    });
  }
  console.log('✅ 商家2教练: 2人');

  // 商家2会员
  const members2Data = [
    { phone: '13900000011', nickname: '张三' },
    { phone: '13900000012', nickname: '李四' },
  ];

  for (const memberData of members2Data) {
    const user = await prisma.user.upsert({
      where: { phone: memberData.phone },
      update: { password: hashedPassword2 },
      create: {
        phone: memberData.phone,
        nickname: memberData.nickname,
        password: hashedPassword2,
        role: UserRole.USER,
        status: 1,
      },
    });

    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant2.id, userId: user.id } },
      update: {},
      create: { tenantId: tenant2.id, userId: user.id, role: UserRole.USER },
    });
  }
  console.log('✅ 商家2会员: 2人');

  // 商家2会员卡模板
  const cardTemplates2 = [
    { name: '游泳月卡', type: CardType.DURATION, price: 399, times: null, days: 30, description: '30天不限次游泳' },
    { name: '健身年卡', type: CardType.UNLIMITED, price: 3999, times: null, days: 365, description: '全年无限畅练' },
  ];

  for (let i = 0; i < cardTemplates2.length; i++) {
    const template = cardTemplates2[i];
    await prisma.cardTemplate.upsert({
      where: { id: 10 + i + 1 },
      update: {},
      create: {
        id: 10 + i + 1,
        tenantId: tenant2.id,
        ...template,
        originalPrice: Math.round(template.price * 1.2),
        status: 1,
      },
    });
  }
  console.log('✅ 商家2会员卡模板: 2种');

  // 商家2课程
  const courses2Data = [
    { name: '游泳初级', type: CourseType.GROUP, duration: 45, maxStudents: 8, price: 89, difficulty: 1 },
    { name: '拳击训练', type: CourseType.GROUP, duration: 60, maxStudents: 6, price: 99, difficulty: 2 },
    { name: '私教一对一', type: CourseType.PRIVATE, duration: 60, maxStudents: 1, price: 399, difficulty: 2 },
  ];

  const courses2: any[] = [];
  for (let i = 0; i < courses2Data.length; i++) {
    const courseData = courses2Data[i];
    const course = await prisma.course.upsert({
      where: { id: 10 + i + 1 },
      update: {},
      create: {
        id: 10 + i + 1,
        tenantId: tenant2.id,
        coachId: coaches2[i % coaches2.length].id,
        ...courseData,
        description: `${courseData.name}课程`,
        status: 1,
      },
    });
    courses2.push(course);
  }
  console.log('✅ 商家2课程: 3门');

  // 商家2主题配置
  await prisma.tenantTheme.upsert({
    where: { tenantId: tenant2.id },
    update: {},
    create: {
      tenantId: tenant2.id,
      primaryColor: '#1890FF',
      secondaryColor: '#52C41A',
      logoUrl: '',
      bannerUrl: '',
      storeName: '健身会馆二店',
    },
  });
  console.log('✅ 商家2主题配置完成');

  // 商家2排课（未来7天）
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date = new Date(today);
    date.setDate(date.getDate() + dayOffset);

    for (let i = 0; i < 2; i++) {
      const course = courses2[i % courses2.length];
      const coach = coaches2[i % coaches2.length];
      const hour = 10 + i * 3;

      const startTime = new Date(date);
      startTime.setHours(hour, 0, 0, 0);

      const endTime = new Date(startTime);
      endTime.setMinutes(endTime.getMinutes() + course.duration);

      await prisma.courseSchedule.create({
        data: {
          tenantId: tenant2.id,
          courseId: course.id,
          coachId: coach.id,
          startTime,
          endTime,
          location: '游泳馆A区',
          maxStudents: course.maxStudents,
          status: 'SCHEDULED',
        },
      });
    }
  }
  console.log('✅ 商家2排课: 未来7天');

  // ==================== 平台管理员 ====================
  console.log('\n📦 创建平台管理员...');
  
  await prisma.user.upsert({
    where: { phone: '18888888888' },
    update: { password: hashedPassword },
    create: {
      phone: '18888888888',
      nickname: 'admin',
      password: hashedPassword,
      role: UserRole.PLATFORM,
      status: 1,
    },
  });
  console.log('✅ 平台管理员: 18888888888 / 888888');

  // ==================== 订阅套餐 ====================
  console.log('\n📦 创建订阅套餐...');
  
  const plans = [
    { name: 'BASIC', displayName: '基础版', price: 99, yearlyPrice: 999, maxUsers: 50, maxCourses: 10, maxCoaches: 3, commissionRate: 0.05 },
    { name: 'PRO', displayName: '专业版', price: 299, yearlyPrice: 2999, maxUsers: 200, maxCourses: 50, maxCoaches: 10, commissionRate: 0.03 },
    { name: 'ENTERPRISE', displayName: '企业版', price: 999, yearlyPrice: 9999, maxUsers: -1, maxCourses: -1, maxCoaches: -1, commissionRate: 0.02 },
  ];

  for (let i = 0; i < plans.length; i++) {
    await prisma.subscriptionPlan.upsert({
      where: { id: i + 1 },
      update: {},
      create: { id: i + 1, ...plans[i], sortOrder: i, status: 1 },
    });
  }
  console.log('✅ 订阅套餐: 3种');

  // ==================== 测试入驻申请 ====================
  console.log('\n📦 创建测试入驻申请...');
  
  await prisma.tenantApplication.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: '阳光健身工作室',
      contactName: '王明',
      contactPhone: '13700000001',
      email: 'wangming@test.com',
      address: '深圳市南山区科技园北区',
      description: '专注私人健身培训，提供一对一私教服务',
      status: 0, // 待审核
    },
  });
  console.log('✅ 测试入驻申请: 1条(待审核)');

  console.log('\n🎉 种子数据填充完成！');
  console.log('\n' + '='.repeat(60));
  console.log('📋 双商家测试账号:');
  console.log('='.repeat(60));
  console.log('\n【商家1: 跃顶TOPLEAD健身】tenant_id=1');
  console.log('   老板: 13800000001 / 888888');
  console.log('   教练: 13800000011, 13800000012, 13800000013 / 888888');
  console.log('   会员: 13900000001, 13900000002, 13900000003 / 888888');
  console.log('\n【商家2: 健身会馆二店】tenant_id=2');
  console.log('   老板: 13800000002 / 123456');
  console.log('   教练: 13800000021, 13800000022 / 123456');
  console.log('   会员: 13900000011, 13900000012 / 123456');
  console.log('\n【P端平台管理员】');
  console.log('   账号: 18888888888 / 888888');
  console.log('\n【待审核入驻申请】');
  console.log('   店铺: 阳光健身工作室');
  console.log('   联系人: 王明 / 13700000001');
  console.log('\n' + '='.repeat(60));
  console.log('📍 测试入口:');
  console.log('='.repeat(60));
  console.log('   小程序: 首先进入商家选择页 pages/tenant-select/index');
  console.log('   B端商家1: http://localhost:5173/login (登录13800000001)');
  console.log('   B端商家2: http://localhost:5173/login (登录13800000002)');
  console.log('   P端平台: http://localhost:5174/login');
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('❌ 种子数据填充失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
