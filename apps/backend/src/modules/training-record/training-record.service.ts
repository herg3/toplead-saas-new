import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import {
  AddTrainingRecordImageDto,
  CreateManualTrainingRecordDto,
  QueryTrainingRecordDto,
  UpdateCoachNoteDto,
  UpdateMemberNoteDto,
  UpdateOwnerTrainingRecordDto,
} from './dto';

type RecordMapOptions = {
  includeImages?: boolean;
};

@Injectable()
export class TrainingRecordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
  ) {}

  async createMyManualRecord(tenantId: number, userId: number, dto: CreateManualTrainingRecordDto) {
    const record = await (this.prisma as any).trainingRecord.create({
      data: {
        tenantId,
        userId,
        courseName: dto.courseName.trim(),
        trainedAt: new Date(dto.trainedAt),
        location: this.normalizeText(dto.location),
        memberNote: this.normalizeText(dto.memberNote),
        source: 'MANUAL',
        status: 'ACTIVE',
      },
      include: this.detailInclude(),
    });
    return this.mapRecord(record, { includeImages: true });
  }

  async findMyRecords(tenantId: number, userId: number, query: QueryTrainingRecordDto = {}) {
    const { page = 1, pageSize = 20, startDate, endDate } = query;
    const where: Record<string, any> = {
      tenantId,
      userId,
      status: 'ACTIVE',
    };
    this.applyDateRange(where, startDate, endDate);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingRecord.findMany({
        where,
        include: this.summaryInclude(),
        orderBy: { trainedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingRecord.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapRecord(item)), total, page, pageSize);
  }

  async findMyRecordDetail(tenantId: number, userId: number, id: number) {
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId, userId, status: 'ACTIVE' },
      include: this.detailInclude(),
    });
    if (!record) throw new NotFoundException('训练档案不存在');
    return this.mapRecord(record, { includeImages: true });
  }

  async updateMyNote(tenantId: number, userId: number, id: number, dto: UpdateMemberNoteDto) {
    await this.findMyRecordOrThrow(tenantId, userId, id);
    const record = await (this.prisma as any).trainingRecord.update({
      where: { id },
      data: { memberNote: this.normalizeText(dto.memberNote) },
      include: this.detailInclude(),
    });
    return this.mapRecord(record, { includeImages: true });
  }

  async addMyImage(tenantId: number, userId: number, id: number, dto: AddTrainingRecordImageDto) {
    await this.findMyRecordOrThrow(tenantId, userId, id);
    await (this.prisma as any).trainingRecordImage.create({
      data: {
        tenantId,
        recordId: id,
        uploadedBy: userId,
        uploaderRole: 'MEMBER',
        imageUrl: dto.imageUrl,
        sortOrder: dto.sortOrder || 0,
      },
    });
    return this.findMyRecordDetail(tenantId, userId, id);
  }

  async deleteMyImage(tenantId: number, userId: number, id: number, imageId: number) {
    await this.findMyRecordOrThrow(tenantId, userId, id);
    const image = await (this.prisma as any).trainingRecordImage.findFirst({
      where: { id: imageId, tenantId, recordId: id, uploadedBy: userId, uploaderRole: 'MEMBER' },
    });
    if (!image) throw new NotFoundException('训练图片不存在');
    await (this.prisma as any).trainingRecordImage.delete({ where: { id: imageId } });
    return { success: true };
  }

  async findCoachRecords(tenantId: number, coachUserId: number, query: QueryTrainingRecordDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const { page = 1, pageSize = 20, keyword, userId, startDate, endDate } = query;
    const where: Record<string, any> = {
      tenantId,
      coachId: coach.id,
      status: 'ACTIVE',
    };
    if (userId) where.userId = userId;
    if (keyword?.trim()) {
      where.OR = [
        { courseName: { contains: keyword.trim() } },
        { user: { nickname: { contains: keyword.trim() } } },
        { user: { phone: { contains: keyword.trim() } } },
      ];
    }
    this.applyDateRange(where, startDate, endDate);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingRecord.findMany({
        where,
        include: this.summaryInclude(),
        orderBy: { trainedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingRecord.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapRecord(item)), total, page, pageSize);
  }

  async findCoachRecordDetail(tenantId: number, coachUserId: number, id: number) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId, coachId: coach.id, status: 'ACTIVE' },
      include: this.detailInclude(),
    });
    if (!record) throw new NotFoundException('训练档案不存在');
    return this.mapRecord(record, { includeImages: true });
  }

  async updateCoachNote(tenantId: number, coachUserId: number, id: number, dto: UpdateCoachNoteDto) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await this.findCoachRecordOrThrow(tenantId, coach.id, id);
    await this.assertCoachCanMutateCustomerRecord(tenantId, coach.id, existing.userId);
    const record = await (this.prisma as any).trainingRecord.update({
      where: { id },
      data: { coachNote: this.normalizeText(dto.coachNote) },
      include: this.detailInclude(),
    });
    return this.mapRecord(record, { includeImages: true });
  }

  async addCoachImage(tenantId: number, coachUserId: number, id: number, dto: AddTrainingRecordImageDto) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await this.findCoachRecordOrThrow(tenantId, coach.id, id);
    await this.assertCoachCanMutateCustomerRecord(tenantId, coach.id, existing.userId);
    await (this.prisma as any).trainingRecordImage.create({
      data: {
        tenantId,
        recordId: id,
        uploadedBy: coachUserId,
        uploaderRole: 'COACH',
        imageUrl: dto.imageUrl,
        sortOrder: dto.sortOrder || 0,
      },
    });
    return this.findCoachRecordDetail(tenantId, coachUserId, id);
  }

  async deleteCoachImage(tenantId: number, coachUserId: number, id: number, imageId: number) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const existing = await this.findCoachRecordOrThrow(tenantId, coach.id, id);
    await this.assertCoachCanMutateCustomerRecord(tenantId, coach.id, existing.userId);
    const image = await (this.prisma as any).trainingRecordImage.findFirst({
      where: { id: imageId, tenantId, recordId: id, uploadedBy: coachUserId, uploaderRole: 'COACH' },
    });
    if (!image) throw new NotFoundException('训练图片不存在');
    await (this.prisma as any).trainingRecordImage.delete({ where: { id: imageId } });
    return { success: true };
  }

  async findOwnerRecords(tenantId: number, query: QueryTrainingRecordDto = {}) {
    const { page = 1, pageSize = 20, keyword, userId, coachId, startDate, endDate } = query;
    const where: Record<string, any> = { tenantId, status: 'ACTIVE' };
    if (userId) where.userId = userId;
    if (coachId) where.coachId = coachId;
    if (keyword?.trim()) {
      where.OR = [
        { courseName: { contains: keyword.trim() } },
        { user: { nickname: { contains: keyword.trim() } } },
        { user: { phone: { contains: keyword.trim() } } },
      ];
    }
    this.applyDateRange(where, startDate, endDate);

    const [list, total] = await Promise.all([
      (this.prisma as any).trainingRecord.findMany({
        where,
        include: this.summaryInclude(),
        orderBy: { trainedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).trainingRecord.count({ where }),
    ]);

    return this.paginate(list.map((item: any) => this.mapRecord(item)), total, page, pageSize);
  }

  async findOwnerRecordDetail(tenantId: number, id: number) {
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId, status: 'ACTIVE' },
      include: this.detailInclude(),
    });
    if (!record) throw new NotFoundException('训练档案不存在');
    return this.mapRecord(record, { includeImages: true });
  }

  async updateOwnerRecord(tenantId: number, id: number, dto: UpdateOwnerTrainingRecordDto) {
    await this.findOwnerRecordOrThrow(tenantId, id);
    const data: Record<string, any> = {};
    if (dto.memberNote !== undefined) data.memberNote = this.normalizeText(dto.memberNote);
    if (dto.coachNote !== undefined) data.coachNote = this.normalizeText(dto.coachNote);
    if (dto.status !== undefined) data.status = dto.status;
    const record = await (this.prisma as any).trainingRecord.update({
      where: { id },
      data,
      include: this.detailInclude(),
    });
    return this.mapRecord(record, { includeImages: true });
  }

  async archiveOwnerRecord(tenantId: number, id: number) {
    await this.findOwnerRecordOrThrow(tenantId, id);
    await (this.prisma as any).trainingRecord.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
    return { success: true };
  }

  async deleteOwnerImage(tenantId: number, id: number, imageId: number) {
    await this.findOwnerRecordOrThrow(tenantId, id);
    const image = await (this.prisma as any).trainingRecordImage.findFirst({
      where: { id: imageId, tenantId, recordId: id },
    });
    if (!image) throw new NotFoundException('训练图片不存在');
    await (this.prisma as any).trainingRecordImage.delete({ where: { id: imageId } });
    return { success: true };
  }

  async upsertFromBooking(tenantId: number, bookingId: number, client: any = this.prisma) {
    const booking = await client.booking.findFirst({
      where: { id: bookingId, tenantId, status: { in: ['CHECKED_IN', 'COMPLETED'] } },
      include: {
        schedule: {
          include: {
            course: true,
            coach: true,
          },
        },
      },
    });
    if (!booking) throw new NotFoundException('可生成训练档案的预约不存在');

    const data = {
      tenantId,
      userId: booking.userId,
      coachId: booking.schedule.coachId,
      bookingId: booking.id,
      scheduleId: booking.scheduleId,
      courseId: booking.schedule.courseId,
      courseName: booking.schedule.course?.name || '训练课程',
      trainedAt: booking.schedule.startTime,
      location: booking.schedule.location || null,
      source: 'BOOKING',
      status: 'ACTIVE',
    };

    const record = await client.trainingRecord.upsert({
      where: { bookingId: booking.id },
      create: data,
      update: data,
      include: this.detailInclude(),
    });

    return this.mapRecord(record, { includeImages: true });
  }

  private async findMyRecordOrThrow(tenantId: number, userId: number, id: number) {
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId, userId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!record) throw new NotFoundException('训练档案不存在');
    return record;
  }

  private async findCoachRecordOrThrow(tenantId: number, coachId: number, id: number) {
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId, coachId, status: 'ACTIVE' },
      select: { id: true, userId: true },
    });
    if (!record) throw new ForbiddenException('无权访问该训练档案');
    return record;
  }

  private async assertCoachCanMutateCustomerRecord(tenantId: number, coachId: number, userId: number) {
    const profile = await (this.prisma as any).customerProfile.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      select: { responsibleCoachId: true },
    });
    if (profile && profile.responsibleCoachId !== coachId) {
      throw new ForbiddenException('历史顾客档案仅支持查看');
    }
  }

  private async findOwnerRecordOrThrow(tenantId: number, id: number) {
    const record = await (this.prisma as any).trainingRecord.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!record) throw new NotFoundException('训练档案不存在');
    return record;
  }

  private async getCurrentCoach(tenantId: number, userId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId, status: 1 },
      select: { id: true, userId: true, name: true },
    });
    if (!coach) throw new ForbiddenException('当前账号不是可用教练');
    return coach;
  }

  private summaryInclude() {
    return {
      user: { select: { id: true, nickname: true, phone: true, avatar: true } },
      coach: { select: { id: true, name: true, avatar: true } },
      course: { select: { id: true, name: true, coverImage: true } },
      _count: { select: { images: true } },
    };
  }

  private detailInclude() {
    return {
      ...this.summaryInclude(),
      images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
    };
  }

  private applyDateRange(where: Record<string, any>, startDate?: string, endDate?: string) {
    if (!startDate && !endDate) return;
    where.trainedAt = {};
    if (startDate) where.trainedAt.gte = new Date(startDate);
    if (endDate) where.trainedAt.lte = new Date(endDate);
  }

  private paginate(list: any[], total: number, page: number, pageSize: number) {
    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  private mapRecord(record: any, options: RecordMapOptions = {}) {
    const images = (record.images || []).map((image: any) => ({
      id: image.id,
      uploaderRole: image.uploaderRole,
      uploadedBy: image.uploadedBy,
      imageUrl: this.uploadService.createResponseSignedUrl(image.imageUrl),
      sortOrder: image.sortOrder,
      createdAt: image.createdAt,
    }));

    return {
      id: record.id,
      tenantId: record.tenantId,
      userId: record.userId,
      coachId: record.coachId,
      bookingId: record.bookingId,
      scheduleId: record.scheduleId,
      courseId: record.courseId,
      courseName: record.courseName,
      trainedAt: record.trainedAt,
      location: record.location,
      memberNote: record.memberNote,
      coachNote: record.coachNote,
      source: record.source || 'BOOKING',
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      imageCount: record._count?.images ?? images.length,
      user: record.user ? this.mapUser(record.user) : undefined,
      coach: record.coach ? this.mapCoach(record.coach) : undefined,
      course: record.course ? this.mapCourse(record.course) : undefined,
      images: options.includeImages ? images : undefined,
    };
  }

  private mapUser(user: any) {
    return {
      ...user,
      avatar: this.uploadService.createResponseSignedUrl(user.avatar),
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

  private normalizeText(value?: string | null) {
    const text = value?.trim();
    return text ? text : null;
  }
}
