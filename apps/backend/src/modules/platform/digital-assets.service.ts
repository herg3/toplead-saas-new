import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryDigitalTrainingPlanDto } from './dto';

@Injectable()
export class PlatformDigitalAssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async findTrainingPlans(query: QueryDigitalTrainingPlanDto = {}) {
    const { page = 1, pageSize = 20, tenantId, coachId, courseId, status, keyword } = query;
    const where: Prisma.TrainingPlanWhereInput = {};
    if (tenantId) where.tenantId = tenantId;
    if (coachId) where.coachId = coachId;
    if (courseId) where.courseId = courseId;
    if (status) where.status = status;
    if (keyword?.trim()) {
      const text = keyword.trim();
      where.OR = [
        { title: { contains: text } },
        { goal: { contains: text } },
        { content: { contains: text } },
        { tenant: { name: { contains: text } } },
        { course: { name: { contains: text } } },
        { coach: { name: { contains: text } } },
      ];
    }

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingPlan.findMany({
        where,
        include: {
          tenant: { select: { id: true, name: true, logo: true } },
          coach: { select: { id: true, name: true, user: { select: { phone: true } } } },
          course: { select: { id: true, name: true, type: true, status: true } },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingPlan.count({ where }),
    ]);

    return {
      list: list.map((item: any) => ({
        id: item.id,
        tenantId: item.tenantId,
        tenantName: item.tenant?.name || '',
        coachId: item.coachId,
        coachName: item.coach?.name || '',
        coachPhone: item.coach?.user?.phone || '',
        courseId: item.courseId,
        courseName: item.course?.name || '',
        courseType: item.course?.type || '',
        courseStatus: item.course?.status,
        title: item.title,
        goal: item.goal || '',
        content: item.content || '',
        contentSummary: this.summary(item.content),
        coachNote: item.coachNote || '',
        status: item.status,
        updatedBy: item.updatedBy,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    };
  }

  private summary(value?: string | null) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return text.length > 120 ? `${text.slice(0, 120)}...` : text;
  }
}

