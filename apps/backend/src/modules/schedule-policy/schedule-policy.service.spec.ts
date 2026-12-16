import { BadRequestException } from '@nestjs/common';
import { SchedulePolicyService } from './schedule-policy.service';

describe('SchedulePolicyService', () => {
  const prisma = {
    coachScheduleSetting: {
      findMany: jest.fn(),
    },
  } as any;

  const settingsService = {
    getBusinessHours: jest.fn(),
  } as any;

  let service: SchedulePolicyService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SchedulePolicyService(prisma, settingsService);
    settingsService.getBusinessHours.mockResolvedValue({
      enabled: true,
      days: [
        { dayOfWeek: 1, enabled: true, openTime: '09:00', closeTime: '21:00' },
      ],
    });
    prisma.coachScheduleSetting.findMany.mockResolvedValue([]);
  });

  it('rejects schedules outside business hours', async () => {
    await expect(
      service.assertScheduleAllowed(
        1,
        2,
        new Date('2026-04-06T08:00:00'),
        new Date('2026-04-06T09:00:00'),
      ),
    ).rejects.toThrow(new BadRequestException('当前时段不在门店营业时间内'));
  });

  it('rejects schedules outside coach availability when settings exist', async () => {
    prisma.coachScheduleSetting.findMany.mockResolvedValue([
      {
        coachId: 2,
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '12:00',
        isAvailable: true,
      },
    ]);

    await expect(
      service.assertScheduleAllowed(
        1,
        2,
        new Date('2026-04-06T13:00:00'),
        new Date('2026-04-06T14:00:00'),
      ),
    ).rejects.toThrow(new BadRequestException('当前时段不在教练可排班时间内'));
  });

  it('allows schedules within business hours and coach availability', async () => {
    prisma.coachScheduleSetting.findMany.mockResolvedValue([
      {
        coachId: 2,
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '18:00',
        isAvailable: true,
      },
    ]);

    await expect(
      service.assertScheduleAllowed(
        1,
        2,
        new Date('2026-04-06T13:00:00'),
        new Date('2026-04-06T14:00:00'),
      ),
    ).resolves.toBeUndefined();
  });
});
