import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import {
  QueryTrainingPlanDto,
  QueryTrainingPlanTemplateDto,
  UpdateTrainingPlanDto,
  UpsertTrainingPlanDto,
  UpsertTrainingPlanTemplateDto,
} from './dto';

@Injectable()
export class TrainingPlanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
  ) {}

  async findMyPlans(tenantId: number, query: QueryTrainingPlanDto = {}) {
    await this.assertTrainingPlanEnabled(tenantId);
    const { page = 1, pageSize = 50, keyword, courseId } = query;
    const where: Record<string, any> = { tenantId, status: 'ACTIVE', course: { status: 1 } };
    if (courseId) where.courseId = courseId;
    this.applyKeyword(where, keyword);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingPlan.findMany({
        where,
        include: this.includeSummary(),
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingPlan.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapPlan(item)), total, page, pageSize);
  }

  async findMyPlanDetail(tenantId: number, id: number) {
    await this.assertTrainingPlanEnabled(tenantId);
    const plan = await (this.prisma as any).trainingPlan.findFirst({
      where: { id, tenantId, status: 'ACTIVE', course: { status: 1 } },
      include: this.includeSummary(),
    });
    if (!plan) throw new NotFoundException('训练计划不存在');
    return this.mapPlan(plan);
  }

  async findCoachPlans(tenantId: number, coachUserId: number, query: QueryTrainingPlanDto = {}) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const { page = 1, pageSize = 50, keyword, courseId, status = 'ACTIVE' } = query;
    const where: Record<string, any> = { tenantId, coachId: coach.id, status };
    if (courseId) where.courseId = courseId;
    this.applyKeyword(where, keyword);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingPlan.findMany({
        where,
        include: this.includeSummary(),
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingPlan.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapPlan(item)), total, page, pageSize);
  }

  async findCoachPlanDetail(tenantId: number, coachUserId: number, id: number) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const plan = await (this.prisma as any).trainingPlan.findFirst({
      where: { id, tenantId, coachId: coach.id },
      include: this.includeSummary(),
    });
    if (!plan) throw new NotFoundException('训练计划不存在');
    return this.mapPlan(plan);
  }

  async createCoachPlan(tenantId: number, coachUserId: number, dto: UpsertTrainingPlanDto) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    await this.assertCoachCanManageCourse(tenantId, coach.id, dto.courseId);

    const existing = await (this.prisma as any).trainingPlan.findFirst({
      where: { tenantId, coachId: coach.id, courseId: dto.courseId },
      select: { id: true },
    });

    const data = {
      tenantId,
      coachId: coach.id,
      courseId: dto.courseId,
      title: this.requiredText(dto.title, '训练计划标题不能为空'),
      goal: this.optionalText(dto.goal),
      content: this.requiredText(dto.content, '训练计划内容不能为空'),
      coachNote: this.optionalText(dto.coachNote),
      status: 'ACTIVE',
      updatedBy: coachUserId,
    };

    if (existing) {
      const plan = await (this.prisma as any).trainingPlan.update({
        where: { id: existing.id },
        data,
        include: this.includeSummary(),
      });

      return this.mapPlan(plan);
    }

    const plan = await (this.prisma as any).trainingPlan.create({
      data,
      include: this.includeSummary(),
    });

    return this.mapPlan(plan);
  }

  async updateCoachPlan(tenantId: number, coachUserId: number, id: number, dto: UpdateTrainingPlanDto) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await (this.prisma as any).trainingPlan.findFirst({
      where: { id, tenantId, coachId: coach.id },
      select: { id: true, courseId: true },
    });
    if (!existing) throw new NotFoundException('训练计划不存在');
    await this.assertCoachCanManageCourse(tenantId, coach.id, dto.courseId || existing.courseId);

    const data: Record<string, any> = { updatedBy: coachUserId };
    if (dto.courseId !== undefined) data.courseId = dto.courseId;
    if (dto.title !== undefined) data.title = this.requiredText(dto.title, '训练计划标题不能为空');
    if (dto.goal !== undefined) data.goal = this.optionalText(dto.goal);
    if (dto.content !== undefined) data.content = this.requiredText(dto.content, '训练计划内容不能为空');
    if (dto.coachNote !== undefined) data.coachNote = this.optionalText(dto.coachNote);
    if (dto.status !== undefined) data.status = dto.status;

    const plan = await (this.prisma as any).trainingPlan.update({
      where: { id },
      data,
      include: this.includeSummary(),
    });

    return this.mapPlan(plan);
  }

  async findCoachTemplates(
    tenantId: number,
    coachUserId: number,
    query: QueryTrainingPlanTemplateDto = {},
  ) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const { page = 1, pageSize = 50, keyword, courseId, status = 'ACTIVE' } = query;
    const where: Record<string, any> = { tenantId, coachId: coach.id, status };
    if (courseId) {
      await this.assertCoachCanManageCourse(tenantId, coach.id, courseId);
      where.OR = [{ courseId: null }, { courseId }];
    }
    this.applyTemplateKeyword(where, keyword);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingPlanTemplate.findMany({
        where,
        include: this.includeSummary(),
        orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingPlanTemplate.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapTemplate(item)), total, page, pageSize);
  }

  async createCoachTemplate(
    tenantId: number,
    coachUserId: number,
    dto: UpsertTrainingPlanTemplateDto,
  ) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    if (dto.courseId) {
      await this.assertCoachCanManageCourse(tenantId, coach.id, dto.courseId);
    }

    const template = await (this.prisma as any).trainingPlanTemplate.create({
      data: {
        tenantId,
        coachId: coach.id,
        courseId: dto.courseId || null,
        title: this.requiredText(dto.title, '训练计划模板标题不能为空'),
        goal: this.optionalText(dto.goal),
        content: this.requiredText(dto.content, '训练计划模板内容不能为空'),
        coachNote: this.optionalText(dto.coachNote),
        status: 'ACTIVE',
      },
      include: this.includeSummary(),
    });

    return this.mapTemplate(template);
  }

  async useCoachTemplate(tenantId: number, coachUserId: number, id: number) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await (this.prisma as any).trainingPlanTemplate.findFirst({
      where: { id, tenantId, coachId: coach.id, status: 'ACTIVE' },
      select: { id: true, courseId: true },
    });
    if (!existing) throw new NotFoundException('训练计划模板不存在');
    if (existing.courseId) {
      await this.assertCoachCanManageCourse(tenantId, coach.id, existing.courseId);
    }

    const template = await (this.prisma as any).trainingPlanTemplate.update({
      where: { id },
      data: { usageCount: { increment: 1 } },
      include: this.includeSummary(),
    });

    return this.mapTemplate(template);
  }

  async archiveCoachTemplate(tenantId: number, coachUserId: number, id: number) {
    await this.assertTrainingPlanEnabled(tenantId);
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await (this.prisma as any).trainingPlanTemplate.findFirst({
      where: { id, tenantId, coachId: coach.id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('训练计划模板不存在');

    const template = await (this.prisma as any).trainingPlanTemplate.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: this.includeSummary(),
    });

    return this.mapTemplate(template);
  }

  private async getCurrentCoach(tenantId: number, userId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId, status: 1 },
      select: { id: true, userId: true, name: true },
    });
    if (!coach) throw new ForbiddenException('当前账号不是可用教练');
    return coach;
  }

  private async assertTrainingPlanEnabled(tenantId: number) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, status: 1 },
      select: { trainingPlanEnabled: true },
    });
    if (!tenant?.trainingPlanEnabled) {
      throw new ForbiddenException('当前店铺未开启训练计划功能');
    }
  }

  private async assertCoachCanManageCourse(tenantId: number, coachId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId, status: 1 },
      select: { id: true, coachId: true, allowedCoachIds: true },
    });
    if (!course) throw new NotFoundException('课程不存在');

    const allowedCoachIds = this.parseAllowedCoachIds(course.allowedCoachIds);
    const canManage = allowedCoachIds.length > 0
      ? allowedCoachIds.includes(coachId)
      : course.coachId === coachId || course.coachId === null;

    if (!canManage) {
      throw new ForbiddenException('无权维护该课程训练计划');
    }
  }

  private includeSummary() {
    return {
      coach: { select: { id: true, name: true, avatar: true } },
      course: { select: { id: true, name: true, coverImage: true, type: true } },
    };
  }

  private applyKeyword(where: Record<string, any>, keyword?: string) {
    const text = keyword?.trim();
    if (!text) return;
    where.OR = [
      { title: { contains: text } },
      { goal: { contains: text } },
      { content: { contains: text } },
      { course: { name: { contains: text } } },
    ];
  }

  private applyTemplateKeyword(where: Record<string, any>, keyword?: string) {
    const text = keyword?.trim();
    if (!text) return;
    const keywordFilter = [
      { title: { contains: text } },
      { goal: { contains: text } },
      { content: { contains: text } },
      { course: { name: { contains: text } } },
    ];
    where.AND = [...(where.AND || []), { OR: keywordFilter }];
  }

  private paginate(list: any[], total: number, page: number, pageSize: number) {
    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    };
  }

  private mapPlan(plan: any) {
    return {
      id: plan.id,
      tenantId: plan.tenantId,
      coachId: plan.coachId,
      courseId: plan.courseId,
      title: plan.title,
      goal: plan.goal,
      content: plan.content,
      coachNote: plan.coachNote,
      status: plan.status,
      updatedBy: plan.updatedBy,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
      coach: plan.coach ? this.mapCoach(plan.coach) : undefined,
      course: plan.course ? this.mapCourse(plan.course) : undefined,
    };
  }

  private mapTemplate(template: any) {
    return {
      id: template.id,
      tenantId: template.tenantId,
      coachId: template.coachId,
      courseId: template.courseId,
      title: template.title,
      goal: template.goal,
      content: template.content,
      coachNote: template.coachNote,
      status: template.status,
      usageCount: template.usageCount,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
      coach: template.coach ? this.mapCoach(template.coach) : undefined,
      course: template.course ? this.mapCourse(template.course) : undefined,
    };
  }

  private mapCoach(coach: any) {
    return {
      ...coach,
      avatar: this.uploadService.createResponseSignedUrl(coach.avatar),
    };
  }

  private mapCourse(course: any) {
    return {
      ...course,
      coverImage: this.uploadService.createResponseSignedUrl(course.coverImage),
    };
  }

  private requiredText(value: string | undefined, message: string) {
    const text = value?.trim();
    if (!text) throw new BadRequestException(message);
    return text;
  }

  private optionalText(value?: string | null) {
    const text = value?.trim();
    return text || null;
  }

  private parseAllowedCoachIds(value?: string | null): number[] {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
    } catch {
      return [];
    }
  }
}
