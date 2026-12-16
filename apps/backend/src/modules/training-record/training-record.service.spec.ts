import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TrainingRecordService } from './training-record.service';

describe('TrainingRecordService', () => {
  const prisma = {
    trainingRecord: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    trainingRecordImage: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    coach: {
      findFirst: jest.fn(),
    },
    customerProfile: {
      findUnique: jest.fn(),
    },
    booking: {
      findFirst: jest.fn(),
    },
  } as any;

  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => (value ? `signed:${value}` : '')),
  } as any;

  const record = {
    id: 10,
    tenantId: 1,
    userId: 7,
    coachId: 3,
    bookingId: 20,
    scheduleId: 30,
    courseId: 40,
    courseName: '普拉提私教',
    trainedAt: new Date('2026-05-20T08:00:00'),
    location: 'A101',
    memberNote: '训练感受',
    coachNote: '动作稳定',
    source: 'BOOKING',
    status: 'ACTIVE',
    createdAt: new Date('2026-05-20T09:00:00'),
    updatedAt: new Date('2026-05-20T09:00:00'),
    user: { id: 7, nickname: '会员', phone: '13800000000', avatar: '/uploads/avatar/u.png' },
    coach: { id: 3, name: '教练', avatar: '/uploads/avatar/c.png' },
    course: { id: 40, name: '普拉提私教', coverImage: '/uploads/images/course.png' },
    _count: { images: 1 },
    images: [
      {
        id: 90,
        tenantId: 1,
        recordId: 10,
        uploadedBy: 8,
        uploaderRole: 'COACH',
        imageUrl: '/uploads/images/train.png',
        sortOrder: 0,
        createdAt: new Date('2026-05-20T09:30:00'),
      },
    ],
  };

  let service: TrainingRecordService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TrainingRecordService(prisma, uploadService);
    prisma.coach.findFirst.mockResolvedValue({ id: 3, userId: 8, name: '教练' });
    prisma.trainingRecord.count.mockResolvedValue(1);
    prisma.trainingRecord.findMany.mockResolvedValue([record]);
    prisma.trainingRecord.findFirst.mockResolvedValue(record);
    prisma.trainingRecord.create.mockResolvedValue(record);
    prisma.trainingRecord.update.mockResolvedValue(record);
    prisma.trainingRecordImage.create.mockResolvedValue({ id: 91 });
    prisma.customerProfile.findUnique.mockResolvedValue({ responsibleCoachId: 3 });
  });

  it('rejects member access to records owned by other users', async () => {
    prisma.trainingRecord.findFirst.mockResolvedValueOnce(null);

    await expect(service.findMyRecordDetail(1, 99, 10)).rejects.toThrow(new NotFoundException('训练档案不存在'));
  });

  it('updates only member note for own record', async () => {
    prisma.trainingRecord.findFirst.mockResolvedValueOnce({ id: 10 });
    prisma.trainingRecord.update.mockResolvedValueOnce({ ...record, memberNote: '今天状态不错' });

    const result = await service.updateMyNote(1, 7, 10, { memberNote: ' 今天状态不错 ' });

    expect(prisma.trainingRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10 },
        data: { memberNote: '今天状态不错' },
      }),
    );
    expect(result.memberNote).toBe('今天状态不错');
  });

  it('creates manual training record for current member only', async () => {
    await service.createMyManualRecord(1, 7, {
      courseName: '巴西柔术训练',
      trainedAt: '2026-05-20T08:00:00.000Z',
      location: '主馆',
      memberNote: '今天练习逃脱',
    });

    expect(prisma.trainingRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          userId: 7,
          courseName: '巴西柔术训练',
          source: 'MANUAL',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('rejects coach access to records outside own schedule', async () => {
    prisma.trainingRecord.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.addCoachImage(1, 8, 10, { imageUrl: '/uploads/images/a.png' }),
    ).rejects.toThrow(new ForbiddenException('无权访问该训练档案'));
    expect(prisma.trainingRecordImage.create).not.toHaveBeenCalled();
  });

  it('allows coach to upload image for own training record and signs response url', async () => {
    prisma.trainingRecord.findFirst
      .mockResolvedValueOnce({ id: 10, userId: 7 })
      .mockResolvedValueOnce(record);

    const result = await service.addCoachImage(1, 8, 10, { imageUrl: '/uploads/images/a.png', sortOrder: 2 });

    expect(prisma.trainingRecordImage.create).toHaveBeenCalledWith({
      data: {
        tenantId: 1,
        recordId: 10,
        uploadedBy: 8,
        uploaderRole: 'COACH',
        imageUrl: '/uploads/images/a.png',
        sortOrder: 2,
      },
    });
    expect(result.images[0].imageUrl).toBe('signed:/uploads/images/train.png');
    expect(result.user.avatar).toBe('signed:/uploads/avatar/u.png');
  });

  it('rejects coach mutation when customer has been transferred away', async () => {
    prisma.trainingRecord.findFirst.mockResolvedValueOnce({ id: 10, userId: 7 });
    prisma.customerProfile.findUnique.mockResolvedValueOnce({ responsibleCoachId: 9 });

    await expect(
      service.updateCoachNote(1, 8, 10, { coachNote: '历史备注' }),
    ).rejects.toThrow(new ForbiddenException('历史顾客档案仅支持查看'));
    expect(prisma.trainingRecord.update).not.toHaveBeenCalled();
  });

  it('lists owner records by tenant only', async () => {
    const result = await service.findOwnerRecords(1, { page: 1, pageSize: 10 });

    expect(prisma.trainingRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 1, status: 'ACTIVE' },
        take: 10,
      }),
    );
    expect(result.total).toBe(1);
  });

  it('upserts training record from checked-in booking idempotently', async () => {
    prisma.booking.findFirst.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      userId: 7,
      scheduleId: 30,
      status: 'CHECKED_IN',
      schedule: {
        id: 30,
        coachId: 3,
        courseId: 40,
        startTime: new Date('2026-05-20T08:00:00'),
        location: 'A101',
        course: { id: 40, name: '普拉提私教' },
        coach: { id: 3, name: '教练' },
      },
    });
    prisma.trainingRecord.upsert.mockResolvedValueOnce(record);

    await service.upsertFromBooking(1, 20);

    expect(prisma.trainingRecord.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bookingId: 20 },
        create: expect.objectContaining({
          tenantId: 1,
          userId: 7,
          bookingId: 20,
          scheduleId: 30,
          courseId: 40,
          courseName: '普拉提私教',
        }),
        update: expect.objectContaining({
          bookingId: 20,
          status: 'ACTIVE',
        }),
      }),
    );
  });
});
