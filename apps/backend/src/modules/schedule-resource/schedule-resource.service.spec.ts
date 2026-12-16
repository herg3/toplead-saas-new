import { ScheduleResourceService } from './schedule-resource.service';

describe('ScheduleResourceService', () => {
  const prisma = {
    scheduleResource: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    courseSchedule: {
      count: jest.fn(),
    },
    scheduleSeries: {
      updateMany: jest.fn(),
    },
  } as any;

  let service: ScheduleResourceService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ScheduleResourceService(prisma);

    prisma.scheduleResource.findMany.mockResolvedValue([]);
    prisma.scheduleResource.count.mockResolvedValue(0);
    prisma.scheduleResource.create.mockResolvedValue({ id: 1, tenantId: 1, name: 'Room A' });
    prisma.scheduleResource.update.mockResolvedValue({ id: 1, tenantId: 1, name: 'Room A1' });
    prisma.scheduleResource.delete.mockResolvedValue({ id: 1 });
    prisma.courseSchedule.count.mockResolvedValue(0);
    prisma.scheduleSeries.updateMany.mockResolvedValue({ count: 0 });
  });

  it('creates a schedule resource after uniqueness checks', async () => {
    prisma.scheduleResource.findFirst.mockResolvedValue(null);

    await service.create(1, {
      name: 'Room A',
      code: 'A01',
      type: 'ROOM',
      capacity: 20,
      remark: 'Main room',
    });

    expect(prisma.scheduleResource.create).toHaveBeenCalledWith({
      data: {
        tenantId: 1,
        name: 'Room A',
        code: 'A01',
        type: 'ROOM',
        capacity: 20,
        remark: 'Main room',
        status: 1,
      },
    });
  });

  it('rejects deleting a resource that still has active schedules', async () => {
    prisma.scheduleResource.findFirst.mockResolvedValue({ id: 1, tenantId: 1 });
    prisma.courseSchedule.count.mockResolvedValue(2);

    await expect(service.remove(1, 1)).rejects.toThrow('仍有关联排课');
  });

  it('updates a schedule resource', async () => {
    prisma.scheduleResource.findFirst
      .mockResolvedValueOnce({ id: 1, tenantId: 1, name: 'Room A' })
      .mockResolvedValueOnce(null);

    await service.update(1, 1, {
      name: 'Room A1',
      code: 'A02',
      capacity: 24,
      remark: 'Upgraded',
    });

    expect(prisma.scheduleResource.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        name: 'Room A1',
        code: 'A02',
        type: undefined,
        capacity: 24,
        status: undefined,
        remark: 'Upgraded',
      },
    });
  });
});
