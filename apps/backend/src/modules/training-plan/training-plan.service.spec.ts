import { ForbiddenException } from '@nestjs/common';
import { TrainingPlanService } from './training-plan.service';

describe('TrainingPlanService', () => {
  const prisma = {
    tenant: {
      findFirst: jest.fn(),
    },
    coach: {
      findFirst: jest.fn(),
    },
    course: {
      findFirst: jest.fn(),
    },
    trainingPlan: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    trainingPlanTemplate: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  } as any;

  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => value || ''),
  } as any;

  let service: TrainingPlanService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TrainingPlanService(prisma, uploadService);
    prisma.tenant.findFirst.mockResolvedValue({ trainingPlanEnabled: true });
    prisma.coach.findFirst.mockResolvedValue({ id: 2, tenantId: 1, userId: 9, name: 'Coach A' });
    prisma.course.findFirst.mockResolvedValue({ id: 3, tenantId: 1, status: 1, coachId: 2, allowedCoachIds: null });
    prisma.trainingPlan.findFirst.mockResolvedValue(null);
    prisma.trainingPlanTemplate.findMany.mockResolvedValue([]);
    prisma.trainingPlanTemplate.count.mockResolvedValue(0);
    prisma.trainingPlanTemplate.findFirst.mockResolvedValue(null);
    prisma.trainingPlanTemplate.create.mockResolvedValue({
      id: 21,
      tenantId: 1,
      coachId: 2,
      courseId: 3,
      title: '基础模板',
      goal: null,
      content: '模板内容',
      coachNote: null,
      status: 'ACTIVE',
      usageCount: 0,
      createdAt: new Date('2026-05-20T00:00:00'),
      updatedAt: new Date('2026-05-20T00:00:00'),
      coach: { id: 2, name: 'Coach A', avatar: null },
      course: { id: 3, name: '基础课', coverImage: null, type: 'GROUP' },
    });
    prisma.trainingPlanTemplate.update.mockResolvedValue({
      id: 21,
      tenantId: 1,
      coachId: 2,
      courseId: 3,
      title: '基础模板',
      goal: null,
      content: '模板内容',
      coachNote: null,
      status: 'ACTIVE',
      usageCount: 1,
      createdAt: new Date('2026-05-20T00:00:00'),
      updatedAt: new Date('2026-05-20T00:00:00'),
      coach: { id: 2, name: 'Coach A', avatar: null },
      course: { id: 3, name: '基础课', coverImage: null, type: 'GROUP' },
    });
    prisma.trainingPlan.create.mockResolvedValue({
      id: 11,
      tenantId: 1,
      coachId: 2,
      courseId: 3,
      title: '力量基础',
      goal: null,
      content: '训练内容',
      coachNote: null,
      status: 'ACTIVE',
      updatedBy: 9,
      createdAt: new Date('2026-05-20T00:00:00'),
      updatedAt: new Date('2026-05-20T00:00:00'),
      coach: { id: 2, name: 'Coach A', avatar: null },
      course: { id: 3, name: '基础课', coverImage: null, type: 'GROUP' },
    });
  });

  it('rejects reads when training plan feature switch is disabled', async () => {
    prisma.tenant.findFirst.mockResolvedValueOnce({ trainingPlanEnabled: false });

    await expect(service.findMyPlans(1)).rejects.toThrow(new ForbiddenException('当前店铺未开启训练计划功能'));
    expect(prisma.trainingPlan.findMany).not.toHaveBeenCalled();
  });

  it('rejects coach writing a plan for a course they cannot manage', async () => {
    prisma.course.findFirst.mockResolvedValueOnce({
      id: 3,
      tenantId: 1,
      status: 1,
      coachId: 8,
      allowedCoachIds: JSON.stringify([8]),
    });

    await expect(
      service.createCoachPlan(1, 9, {
        courseId: 3,
        title: '力量基础',
        content: '训练内容',
      }),
    ).rejects.toThrow(new ForbiddenException('无权维护该课程训练计划'));
    expect(prisma.trainingPlan.create).not.toHaveBeenCalled();
  });

  it('creates a course-level plan for the responsible coach', async () => {
    const result = await service.createCoachPlan(1, 9, {
      courseId: 3,
      title: ' 力量基础 ',
      content: ' 训练内容 ',
    });

    expect(prisma.trainingPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          coachId: 2,
          courseId: 3,
          title: '力量基础',
          content: '训练内容',
          updatedBy: 9,
        }),
      }),
    );
    expect(result.courseId).toBe(3);
  });

  it('creates a reusable template for a manageable course', async () => {
    const result = await service.createCoachTemplate(1, 9, {
      courseId: 3,
      title: ' 基础模板 ',
      goal: ' 阶段目标 ',
      content: ' 模板内容 ',
      coachNote: ' 注意事项 ',
    });

    expect(prisma.trainingPlanTemplate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          coachId: 2,
          courseId: 3,
          title: '基础模板',
          goal: '阶段目标',
          content: '模板内容',
          coachNote: '注意事项',
          status: 'ACTIVE',
        }),
      }),
    );
    expect(result.usageCount).toBe(0);
  });

  it('rejects template creation for a course the coach cannot manage', async () => {
    prisma.course.findFirst.mockResolvedValueOnce({
      id: 3,
      tenantId: 1,
      status: 1,
      coachId: 8,
      allowedCoachIds: JSON.stringify([8]),
    });

    await expect(
      service.createCoachTemplate(1, 9, {
        courseId: 3,
        title: '基础模板',
        content: '模板内容',
      }),
    ).rejects.toThrow(new ForbiddenException('无权维护该课程训练计划'));
    expect(prisma.trainingPlanTemplate.create).not.toHaveBeenCalled();
  });

  it('uses an active template and increments usage count', async () => {
    prisma.trainingPlanTemplate.findFirst.mockResolvedValueOnce({ id: 21, courseId: 3 });

    const result = await service.useCoachTemplate(1, 9, 21);

    expect(prisma.trainingPlanTemplate.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 21 },
        data: { usageCount: { increment: 1 } },
      }),
    );
    expect(result.usageCount).toBe(1);
    expect(result.content).toBe('模板内容');
  });

  it('lists generic and course-bound templates when course id is provided', async () => {
    await service.findCoachTemplates(1, 9, { courseId: 3, page: 1, pageSize: 20 });

    expect(prisma.trainingPlanTemplate.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 1,
          coachId: 2,
          status: 'ACTIVE',
          OR: [{ courseId: null }, { courseId: 3 }],
        }),
      }),
    );
  });
});
